/**
 * "Did you mean" for unknown API calls — the most common authoring failure. The real API is enumerated from the
 * sandbox itself (scene builder, molecular stage, DNA and molecule handles, camera), so suggestions never name
 * something that does not exist.
 */
import { withOfflineScene } from '../offline-sampling.js';

const PROBE = `export default scene({ mode: '3d' }, s => {
  const st = molecularStage(s, { crowd: false, thermal: false });
  const dna = st.dna('d', { basePairs: 20, dynamic: true }), b = st.blob('b', { radius: 10 });
  s.text('probe', { text: JSON.stringify({ s: Object.keys(s), st: Object.keys(st), dna: Object.keys(dna), handle: Object.keys(b), camera: Object.keys(s.camera ?? {}), 'st.camera': Object.keys(st.camera ?? {}) }) });
  s.wait(0.1);
});`;

/** Owner → member names, e.g. { s: ['circle', …], st: ['dna', …], dna: ['dock', …] }. */
export type ApiInventory = Record<string, string[]>;
let inventory: Promise<ApiInventory> | undefined;
export function apiInventory(): Promise<ApiInventory> {
  return inventory ??= withOfflineScene(PROBE, {}, s => JSON.parse((s.sample(0.05).elements.find(e => e.id === 'probe')!.geometry as unknown as { text: string }).text) as ApiInventory);
}
export const GLOBALS = ['scene', 'molecularStage', 'Color', 'Math', 'JSON', 'Array', 'Object', 'Number', 'String'];

function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1));
  return d[a.length][b.length];
}

/** `unknown`: the failing call; `candidates`: closest real names; `owners`: when the method exists but on other receivers. */
export interface Suggestion { unknown: string; candidates: { symbol: string; owner: string }[]; owners?: string[] }

/**
 * From a compile diagnostic (message, line, column) and the source: the member call or global that failed, and
 * the closest real names (by edit distance, owners preferred when the receiver name matches one).
 */
export async function suggestFor(diag: { message: string; line?: number; column?: number }, source: string): Promise<Suggestion | undefined> {
  const api = await apiInventory();
  const notDefined = /'?([A-Za-z_$][\w$]*)'? is not defined/.exec(diag.message);
  if (notDefined) {
    const name = notDefined[1], all = [...GLOBALS, ...Object.values(api).flat()];
    const ranked = [...new Set(all)].map(n => ({ n, d: distance(name, n) })).filter(x => x.d <= Math.max(2, Math.floor(name.length / 3))).sort((a, b) => a.d - b.d).slice(0, 3);
    // Non-global names are suggested with their receiver (`s.circle`, not `circle`): the suggestion must be callable.
    const qualified = (owner: string, n: string) => owner === 'global' ? n : `${owner === 'camera' ? 's.camera' : owner}.${n}`;
    return ranked.length ? { unknown: name, candidates: ranked.map(r => { const owner = GLOBALS.includes(r.n) ? 'global' : Object.keys(api).find(k => api[k].includes(r.n))!; return { symbol: qualified(owner, r.n), owner }; }) } : undefined;
  }
  if (!/not a function|is undefined|cannot read propert/i.test(diag.message) || diag.line === undefined) return undefined;
  const line = source.replace(/\r\n?/g, '\n').split('\n')[diag.line - 1] ?? '';
  const calls = [...line.matchAll(/([A-Za-z_$][\w$]*)\s*\.\s*([A-Za-z_$][\w$]*)\s*\(/g)];
  if (!calls.length) return undefined;
  const col = (diag.column ?? 1) - 1;
  // The call nearest the reported column, preferring members that do not exist anywhere in the API.
  const known = new Set(Object.values(api).flat());
  const pick = calls.filter(c => !known.has(c[2])).sort((a, b) => Math.abs(a.index! - col) - Math.abs(b.index! - col))[0] ?? calls.sort((a, b) => Math.abs(a.index! - col) - Math.abs(b.index! - col))[0];
  const [, receiver, member] = pick;
  // A real method called on the wrong receiver: say where it lives instead of suggesting itself.
  if (known.has(member)) {
    const owners = Object.keys(api).filter(o => api[o].includes(member));
    return { unknown: `${receiver}.${member}`, candidates: [], owners: owners.map(o => `${o === 'handle' ? 'handle' : o === 'camera' ? 's.camera' : o}.${member}`) };
  }
  const owners = Object.keys(api).filter(o => o === receiver || (receiver === 'stage' && o === 'st'));
  const pool = Object.entries(api).flatMap(([owner, names]) => names.map(n => ({ owner, n, bias: owners.includes(owner) ? -0.5 : 0 })));
  const ranked = pool.map(x => ({ ...x, d: distance(member, x.n) + x.bias })).filter(x => x.d <= Math.max(2, Math.floor(member.length / 3))).sort((a, b) => a.d - b.d);
  const seen = new Set<string>(), candidates: Suggestion['candidates'] = [];
  for (const r of ranked) { const sym = `${r.owner === 'handle' ? 'handle' : r.owner}.${r.n}`; if (seen.has(sym)) continue; seen.add(sym); candidates.push({ symbol: sym, owner: r.owner }); if (candidates.length === 3) break; }
  return { unknown: `${receiver}.${member}`, candidates };
}
