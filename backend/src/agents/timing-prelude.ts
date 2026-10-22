interface TimingPacket {
  audioAssetId: string;
  endMode: 'hold' | 'advance';
  scene: { durationSec: number; utterances: { words: { id: string; startSec: number; endSec: number }[] }[] };
}

const PRELUDE = 'const __narration=';

/** Deterministic source assembly: no scene behavior or timing is inferred. A prelude the model copied
 * from an earlier candidate (e.g. during a full rewrite) is replaced, never duplicated. */
export function attachTimingPrelude(source: string, input: TimingPacket, contract?: { keep: readonly string[]; remove: readonly string[] }): string {
  if (source.startsWith(PRELUDE)) source = source.slice(source.indexOf('\n') + 1);
  const { durationSec } = input.scene;
  if (!Number.isFinite(durationSec) || durationSec < 0) throw new Error('Invalid narration duration');
  const words: Record<string, [number, number]> = Object.create(null);
  for (const utterance of input.scene.utterances) for (const word of utterance.words) {
    if (Object.hasOwn(words, word.id)) throw new Error(`Duplicate narration word ID: ${word.id}`);
    // Sample-derived offsets can exceed the total by floating-point rounding.
    // Match scene validation's tolerance without clamping the authoritative values.
    if (![word.startSec,word.endSec].every(Number.isFinite) || word.startSec < 0 || word.endSec < word.startSec || word.endSec > durationSec + 1e-6) throw new Error('Invalid narration word timing');
    words[word.id] = [word.startSec,word.endSec];
  }
  const data = JSON.stringify({audioAssetId:input.audioAssetId,endMode:input.endMode,durationSec,words});
  // Parse a JSON string to avoid object-literal special handling of keys such as __proto__.
  const prelude = `const __narration=(()=>{const data=JSON.parse(${JSON.stringify(data)});const get=(id,index)=>{if(!Object.hasOwn(data.words,id))throw new Error('Unknown narration word ID: '+id);return data.words[id][index];};return Object.freeze({audioAssetId:data.audioAssetId,endMode:data.endMode,durationSec:data.durationSec,start:id=>get(id,0),end:id=>get(id,1)});})();`;
  // The plan's handoff contract rides on the same line: the runtime keeps carried and retires cleaned-up entities.
  const handoff = contract && (contract.keep.length || contract.remove.length) ? `globalThis.__sceneContract=Object.freeze(JSON.parse(${JSON.stringify(JSON.stringify({ keep: contract.keep, remove: contract.remove }))}));` : '';
  return `${prelude}${handoff}\n${source}`;
}
