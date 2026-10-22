/** Browser-side atoms assets: fetch published AATM files, verify them, and expose them through an asset registry. */
import { createAssetRegistry } from './asset-registry.js';
import { ASSET_LIMITS, assetCheck } from './asset-validation.js';
import type { AssetDescriptor, AssetImageRef, AssetLease, AssetRef, AssetRegistry } from './asset-types.js';
import type { AtomsAsset } from './model-types.js';
import type { Asset } from './types.js';

/** Largest AATM download (4,000,000 atoms at 23 bytes plus header) and resident decoded atoms per player. */
export const PLAYER_ATOMS_LIMITS = Object.freeze({ bytes: 128 * 1024 * 1024, decodedBytes: ASSET_LIMITS.registryBytes });
type Read = (asset: AtomsAsset, signal: AbortSignal) => Promise<Uint8Array<ArrayBuffer>>;
interface Entry { asset: AtomsAsset; ready: Promise<void>; registry?: AssetRegistry; error?: Error }

async function fetchBytes(asset: AtomsAsset, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const response = await fetch(asset.url, { signal });
  if (!response.ok) throw new Error(`failed to load (${response.status})`);
  if (Number(response.headers.get('content-length')) > PLAYER_ATOMS_LIMITS.bytes) throw new Error('download exceeds 128 MB');
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > PLAYER_ATOMS_LIMITS.bytes) throw new Error('download exceeds 128 MB');
  return bytes;
}

/**
 * Owns the player's atoms assets. `registry` is a stable composite of the host's prepared registry (models,
 * images, atoms) and one registry per loaded atoms asset; its catalog grows as downloads finish.
 */
