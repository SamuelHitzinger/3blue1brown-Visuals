/** Scene `look`: background and post stack settings. Authored values are stored; defaults resolve per camera at render time. */
import type { CameraState, ColorPalette, PaletteColor } from './types.js';
import { paletteResolver, parseColor } from './palette.js';

/** Palette token or an opaque `#rrggbb` grading color (look colors only). */
export type LookColor = PaletteColor | `#${string}`;
export interface LookOptions {
  /** Default #050b16 (deep navy). */
  background?: LookColor;
  /** Hemisphere SSAO. radius in world units (default 0.5), strength 0–2 (default 0.9). */
  ambientOcclusion?: { radius?: number; strength?: number } | false;
  /** Depth fog toward `color` (default background). near/far are eye distances in world units
   * (defaults: camera distance and 2.2× camera distance); desaturate 0–1 (default 0.7). */
  fog?: { color?: LookColor; near?: number; far?: number; desaturate?: number } | false;
  /** Post depth of field. focus: eye distance in world units (default camera.focus.distance, else camera distance);
   * range: sharp half-depth (default 15% of focus); maxBlur: radius as a fraction of view height, 0–0.04 (default 0.012). */
  depthOfField?: { focus?: number; range?: number; maxBlur?: number } | false;
  /** Linear exposure multiplier, 0.05–8, default 1. */
  exposure?: number;
  toneMap?: 'aces' | 'none';
}
export type SceneLook = 'cinematic' | 'schematic' | LookOptions;
export interface ResolvedLook {
  background: [number, number, number];
  ao?: { radius: number; strength: number };
  fog?: { color: [number, number, number]; near: number; far: number; desaturate: number };
  dof?: { focus: number; range: number; maxBlur: number };
  exposure: number;
  aces: boolean;
}
export const CINEMATIC_BACKGROUND = '#050b16';
export const SCHEMATIC_BACKGROUND = '#0D1117';

function lookColor(value: unknown, label: string): void {
  if (typeof value !== 'string' || !(/^#[0-9a-fA-F]{6}$/.test(value) || /^[A-Z][A-Z_]*$/.test(value))) throw new Error(`look ${label} must be a Color token or #rrggbb`);
}
const range = (value: unknown, min: number, max: number, label: string) => {
  if (value !== undefined && !(typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max)) throw new Error(`look ${label} must be between ${min} and ${max}`);
};
const keys = (value: object, allowed: string[], label: string) => {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) throw new Error(`Invalid look ${label}; allowed keys: ${allowed.join(', ')}`);
};
/** Host validation of the authored look (crosses the VM boundary). */
export function validateLook(look: unknown, palette?: ColorPalette): void {
  if (look === undefined || look === 'cinematic' || look === 'schematic') return;
  keys(look as object, ['background', 'ambientOcclusion', 'fog', 'depthOfField', 'exposure', 'toneMap'], 'options');
  const l = look as LookOptions, resolver = paletteResolver(palette);
  const color = (value: unknown, label: string) => {
    if (value === undefined) return; lookColor(value, label);
    if (!(value as string).startsWith('#')) resolver.validate(value);
  };
  color(l.background, 'background');
  if (l.ambientOcclusion !== undefined && l.ambientOcclusion !== false) {
    keys(l.ambientOcclusion, ['radius', 'strength'], 'ambientOcclusion'); range(l.ambientOcclusion.radius, 1e-4, 1e4, 'AO radius'); range(l.ambientOcclusion.strength, 0, 2, 'AO strength');
  }
  if (l.fog !== undefined && l.fog !== false) {
    keys(l.fog, ['color', 'near', 'far', 'desaturate'], 'fog'); color(l.fog.color, 'fog color');
    range(l.fog.near, 0, 1e6, 'fog near'); range(l.fog.far, 0, 1e6, 'fog far'); range(l.fog.desaturate, 0, 1, 'fog desaturate');
    if (l.fog.near !== undefined && l.fog.far !== undefined && !(l.fog.far > l.fog.near)) throw new Error('look fog far must exceed near');
  }
  if (l.depthOfField !== undefined && l.depthOfField !== false) {
    keys(l.depthOfField, ['focus', 'range', 'maxBlur'], 'depthOfField');
    range(l.depthOfField.focus, 1e-3, 1e6, 'DOF focus'); range(l.depthOfField.range, 0, 1e6, 'DOF range'); range(l.depthOfField.maxBlur, 0, 0.04, 'DOF maxBlur');
  }
  range(l.exposure, 0.05, 8, 'exposure');
  if (l.toneMap !== undefined && l.toneMap !== 'aces' && l.toneMap !== 'none') throw new Error("look toneMap must be 'aces' or 'none'");
}
function rgb(value: LookColor, palette?: ColorPalette): [number, number, number] {
  const css = value.startsWith('#') ? value : paletteResolver(palette).resolve(value as PaletteColor);
  return parseColor(css).slice(0, 3) as [number, number, number];
}
/** Defaults that depend on the camera (fog distances, focus) resolve here, every frame. */
export function resolveLook(look: SceneLook | undefined, camera: CameraState, palette?: ColorPalette): ResolvedLook | undefined {
  if (look === undefined) return;
  const l: LookOptions = look === 'cinematic' ? {}
    : look === 'schematic' ? { background: SCHEMATIC_BACKGROUND, ambientOcclusion: false, fog: false, depthOfField: false, exposure: 1, toneMap: 'none' }
    : look;
  const background = rgb(l.background ?? CINEMATIC_BACKGROUND, palette);
  const focusDistance = camera.focus?.distance ?? camera.distance;
  const ao = l.ambientOcclusion === false ? undefined : { radius: l.ambientOcclusion?.radius ?? 0.5, strength: l.ambientOcclusion?.strength ?? 0.9 };
  const fog = l.fog === false ? undefined : (() => {
    const near = l.fog?.near ?? camera.distance, far = Math.max(near + 1e-3, l.fog?.far ?? Math.max(near * 1.5, camera.distance * 2.2));
    return { color: l.fog?.color ? rgb(l.fog.color, palette) : background, near, far, desaturate: l.fog?.desaturate ?? 0.7 };
  })();
  const dof = l.depthOfField === false ? undefined : (() => {
    const focus = l.depthOfField?.focus ?? focusDistance;
    return { focus, range: l.depthOfField?.range ?? focus * 0.15, maxBlur: l.depthOfField?.maxBlur ?? 0.012 };
  })();
  return { background, ...(ao ? { ao } : {}), ...(fog ? { fog } : {}), ...(dof ? { dof } : {}), exposure: l.exposure ?? 1, aces: (l.toneMap ?? 'aces') === 'aces' };
}
