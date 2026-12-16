import {describe,it,expect} from 'vitest';
import {compileSource} from '../src/compiler.js';
import {flattenSvgPath,layoutLatex,layoutLatexGeometry,rewriteParts,validateLatexMap} from '../src/latex.js';
import type { Geometry } from '../src/types.js';
import {textTex} from '../src/render-geometry.js';
describe('named LaTeX parts',()=> {
  it('retains surrounding fraction layout and tags named descendants',()=> {
    const layout=layoutLatex(String.raw`\frac{\animpart{numerator}{x+1}}{\animpart{denominator}{2}}`);
    expect(layout.parts).toEqual(new Set(['numerator','denominator']));
    expect(layout.paths.some(p=>p.part==='numerator')).toBe(true);
    expect(layout.paths.some(p=>p.part==='denominator')).toBe(true);
    expect(layout.paths.some(p=>!p.part)).toBe(true);
    expect(layout.width).toBeGreaterThan(0);expect(layout.height).toBeGreaterThan(0);
    expect(layout.paths.flatMap(p=>p.contours.flat()).every(p=>p.every(Number.isFinite))).toBe(true);
  });
  it('validates explicit part mappings without automatic symbol matches',()=> {
    const a=layoutLatex(String.raw`\animpart{a}{x}=\animpart{b}{1}`),b=layoutLatex(String.raw`\animpart{result}{y}`);
    expect(()=>validateLatexMap(a,b,{a:'result'})).not.toThrow();
    expect(()=>validateLatexMap(a,b,{missing:'result'})).toThrow('source');
    expect(()=>validateLatexMap(a,b,{a:'missing'})).toThrow('target');
    expect(()=>validateLatexMap(a,b,{a:'result',b:'result'})).toThrow('more than once');
  });
  it('rejects malformed TeX and ambiguous part markers',()=> {
    expect(()=>layoutLatex(String.raw`\unknownAnimationMacro{x}`)).toThrow('Invalid LaTeX');
    expect(()=>rewriteParts(String.raw`\animpart{a}{x}+\animpart{a}{y}`)).toThrow('Duplicate');
    expect(()=>rewriteParts(String.raw`\animpart{outer}{\animpart{inner}{x}}`)).toThrow('Nested');
    expect(()=>rewriteParts(String.raw`\animpart{a}{x`)).toThrow('Unclosed');
  });
});

it('uses bundled vector glyphs for labels and rejects missing glyphs explicitly',()=> {
  expect(layoutLatex(String.raw`\text{Bubble sort · ascending}`).paths.length).toBeGreaterThan(15);
  expect(()=>layoutLatex(String.raw`\text{emoji 😄}`)).toThrow('vector glyph');
});

describe('stable formula placement and numeric slots',()=>{
  const formula:Geometry={kind:'latex',anchor:'v',numbers:{x:1,y:2},numberFormat:{digits:2,decimals:2},tex:String.raw`\animpart{v}{v}\animpart{eq}{=}\animpart{rhs}{\begin{pmatrix}\animnum{x}\\\animnum{y}\end{pmatrix}}`};
  const points=(geometry:Geometry,part:string)=>layoutLatexGeometry(geometry).paths.filter(p=>p.part===part).flatMap(p=>p.contours.flat());
  const samePoints=(a:number[][],b:number[][])=>{expect(a.length).toBe(b.length);a.forEach((p,i)=>p.forEach((v,j)=>expect(v).toBeCloseTo(b[i][j],10)));};
  it('keeps v, equals, and the complete vector stationary when a matrix symbol is prefixed',()=>{
    const prefixed={...formula,tex:String.raw`\animpart{A}{A}`+formula.tex};
    for(const part of ['v','eq','rhs'])samePoints(points(formula,part),points(prefixed,part));
    const v=points(formula,'v');
    expect((Math.min(...v.map(p=>p[0]))+Math.max(...v.map(p=>p[0])))/2).toBeCloseTo(0,10);
    expect((Math.min(...v.map(p=>p[1]))+Math.max(...v.map(p=>p[1])))/2).toBeCloseTo(0,10);
  });
  it('keeps equals and reserved vector-cell geometry unchanged as values count through zero',()=>{
    const target={...formula,numbers:{x:-9.8,y:0.02}};
    samePoints(points(formula,'eq'),points(target,'eq'));
    const a=layoutLatexGeometry(formula),b=layoutLatexGeometry(target);
    a.numericSlots.forEach((slot,i)=>{
      samePoints(slot.contours.flat(),b.numericSlots[i].contours.flat());
      expect(slot.baseline).toBeCloseTo(b.numericSlots[i].baseline,10);
    });
  });
  it('draws only the current number, without reserved minus signs or padding digits',()=>{
    const numeric=layoutLatexGeometry({kind:'latex',tex:String.raw`\animnum{x}`,numbers:{x:1},numberFormat:{digits:3,decimals:2}});
    expect(numeric.paths).toHaveLength(layoutLatex('1.00').paths.length);
    expect(numeric.numericSlots).toHaveLength(1);
    expect(layoutLatex(String.raw`\phantom{-00.00}`).paths).toHaveLength(0);
  });
  it('composes counter values that match a whole MathJax layout of the same digits',()=>{
    for(const value of [0,-0.5,12.34,-99.99,7.01,-3.86,45.67,80.09]) {
      const formatted=value.toFixed(2),whole=layoutLatex(formatted).paths.flatMap(p=>p.contours.flat());
      const slot=layoutLatexGeometry({kind:'latex',tex:String.raw`\animnum{x}`,numbers:{x:value},numberFormat:{decimals:2,digits:2}});
      const composed=slot.paths.flatMap(p=>p.contours.flat());
      expect(composed.length).toBe(whole.length);
      const dx=composed[0][0]-whole[0][0],dy=composed[0][1]-whole[0][1];
      composed.forEach((p,i)=>{expect(p[0]-dx).toBeCloseTo(whole[i][0],9);expect(p[1]-dy).toBeCloseTo(whole[i][1],9);});
    }
    const g:Geometry={kind:'latex',tex:String.raw`x=\animnum{x}`,numbers:{x:1}};
    expect(layoutLatexGeometry({...g})).toBe(layoutLatexGeometry({...g}));
  });
  it('reports missing numeric values and missing named anchors',()=>{
    expect(()=>layoutLatexGeometry({...formula,numbers:{x:1}})).toThrow('Missing numeric');
    expect(()=>layoutLatexGeometry({...formula,anchor:'missing'})).toThrow('anchor');
  });
});

