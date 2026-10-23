/**
 * A small, safe arithmetic expression language for plan-supplied formulas (no host code evaluation):
 * numbers, variables, + - * / ^ (right-assoc), unary minus, parentheses, and the functions below.
 *   compile('A*cos(w*t) + B', ['t', 'A', 'w', 'B'])(…)
 */
const FUNCTIONS: Record<string, (...x: number[]) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, atan2: Math.atan2,
  sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, exp: Math.exp, log: Math.log, sqrt: Math.sqrt, abs: Math.abs,
  min: Math.min, max: Math.max, floor: Math.floor, ceil: Math.ceil, sign: Math.sign, hypot: Math.hypot,
  clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
};
const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };

type Node = { k: 'n'; v: number } | { k: 'v'; name: string } | { k: 'u'; a: Node } | { k: 'b'; op: string; a: Node; b: Node } | { k: 'f'; name: string; args: Node[] };

export class ExpressionError extends Error {}

export function parseExpression(source: string): Node {
  if (source.length > 2000) throw new ExpressionError('Expression is too long (max 2000 characters).');
  const tokens = source.match(/\s*(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|\*\*|[-+*/^(),])\s*/gy);
  if (!tokens || tokens.join('').length !== source.length) throw new ExpressionError(`Cannot parse expression "${source}".`);
  const t = tokens.map(s => s.trim()).map(s => s === '**' ? '^' : s);
  let i = 0;
  const peek = () => t[i], next = () => t[i++];
  const expect = (s: string) => { if (next() !== s) throw new ExpressionError(`Expected "${s}" in "${source}".`); };
  const primary = (): Node => {
    const tok = next();
    if (tok === undefined) throw new ExpressionError(`Unexpected end of "${source}".`);
    if (tok === '(') { const n = sum(); expect(')'); return n; }
    if (tok === '-') return { k: 'u', a: power() };
    if (tok === '+') return power();
    if (/^[\d.]/.test(tok)) return { k: 'n', v: Number(tok) };
    if (/^[A-Za-z_]/.test(tok)) {
      if (peek() === '(') {
        next();
        if (!FUNCTIONS[tok]) throw new ExpressionError(`Unknown function ${tok}. Known: ${Object.keys(FUNCTIONS).join(', ')}.`);
        const args: Node[] = [];
        if (peek() !== ')') { args.push(sum()); while (peek() === ',') { next(); args.push(sum()); } }
        expect(')');
        return { k: 'f', name: tok, args };
      }
      return CONSTANTS[tok] !== undefined ? { k: 'n', v: CONSTANTS[tok] } : { k: 'v', name: tok };
    }
    throw new ExpressionError(`Unexpected "${tok}" in "${source}".`);
  };
  const power = (): Node => { const a = primary(); if (peek() === '^') { next(); return { k: 'b', op: '^', a, b: unary() }; } return a; };
  const unary = (): Node => { if (peek() === '-') { next(); return { k: 'u', a: unary() }; } if (peek() === '+') { next(); return unary(); } return power(); };
  const product = (): Node => { let a = unary(); while (peek() === '*' || peek() === '/') { const op = next()!; a = { k: 'b', op, a, b: unary() }; } return a; };
  const sum = (): Node => { let a = product(); while (peek() === '+' || peek() === '-') { const op = next()!; a = { k: 'b', op, a, b: product() }; } return a; };
  const root = sum();
  if (i !== t.length) throw new ExpressionError(`Unexpected "${t[i]}" in "${source}".`);
  return root;
}

export function compileExpression(source: string, variables: readonly string[]): (...values: number[]) => number {
  const root = parseExpression(source), index = new Map(variables.map((v, i) => [v, i]));
  const check = (n: Node): void => {
    if (n.k === 'v' && !index.has(n.name)) throw new ExpressionError(`Unknown variable ${n.name} in "${source}". Available: ${variables.join(', ')}.`);
    if (n.k === 'u') check(n.a); if (n.k === 'b') { check(n.a); check(n.b); } if (n.k === 'f') n.args.forEach(check);
  };
  check(root);
  const run = (n: Node, v: number[]): number => {
    switch (n.k) {
      case 'n': return n.v;
      case 'v': return v[index.get(n.name)!];
      case 'u': return -run(n.a, v);
      case 'f': return FUNCTIONS[n.name](...n.args.map(a => run(a, v)));
      case 'b': { const a = run(n.a, v), b = run(n.b, v); return n.op === '+' ? a + b : n.op === '-' ? a - b : n.op === '*' ? a * b : n.op === '/' ? a / b : a ** b; }
    }
  };
  return (...values) => run(root, values);
}
