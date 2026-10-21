import { describe, expect, it } from 'vitest';
import { compileSource } from '../src/compiler.js';
import { easeAt, evaluateScene } from '../src/timeline.js';
import { parseColor, paletteResolver } from '../src/palette.js';
import type { Ease, Frame } from '../src/types.js';

const compile = (body: string, previous?: Frame) => compileSource(`export default scene({},s=>{${body}});`, previous ? { previous } : {});
const at = (frame: Frame, id: string) => frame.elements.find(e => e.id === id)!;

describe('rate functions', () => {
  const eases: Ease[] = ['linear', 'smooth', 'in', 'out', 'smoother', 'rushInto', 'rushFrom', 'overshoot'];
  it.each(eases)('%s starts at 0, ends exactly at 1 and clamps progress', ease => {
    expect(easeAt(0, ease)).toBe(0); expect(easeAt(1, ease)).toBe(1);
    expect(easeAt(-1, ease)).toBe(0); expect(easeAt(2, ease)).toBe(1);
  });
  it('keeps existing curves and shapes the new ones', () => {
    expect(easeAt(0.25, 'smooth')).toBe(0.15625); expect(easeAt(0.5, 'in')).toBe(0.25); expect(easeAt(0.5, 'out')).toBe(0.75);
    expect(easeAt(0.5, 'smoother')).toBe(0.5); expect(easeAt(0.1, 'smoother')).toBeLessThan(easeAt(0.1, 'smooth'));
    expect(easeAt(0.5, 'rushInto')).toBeLessThan(0.5); expect(easeAt(0.5, 'rushFrom')).toBeGreaterThan(0.5);
    const peak = Math.max(...Array.from({ length: 101 }, (_, i) => easeAt(i / 100, 'overshoot')));
    expect(peak).toBeGreaterThan(1.09); expect(peak).toBeLessThan(1.11);
  });
  it('overshoots motion and scale but never colors, opacity, morphs or the settled state', async () => {
    const scene = await compile(`const a=s.circle('a',{fill:Color.BLUE});
      s.play([a.moveTo([2,0]),a.scaleTo(0),a.animate({opacity:0.5,fill:Color.RED})],{duration:1,ease:'overshoot'});`);
    const middle = at(evaluateScene(scene, 0.7), 'a');
    expect(middle.position[0]).toBeGreaterThan(2); expect(middle.scale).toBe(0);
    expect(middle.opacity).toBeGreaterThanOrEqual(0.5); expect(middle.opacity).toBeLessThanOrEqual(1);
    expect(at(evaluateScene(scene, 1), 'a')).toMatchObject({ position: [2, 0, 0], scale: 0, opacity: 0.5, fill: 'RED' });
    await expect(compile(`const a=s.circle('a');s.play(a.moveTo([1,0]),{duration:1,ease:'bounce'});`)).rejects.toThrow('Invalid easing');
  });
});

describe('perceptual color transitions', () => {
  it('blends distinct tokens in OKLab with exact token endpoints', async () => {
    const scene = await compile(`const a=s.circle('a',{fill:Color.BLUE});s.play(a.animate({fill:Color.YELLOW}),{duration:2,ease:'linear'});`);
    const samples = [0, 0.5, 1, 1.5, 2].map(t => at(evaluateScene(scene, t), 'a').fill);
    expect(samples[0]).toBe('BLUE'); expect(samples[4]).toBe('YELLOW');
    expect(samples[2]).toEqual({ color: 'BLUE', mix: 'YELLOW', amount: 0.5 });
    // Resolved colors move monotonically from blue to yellow instead of snapping between slots.
    const reds = samples.map(c => parseColor(paletteResolver().resolve(c))[0]);
    for (let i = 1; i < reds.length; i++) expect(reds[i]).toBeGreaterThan(reds[i - 1]);
    expect(() => paletteResolver().validate(samples[2])).toThrow();
  });
  it('settles an unfinished blend carried into the next scene', async () => {
    const first = await compile(`const a=s.circle('a',{fill:Color.BLUE});s.keep(a);s.play(a.animate({fill:Color.RED}),{duration:2,ease:'linear'});`);
    const handoff = evaluateScene(first, 1.5);
    expect(at(handoff, 'a').fill).toMatchObject({ mix: 'RED' });
    const second = await compile(`const a=s.previous.get('a');s.wait(1);`, handoff);
    expect(at(evaluateScene(second, 0), 'a').fill).toBe('RED');
  });
});

describe('shortest-path rotation', () => {
  it('turns by the equivalent angle nearest the current one only when requested', async () => {
    const source = (extra: string) => `const a=s.rectangle('a',{rotation:0.2});s.play(a.rotateTo(2*Math.PI-0.2${extra}),{duration:1,ease:'linear'});`;
    const plain = await compile(source('')), shortest = await compile(source(',{shortest:true}'));
    expect(at(evaluateScene(plain, 0.5), 'a').rotation[2]).toBeCloseTo(Math.PI);
    expect(at(evaluateScene(shortest, 0.5), 'a').rotation[2]).toBeCloseTo(0);
    expect(at(evaluateScene(shortest, 1), 'a').rotation[2]).toBeCloseTo(-0.2);
    expect(shortest.tracks[0].action).not.toHaveProperty('shortest');
  });
});
