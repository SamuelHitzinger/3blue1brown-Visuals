import { join } from 'node:path';
import { createModelGLB } from 'animlib/core';
import type { GeneratedModel, ModelAsset } from 'animlib/core';
import { ModelAssets } from '../model-assets.js';
import { describeBundledModel, prepareBundledModel } from '../bundled-models.js';
import { prepareMolecularModel } from '../molecular-models.js';
import { atomicWrite, readSaved } from '../files.js';
import type { AgentTask } from './runtime.js';

const MAX_MODELS = 16;

/** The models a job has published, persisted in its directory. Publications run one at a time. */
export async function jobModels(directory: string) {
  const store = new ModelAssets();
  const path = join(directory, 'model-assets.json');
  const assets: Record<string, ModelAsset> = JSON.parse(await readSaved(path) ?? '{}');
  const provenance = await store.provenance(assets);
  let queue: Promise<unknown> = Promise.resolve();

  const publish: NonNullable<AgentTask['publishModel']> = (input, signal) => {
    const work = queue.then(async () => {
      signal.throwIfAborted();
      if ([input.fixtureId, input.url, input.generated, input.pdbId].filter(value => value !== undefined).length !== 1) throw new Error('Provide exactly one of fixtureId, pdbId, url or generated');
      if (input.pdbChains !== undefined && input.pdbId === undefined) throw new Error('pdbChains requires pdbId');
      if (Object.keys(assets).length >= MAX_MODELS) throw new Error(`Lesson model limit reached (${MAX_MODELS})`);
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

  return {
    assets,
    publish,
    metadata: () => Object.fromEntries(Object.entries(assets).map(([id, asset]) => [id, asset.metadata])),
    context: () => Object.fromEntries(Object.entries(provenance).flatMap(([id, p]) => p.scientific ? [[id, describeBundledModel(p.scientific)]] : [])),
    forRendering: () => store.forRendering(assets),
  };
}