describe('SVG glyph command fidelity',()=>{
  it('retains exact short H/V/L corners instead of crossing them during uniform sampling',()=>{
    const contours=flattenSvgPath('M0 0H100V1H101V100H0Z');
    expect(contours[0]).toContainEqual([100,0,0]);
    expect(contours[0]).toContainEqual([100,1,0]);
    expect(contours[0]).toContainEqual([101,1,0]);
  });
  it('normalizes reflected quadratic controls and keeps all curve endpoints',()=>{
    const contours=flattenSvgPath('M0 0Q10 20 20 0T40 0L40 20Z');
    expect(contours[0]).toContainEqual([20,0,0]);
    expect(contours[0]).toContainEqual([40,0,0]);
    expect(Math.max(...contours[0].map(p=>p[1]))).toBeGreaterThan(8);
    expect(Math.min(...contours[0].map(p=>p[1]))).toBeLessThan(-8);
  });
});

describe('LaTeX compile-time error preflight', () => {
  it('surfaces an explicit error naming the label and TeX error for unknown macros and parse errors', async () => {
    await expect(compileSource(`export default scene({ mode: '2d' }, s => {
      s.latex('bad-macro', { tex: String.raw\`\\unknownMacro{x}\`, position: [0, 0] });
      s.wait(1);
    });`)).rejects.toThrow(/bad-macro.*Undefined control sequence \\unknownMacro/);

    await expect(compileSource(`export default scene({ mode: '2d' }, s => {
      s.latex('bad-brace', { tex: String.raw\`\\frac{a\`, position: [0, 0] });
      s.wait(1);
    });`)).rejects.toThrow(/bad-brace.*Missing close brace/);

    // Also catches broken LaTeX in a morph target and names the label.
    await expect(compileSource(`export default scene({ mode: '2d' }, s => {
      const eq = s.latex('morph-eq', { tex: 'x^2', position: [0, 0] });
      s.play(eq.morphTo({ kind: 'latex', tex: String.raw\`\\notAMacro{y}\` }, { map: {} }), { duration: 1 });
    });`)).rejects.toThrow(/morph-eq.*Undefined control sequence \\notAMacro/);
  });
});

describe('plain text',()=> {
  it('shows every character as typed, one glyph each, with no stray backslash',()=> {
    for(const text of ['16° takes 0.37% longer','a_b c&d e#f g^h i~j','{k} $5 x\\y','C:\\animparts']) expect(layoutLatex(textTex(text)).paths.length).toBe(text.replace(/\s/g,'').length);
  });
  it('draws Greek letters, super- and subscripts, fractions and accents that text mode has no glyph for',()=> {
    for(const c of [...'αβγδεζηθικλμνξπρστυφχψωΓΘΛΞΠΣΦΨΩΔ²³¹⁰⁴ⁿ₀₁₂µ½¼¾√∞≤≥≠≈±×÷°→·′éèüöñçå']) expect(()=>layoutLatex(textTex(`a${c}b`))).not.toThrow();
    expect(layoutLatex(textTex('θ = 10°')).paths.length).toBe(5);
    expect(layoutLatex(textTex('x²')).paths.length).toBe(2);
  });
});