export class PlayerAtomsAssets {
  private entries = new Map<string, Entry>();
  private abort = new AbortController();
  private decodedBytes = 0;
  private disposed = false;
  readonly registry: AssetRegistry;
  constructor(private host?: AssetRegistry, private read: Read = fetchBytes) {
    const self = this;
    this.registry = Object.freeze({
      get catalog(): AssetDescriptor[] { return [...(self.host?.catalog ?? []), ...[...self.entries.values()].flatMap(e => e.registry?.catalog ?? [])]; },
      acquire: (refs: readonly AssetRef[]) => this.acquire(refs),
      stats: () => {
        const parts = [this.host, ...[...this.entries.values()].map(e => e.registry)].filter((r): r is AssetRegistry => Boolean(r)).map(r => r.stats());
        return parts.reduce((sum, s) => ({ decodedBytes: sum.decodedBytes + s.decodedBytes, pinnedBytes: sum.pinnedBytes + s.pinnedBytes, leases: sum.leases + s.leases, models: sum.models + s.models }), { decodedBytes: 0, pinnedBytes: 0, leases: 0, models: 0 });
      },
    });
  }
  /** Start loading every atoms asset; ids are immutable (same sha256, or same url without one). */
  register(assets: Record<string, Asset>): void {
    assetCheck(!this.disposed, 'atoms assets are disposed');
    const candidates = Object.entries(assets ?? {}).filter((e): e is [string, AtomsAsset] => e[1]?.kind === 'atoms');
    for (const [id, a] of candidates) {
      assetCheck(/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(id) && typeof a.url === 'string' && a.url.length > 0 && (a.sha256 === undefined || /^[a-f0-9]{64}$/.test(a.sha256)), `invalid atoms asset ${id}`);
      const m = a.metadata;
      assetCheck(m && m.version === 1 && m.format === 'AATM' && Number.isInteger(m.count) && m.count > 0 && m.count <= 4_000_000 && Number.isInteger(m.byteLength) && m.byteLength > 0 && m.byteLength <= PLAYER_ATOMS_LIMITS.bytes, `invalid atoms metadata for ${id}`);
      assetCheck(!this.host?.catalog.some(d => d.id === id), `atoms asset ${id} duplicates a prepared asset ID`);
      const previous = this.entries.get(id)?.asset;
      if (previous) assetCheck(previous.sha256 ? previous.sha256 === a.sha256 : previous.url === a.url && a.sha256 === undefined, `atoms asset is immutable: ${id}`);
    }
    for (const [id, a] of candidates) if (!this.entries.has(id)) {
      const asset = structuredClone(a), entry: Entry = { asset, ready: Promise.resolve() };
      entry.ready = this.load(id, entry).catch(error => { entry.error = error instanceof Error ? error : new Error(String(error)); });
      this.entries.set(id, entry);
    }
  }
  private async load(id: string, entry: Entry): Promise<void> {
    const { asset } = entry, decoded = asset.metadata.count * 24;
    assetCheck(this.decodedBytes + decoded <= PLAYER_ATOMS_LIMITS.decodedBytes, `atoms asset ${id} exceeds the player's resident atom budget`);
    this.decodedBytes += decoded;
    try {
      const bytes = await this.read(asset, this.abort.signal);
      assetCheck(bytes.byteLength === asset.metadata.byteLength, `atoms asset ${id} has ${bytes.byteLength} bytes, expected ${asset.metadata.byteLength}`);
      // The registry verifies sha256 when SubtleCrypto exists and otherwise trusts the host's digest.
      const registry = await createAssetRegistry([{ id, kind: 'atoms', version: 1, bytes, ...(asset.sha256 ? { sha256: asset.sha256 } : {}) }]);
      const descriptor = registry.catalog[0];
      assetCheck(descriptor.kind === 'atoms' && descriptor.count === asset.metadata.count, `atoms asset ${id} does not match its metadata`);
      if (this.disposed) throw new Error('atoms assets are disposed');
      entry.registry = registry;
    } catch (error) {
      this.decodedBytes -= decoded;
      throw new Error(`Atoms asset ${id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  /** Settle every pending download (failed assets stay out of the catalog; see `error`). */
  async ready(): Promise<void> { await Promise.all([...this.entries.values()].map(e => e.ready)); }
  /** Load failure of an atoms asset, if any. */
  error(id: string): Error | undefined { return this.entries.get(id)?.error; }
  private acquire(refs: readonly AssetRef[]): AssetLease {
    const own = new Map<AssetRegistry, AssetRef[]>(), hostRefs: AssetRef[] = [];
    for (const ref of refs) {
      const entry = !('part' in ref) ? this.entries.get(ref.id) : undefined;
      if (entry?.registry) own.set(entry.registry, [...(own.get(entry.registry) ?? []), ref]);
      else hostRefs.push(ref);
    }
    assetCheck(!hostRefs.length || this.host, `missing atoms asset ${(hostRefs[0] as AssetImageRef | undefined)?.id ?? ''}${hostRefs[0] && this.error(hostRefs[0].id) ? ` (${this.error(hostRefs[0].id)!.message})` : ''}`);
    const leases: AssetLease[] = [];
    try {
      if (hostRefs.length) leases.push(this.host!.acquire(hostRefs));
      for (const [registry, list] of own) leases.push(registry.acquire(list));
    } catch (error) { for (const lease of leases) lease.dispose(); throw error; }
    const hostLease = hostRefs.length ? leases[0] : undefined;
    const atomsLease = (ref: AssetImageRef) => { const registry = this.entries.get(ref.id)?.registry; return registry ? leases[(hostLease ? 1 : 0) + [...own.keys()].indexOf(registry)] : hostLease; };
    return Object.freeze({
      resolve: ref => { assetCheck(hostLease, 'reference not held by lease: ' + ref.id); return hostLease.resolve(ref); },
      resolveImage: ref => { assetCheck(hostLease?.resolveImage, 'image reference not held by lease: ' + ref.id); return hostLease.resolveImage(ref); },
      resolveAtoms: ref => { const lease = atomsLease(ref); assetCheck(lease?.resolveAtoms, 'atoms reference not held by lease: ' + ref.id); return lease.resolveAtoms(ref); },
      dispose: () => { for (const lease of leases.splice(0)) lease.dispose(); },
    } satisfies AssetLease);
  }
  dispose(): void { this.disposed = true; this.abort.abort(); }
}
