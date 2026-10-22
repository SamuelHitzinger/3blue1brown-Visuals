import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { createAssetRegistry, createModelGLB, sceneAssetRefs } from 'animlib/core';
import type { AssetDescriptor, AtomsMetadata, CompiledScene, GeneratedModel } from 'animlib/core';
import type { CandidateAtoms } from './scene-inspection.js';
import { ModelAssets, modelMetadata } from '../model-assets.js';
import type { HostAsset } from '../model-assets.js';
import { describeBundledModel, prepareBundledModel } from '../bundled-models.js';
import { prepareMolecularModel } from '../molecular-models.js';
import { prepareBundledAtoms, prepareMolecularAtoms } from '../molecular-atoms.js';
import { atomicWrite, readSaved } from '../files.js';
import type { AgentTask } from './runtime.js';

const MAX_MODELS = 16;
/** Total heavy atoms across a lesson's atoms assets (each asset is separately limited to 2,000,000). */
export const MAX_LESSON_ATOMS = 6_000_000;

/** The models a job has published, persisted in its directory. Publications run one at a time. */
export async function jobModels(directory: string, options: { atomBudget?: number } = {}) {
  const atomBudget = options.atomBudget ?? MAX_LESSON_ATOMS;
  const store = new ModelAssets();
  const path = join(directory, 'model-assets.json');
  const assets: Record<string, HostAsset> = JSON.parse(await readSaved(path) ?? '{}');
  const provenance = await store.provenance(assets);
  let queue: Promise<unknown> = Promise.resolve();

  const publish: NonNullable<AgentTask['publishModel']> = (input, signal) => {
    const work = queue.then(async () => {
      signal.throwIfAborted();
      if ([input.fixtureId, input.url, input.generated, input.pdbId].filter(value => value !== undefined).length !== 1) throw new Error('Provide exactly one of fixtureId, pdbId, url or generated');
      if (input.representation !== undefined && input.representation !== 'atoms' && input.representation !== 'model') throw new Error('representation must be "atoms" or "model"');
      const atoms = input.representation === 'atoms';
      if (!atoms && (input.assembly !== undefined || input.ligands !== undefined)) throw new Error('assembly and ligands require representation "atoms"');
      if (atoms && input.pdbId === undefined && input.fixtureId === undefined) throw new Error('representation "atoms" requires pdbId or fixtureId');
      if (input.pdbChains !== undefined && input.pdbId === undefined && !(atoms && input.fixtureId !== undefined)) throw new Error('pdbChains requires pdbId');
      if (Object.keys(assets).length >= MAX_MODELS) throw new Error(`Lesson model limit reached (${MAX_MODELS})`);
      if (atoms) return publishAtoms(input, signal);
      const license = { license: input.license, attribution: input.attribution };
      let published;
      if (input.fixtureId !== undefined || input.pdbId !== undefined) {
        const prepared = input.pdbId !== undefined
          ? await prepareMolecularModel({ accession: input.pdbId, chains: input.pdbChains }, signal)
          : await prepareBundledModel(input.fixtureId!);
        signal.throwIfAborted();
        const scientific = prepared.context;
        published = await store.publish(prepared.bytes, { source: scientific.provenance.source, license: scientific.provenance.license, attribution: scientific.provenance.creator, scientific });
      } else if (input.url !== undefined) published = await store.importURL(input.url, license, signal);
      else {
        const generated = JSON.parse(input.generated!) as GeneratedModel;
        for (const part of generated.parts ?? []) if (part.texture) {
          const texture = part.texture as unknown as { base64: string; mime: 'image/png' | 'image/jpeg' };
          if (typeof texture.base64 !== 'string') throw new Error('Generated texture requires base64');
          part.texture = { bytes: new Uint8Array(Buffer.from(texture.base64, 'base64')), mime: texture.mime };
        }
        published = await store.publish(await createModelGLB(generated), { ...license, source: 'agent-generated' });
      }
      signal.throwIfAborted();
      assets[published.id] = published.asset;
      Object.assign(provenance, await store.provenance({ [published.id]: published.asset }));
      await atomicWrite(path, JSON.stringify(assets));
      const scientific = provenance[published.id]?.scientific;
      return { id: published.id, ...published.asset.metadata, ...(scientific ? { context: describeBundledModel(scientific) } : {}) };
    });
    queue = work.catch(() => undefined);
    return work;
  };

  async function publishAtoms(input: Parameters<NonNullable<AgentTask['publishModel']>>[0], signal: AbortSignal) {
    const selection = { chains: input.pdbChains, ligands: input.ligands, assembly: input.assembly };
    const prepared = input.pdbId !== undefined
      ? await prepareMolecularAtoms({ accession: input.pdbId, ...selection }, signal)
      : await prepareBundledAtoms(input.fixtureId!, selection, signal);
    signal.throwIfAborted();
    const { summary } = prepared;
    const used = Object.values(assets).reduce((sum, asset) => sum + (asset.kind === 'atoms' ? asset.metadata.count : 0), 0);
    const existing = Object.hasOwn(assets, `atoms-${createHash('sha256').update(prepared.bytes).digest('hex')}`);
    if (!existing && used + summary.count > atomBudget) throw new Error(`Lesson atom budget exceeded: ${used.toLocaleString("en-US")} atoms already published + ${summary.count.toLocaleString("en-US")} requested > ${atomBudget.toLocaleString("en-US")}. Reuse an existing atoms asset or select fewer chains.`);
    const published = await store.publishAtoms(prepared.bytes, { source: summary.provenance.url, license: 'CC0-1.0', attribution: 'wwPDB depositors via RCSB PDB', atoms: summary });
    signal.throwIfAborted();
    assets[published.id] = published.asset;
    Object.assign(provenance, await store.provenance({ [published.id]: published.asset }));
    await atomicWrite(path, JSON.stringify(assets));
    return { id: published.id, ...summary };
  }

  let catalog: { key: string; descriptors: AssetDescriptor[] } | undefined;
  return {
    assets,
    publish,
    /** GLB model inventory for the scene compiler. Atoms assets are listed by atoms(). */
    metadata: () => modelMetadata(assets),
    atoms: (): Record<string, AtomsMetadata> => Object.fromEntries(Object.entries(assets).flatMap(([id, asset]) => asset.kind === 'atoms' ? [[id, asset.metadata]] : [])),
    context: () => Object.fromEntries(Object.entries(provenance).flatMap(([id, p]): [string, unknown][] => p.scientific ? [[id, describeBundledModel(p.scientific)]] : p.atoms ? [[id, p.atoms]] : [])),
    forRendering: () => store.forRendering(assets),
    /** Hash-verified bytes of only the atoms assets a compiled scene references (scene inspection leases them). */
    sceneAtoms: async (scene: CompiledScene): Promise<CandidateAtoms[]> => {
      const ids = new Set(sceneAssetRefs([scene]).filter(ref => !('part' in ref)).map(ref => ref.id));
      const atoms = Object.entries(assets).filter(([id, asset]) => asset.kind === 'atoms' && ids.has(id));
      if (!atoms.length) return [];
      const files = (await store.forRendering(Object.fromEntries(atoms))).files;
      return atoms.map(([id, asset]) => ({ id, sha256: asset.sha256, bytes: new Uint8Array(Buffer.from(files[asset.url], 'base64')) }));
    },
    /** Compiler catalog for published atoms assets, derived from the exact stored bytes by animlib's registry. */
    atomsCatalog: async (): Promise<AssetDescriptor[]> => {
      const atoms = Object.entries(assets).filter(([, asset]) => asset.kind === 'atoms');
      if (!atoms.length) return [];
      const key = atoms.map(([id, asset]) => `${id}:${asset.sha256}`).join('|');
      if (catalog?.key === key) return catalog.descriptors;
      const files = (await store.forRendering(Object.fromEntries(atoms))).files;
      const registry = await createAssetRegistry(atoms.map(([id, asset]) => ({ id, kind: 'atoms' as const, version: 1 as const, bytes: new Uint8Array(Buffer.from(files[asset.url], 'base64')) })));
      catalog = { key, descriptors: structuredClone(registry.catalog) };
      return catalog.descriptors;
    },
  };
}
