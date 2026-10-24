/**
 * `shot.json` — everything a scene is evaluated with, explicit and versioned: assets, input (seed, controls),
 * viewport and fps, and (for targets) which elements play which roles and when the target's events happen.
 * Paths resolve relative to the config file; nothing is discovered from the working directory.
 */
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

export interface ShotConfig {
  schemaVersion: 'animlib.shot/1';
  /** Resolved absolute path of the config file (absent for the defaults). */
  path?: string;
  scene?: string;
  assets: string[];
  input: { seed?: number; controls?: Record<string, number | boolean | string> };
  viewport: [number, number];
  fps: number;
  target?: string;
  /** Target role → element id or atom selection (`dna@strand2:0-40`). */
  roles: Record<string, string>;
  /** Target event → [start, end] seconds in this scene. */
  events: Record<string, [number, number]>;
}

export class InputError extends Error {}

const KEYS = ['schemaVersion', 'scene', 'assets', 'input', 'viewport', 'fps', 'target', 'roles', 'events'];
export const defaultConfig = (): ShotConfig => ({ schemaVersion: 'animlib.shot/1', assets: [], input: {}, viewport: [1280, 720], fps: 30, roles: {}, events: {} });

export async function loadConfig(path: string | undefined): Promise<ShotConfig> {
  if (!path) return defaultConfig();
  const file = resolve(path);
  let raw: unknown;
  try { raw = JSON.parse(await readFile(file, 'utf8')); } catch (e) { throw new InputError(`Cannot read config ${path}: ${(e as Error).message}`); }
  return validateConfig(raw, file);
}

export function validateConfig(raw: unknown, file?: string): ShotConfig {
  const fail = (msg: string): never => { throw new InputError(`${file ?? 'config'}: ${msg}. Expected e.g. {"schemaVersion":"animlib.shot/1","assets":["structures/rpa.aatm"],"input":{"seed":1},"viewport":[1280,720],"fps":30}`); };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail('must be a JSON object');
  const o = raw as Record<string, unknown>;
  const unknown = Object.keys(o).filter(k => !KEYS.includes(k));
  if (unknown.length) fail(`unknown key(s) ${unknown.join(', ')} (allowed: ${KEYS.join(', ')})`);
  if (o.schemaVersion !== 'animlib.shot/1') fail('schemaVersion must be "animlib.shot/1"');
  const base = file ? dirname(file) : process.cwd(), at = (p: string) => resolve(base, p);
  const c = defaultConfig();
  if (file) c.path = file;
  if (o.scene !== undefined) { if (typeof o.scene !== 'string') fail('scene must be a path'); c.scene = at(o.scene as string); }
  if (o.assets !== undefined) { if (!Array.isArray(o.assets) || !o.assets.every(a => typeof a === 'string')) fail('assets must be an array of paths (.aatm atoms files or model package manifests)'); c.assets = (o.assets as string[]).map(at); }
  if (o.input !== undefined) {
    const i = o.input as Record<string, unknown>;
    if (!i || typeof i !== 'object' || Object.keys(i).some(k => k !== 'seed' && k !== 'controls')) fail('input takes only seed and controls');
    if (i.seed !== undefined && !Number.isInteger(i.seed)) fail('input.seed must be an integer');
    if (i.controls !== undefined && (typeof i.controls !== 'object' || !i.controls)) fail('input.controls must be an object of control values');
    c.input = i as ShotConfig['input'];
  }
  if (o.viewport !== undefined) { const v = o.viewport as number[]; if (!Array.isArray(v) || v.length !== 2 || !v.every(n => Number.isInteger(n) && n >= 64 && n <= 7680)) fail('viewport must be [width, height] in pixels (64–7680)'); c.viewport = [v[0], v[1]]; }
  if (o.fps !== undefined) { if (!Number.isInteger(o.fps) || (o.fps as number) < 1 || (o.fps as number) > 120) fail('fps must be an integer 1–120'); c.fps = o.fps as number; }
  if (o.target !== undefined) { if (typeof o.target !== 'string') fail('target must be a target id'); c.target = o.target as string; }
  if (o.roles !== undefined) { if (typeof o.roles !== 'object' || !o.roles || !Object.values(o.roles).every(v => typeof v === 'string')) fail('roles must map role ids to element ids or selections'); c.roles = o.roles as Record<string, string>; }
  if (o.events !== undefined) {
    const e = o.events as Record<string, unknown>;
    if (typeof e !== 'object' || !e || !Object.values(e).every(v => Array.isArray(v) && v.length === 2 && v.every(n => typeof n === 'number' && Number.isFinite(n)) && (v as number[])[1] > (v as number[])[0])) fail('events must map event ids to [start, end] seconds with end > start');
    c.events = e as Record<string, [number, number]>;
  }
  return c;
}
