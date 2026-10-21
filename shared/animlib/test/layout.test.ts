import { describe, expect, it } from 'vitest';
import { compileSource } from '../src/compiler.js';
import { evaluateScene } from '../src/timeline.js';
import { getScreenBounds, getWorldBounds } from '../src/bounds.js';
import type { Frame } from '../src/types.js';
import { createAssetRegistry } from '../src/asset-registry.js';
import { model } from './asset-fixture.js';

const compile = (body: string) => compileSource(`export default scene({},s=>{${body}});`);
const box = (frame: Frame, id: string) => getWorldBounds(frame, id, { includeInvisible: true })!;

describe('layout helpers', () => {
  it.each([
    ['right', 0, 1], ['left', 0, -1], ['up', 1, 1], ['down', 1, -1],
  ] as const)('nextTo %s keeps the label box beside the target box with the buffer', async (side, axis, sign) => {
    const scene = await compile(`const dot=s.circle('dot',{radius:0.5,position:[1,2]});
      const label=s.text('label',{text:'radius r',fontSize:0.4,position:[9,9]});
      s.nextTo(label,dot,'${side}',{buffer:0.2});s.play(dot.moveTo([-2,0]),{duration:1});`);
    for (const time of [0, 0.5, 1]) {
      const frame = evaluateScene(scene, time), dot = box(frame, 'dot'), label = box(frame, 'label');
      const gap = sign > 0 ? label.min[axis] - dot.max[axis] : dot.min[axis] - label.max[axis];
      expect(gap).toBeCloseTo(0.2, 6);
      const other = 1 - axis;
      expect((label.min[other] + label.max[other]) / 2).toBeCloseTo((dot.min[other] + dot.max[other]) / 2, 6);
    }
  });

  it('places diagonal sides at both edges and follows fading labels', async () => {
    const scene = await compile(`const dot=s.rectangle('dot',{width:2,height:1});
      const label=s.latex('label',{tex:'x^2',opacity:0});s.attach(label,dot,{side:'upRight',buffer:0});
      s.play(label.fadeIn(),{duration:1});`);
    const frame = evaluateScene(scene, 0), dot = box(frame, 'dot'), label = box(frame, 'label');
    expect(label.min[0]).toBeCloseTo(dot.max[0], 6); expect(label.min[1]).toBeCloseTo(dot.max[1], 6);
  });

  it.each([
    ['upLeft', (b: { left: number; top: number }) => [b.left, b.top - 0.12 * 600]],
    ['downRight', (b: { right: number; bottom: number }) => [800 - b.right, 600 * 0.88 - b.bottom]],
  ] as const)('pins screen text to the %s safe-area anchor on any canvas', async (anchor, inset) => {
    const scene = await compile(`const title=s.text('title',{text:'Similar triangles',space:'screen',position:[50,50]});s.pin(title,'${anchor}',{margin:20});s.wait(1);`);
    const frame = evaluateScene(scene, 0.5);
    for (const [width, height] of [[800, 600], [1600, 600]]) {
      const b = getScreenBounds(frame, 'title', { width, height })!;
      const [x, y] = (inset as (b: object) => number[])({ ...b, right: b.right - (width - 800) });
      expect(x).toBeCloseTo(20, 4); expect(y).toBeCloseTo(20, 4);
    }
  });

  it('centers a pinned element and rejects invalid layout declarations', async () => {
    const scene = await compile(`const t=s.text('t',{text:'Hi',space:'screen'});s.pin(t,'center');s.wait(1);`);
    const b = getScreenBounds(evaluateScene(scene, 0), 't', { width: 800, height: 600 })!;
    expect((b.left + b.right) / 2).toBeCloseTo(400, 4); expect((b.top + b.bottom) / 2).toBeCloseTo(300, 4);
    await expect(compile(`const t=s.text('t',{text:'Hi'});s.pin(t,'up');`)).rejects.toThrow("space: 'screen'");
    await expect(compile(`const t=s.text('t',{text:'Hi',space:'screen'});s.pin(t,'top');`)).rejects.toThrow('pin anchor');
    await expect(compile(`const a=s.circle('a'),t=s.text('t',{text:'Hi'});s.nextTo(t,a,'north');`)).rejects.toThrow('side must be');
    await expect(compile(`const a=s.circle('a'),t=s.text('t',{text:'Hi'});s.attach(t,a,{side:'up',buffer:-1});`)).rejects.toThrow('nonnegative');
  });
});

