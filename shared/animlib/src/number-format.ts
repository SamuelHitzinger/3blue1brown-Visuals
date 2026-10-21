import type { Geometry } from './types.js';

/** Counter formatting shared by VM-boundary validation and LaTeX layout (defaults: 2 decimals, 1 digit). */
export function numberFormat(format: Geometry['numberFormat']): { decimals: number; digits: number } {
  if (format !== undefined && (!format || typeof format !== 'object' || Array.isArray(format))) throw new Error('Invalid numeric format');
  const decimals = format?.decimals === undefined ? 2 : format.decimals, digits = format?.digits === undefined ? 1 : format.digits;
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 4 || !Number.isInteger(digits) || digits < 1 || digits > 6) throw new Error('Numeric format requires decimals 0–4 and digits 1–6');
  return { decimals, digits };
}