describe('layout helper edge cases', () => {
  it('nextTo shares a pinned source viewport offset so the gap holds on screen', async () => {
    const scene = await compile(`const title=s.text('title',{text:'Heading',space:'screen',fontSize:28});s.pin(title,'upLeft');
      const sub=s.text('sub',{text:'Subtitle',space:'screen',fontSize:18});s.nextTo(sub,title,'down',{buffer:8});s.wait(1);`);
    const frame = evaluateScene(scene, 0), size = { width: 800, height: 600 };
    const title = getScreenBounds(frame, 'title', size)!, sub = getScreenBounds(frame, 'sub', size)!;
    expect(sub.top - title.bottom).toBeCloseTo(8, 0);
    expect(Math.abs((sub.left + sub.right) / 2 - (title.left + title.right) / 2)).toBeLessThan(1);
  });

  it('nextTo an asset-backed model lays out around its origin instead of failing the frame', async () => {
    const registry = await createAssetRegistry([model()]);
    const scene = await compileSource(`export default scene({},s=>{const m=s.model('m',{asset:'test',position:[1,0,0]});
      const label=s.text('label',{text:'model'});s.nextTo(label,m,'right',{buffer:0.2});s.wait(1);});`, { assetCatalog: registry.catalog });
    const frame = evaluateScene(scene, 0.5);
    expect(box(frame, 'label').min[0]).toBeCloseTo(1.2, 6);
  });
});

describe('layout dependencies', () => {
  it('pin subtracts inherited viewport offsets so pinned text stays in the safe area', async () => {
    const plain = await compile(`const t=s.text('title',{text:'Heading',space:'screen',fontSize:28});s.pin(t,'upLeft');s.wait(1);`);
    const nested = await compile(`const t=s.text('title',{text:'Heading',space:'screen',fontSize:28});
      s.group('g',[t],{space:'screen',viewportOffset:[0.2,0.1]});s.pin(t,'upLeft');s.wait(1);`);
    const size = { width: 800, height: 600 };
    const a = getScreenBounds(evaluateScene(plain, 0), 'title', size)!, b = getScreenBounds(evaluateScene(nested, 0), 'title', size)!;
    expect(b.left).toBeCloseTo(a.left, 3); expect(b.top).toBeCloseTo(a.top, 3);
  });

  it('nextTo a group measures it after its children resolve their own bindings', async () => {
    const order = (first: string, second: string) => compile(`const anchor=s.circle('anchor',{radius:0.5,position:[8,0]});
      const child=s.circle('child',{radius:0.5});const g=s.group('g',[child]);const label=s.text('label',{text:'L',fontSize:0.4});
      ${first}${second}s.wait(1);`);
    const groupFirst = await order(`s.nextTo(label,g,'right',{buffer:0});`, `s.nextTo(child,anchor,'right',{buffer:0});`);
    const childFirst = await order(`s.nextTo(child,anchor,'right',{buffer:0});`, `s.nextTo(label,g,'right',{buffer:0});`);
    const left = (scene: Awaited<ReturnType<typeof compile>>) => box(evaluateScene(scene, 0), 'label').min[0];
    expect(left(groupFirst)).toBeCloseTo(left(childFirst), 6);
    expect(left(childFirst)).toBeCloseTo(9.5, 6);
  });
});

describe('layout reconciliation', () => {
  it('a bound child keeps its own placement after its bound group moves, in either declaration order', async () => {
    const order = (first: string, second: string) => compile(`const a=s.circle('a',{radius:0.5,position:[2,0]});const b=s.circle('b',{radius:0.5,position:[8,0]});
      const fixed=s.circle('fixed',{radius:0.5});const child=s.circle('child',{radius:0.5});const g=s.group('g',[fixed,child]);
      ${first}${second}s.wait(1);`);
    const groupFirst = await order(`s.nextTo(g,a,'right',{buffer:0});`, `s.nextTo(child,b,'right',{buffer:0});`);
    const childFirst = await order(`s.nextTo(child,b,'right',{buffer:0});`, `s.nextTo(g,a,'right',{buffer:0});`);
    for (const scene of [groupFirst, childFirst]) expect(box(evaluateScene(scene, 0), 'child').min[0]).toBeCloseTo(8.5, 6);
  });
});
