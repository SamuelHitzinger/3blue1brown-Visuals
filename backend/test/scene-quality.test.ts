import { expect, test } from 'bun:test';
import { compileSource } from 'animlib/core';
import { validateSceneQuality } from '../src/agents/scene-quality.js';

test('source-dependent rendering errors reach author repair before GPU review', async () => {
  const compiled = await compileSource(`export default scene({}, s => {
    const x=s.latex('formula',{tex:'x'});
    s.play(x.morphTo({kind:'latex',tex:'y'},{map:{missing:'alsoMissing'}}),{duration:1});
  });`);
  expect(() => validateSceneQuality(compiled)).toThrow(/Unknown source LaTeX part/);
});

test('new orbitable views require geometry-only interaction', async () => {
  const make = (targeted: boolean) => compileSource(`export default scene({}, s => {
    s.view('model',{rect:[0,0,1,1],orbit:true${targeted ? ',orbitHitTest:"geometry"' : ''}},v=>v.sphere('ball'));
    s.wait(1);
  });`);
  const bad = await make(false), good = await make(true);
  expect(() => validateSceneQuality(bad)).toThrow(/orbitHitTest/);
  expect(() => validateSceneQuality(good)).not.toThrow();
  const wholeCanvas = await compileSource(`export default scene({mode:'3d'},s=>{s.sphere('ball');s.text('label',{text:'DNA'});s.wait(1);});`);
  expect(() => validateSceneQuality(wholeCanvas)).toThrow(/whole-scene orbit/);
});

test('settled glyph collisions return bounded, actionable library diagnostics', async () => {
  const compiled = await compileSource(`export default scene({}, s => {
    s.text('template-label', {text:'HH',fontSize:1});
    s.text('rna-label', {text:'HH',fontSize:1}); s.wait(2);
  });`);
  expect(() => validateSceneQuality(compiled)).toThrow(/template-label/);
  expect(() => validateSceneQuality(compiled)).toThrow(/rna-label/);
  expect(() => validateSceneQuality(compiled)).toThrow(/seconds/);
});

test('separated text and intentionally overlapping geometry pass', async () => {
  const compiled = await compileSource(`export default scene({}, s => {
    s.circle('model'); s.circle('other');
    s.text('a', {text:'HH',position:[-2,0],fontSize:0.4});
    s.text('b', {text:'HH',position:[2,0],fontSize:0.4}); s.wait(2);
  });`);
  expect(() => validateSceneQuality(compiled)).not.toThrow();
});

test('moving glyph collisions are rejected before otherwise separated endpoints', async () => {
  const source = (end: number) => `export default scene({}, s => {
    s.text('a', {text:'H',fontSize:0.5});
    const b=s.text('b', {text:'H',fontSize:0.5,position:[-2,0]});
    s.play(b.moveTo([${end},0]),{duration:2}); s.wait(1);
  });`;
  const good = await compileSource(source(2));
  expect(() => validateSceneQuality(good)).toThrow(/Text overlap/);
  const bad = await compileSource(source(0));
  expect(() => validateSceneQuality(bad)).toThrow(/Text overlap/);
});


test('brief label crossings are checked at track interiors, not only the sample grid', async () => {
  const compiled = await compileSource(`export default scene({},s=>{
    s.text('anchor',{text:'HH',fontSize:.5});
    const label=s.text('moving',{text:'HH',fontSize:.5,position:[-2,0]});
    s.wait(.1); s.play(label.moveTo([2,0]),{duration:.1}); s.wait(1);
  });`);
  expect(() => validateSceneQuality(compiled)).toThrow(/moving/);
});

test('visible whole-expression crossfades fail but hidden replacements pass', async () => {
  const source=(hidden: boolean)=>`export default scene({},s=>{
    const label=s.latex('rate',{tex:'x+y',opacity:${hidden ? 0 : 1}});
    s.play(label.morphTo({kind:'latex',tex:'z+w'},{map:{}}),{duration:.1});
    ${hidden ? 's.play(label.fadeIn(),{duration:.2});' : ''} s.wait(1);
  });`;
  const visible=await compileSource(source(false)), hidden=await compileSource(source(true));
  expect(() => validateSceneQuality(visible)).toThrow(/whole-expression/);
  expect(() => validateSceneQuality(hidden)).not.toThrow();
});


test('compact viewport glyph collisions are checked', async () => {
  const compiled=await compileSource(`export default scene({},s=>{
    s.text('world',{text:'HH',fontSize:.5,position:[0,0]});
    s.text('screen',{text:'HH',fontSize:45,space:'screen',position:[-240,0],viewportOffset:[.25,0]});s.wait(1);
  });`);
  expect(() => validateSceneQuality(compiled)).toThrow(/960x720/);
});


test('labels may relocate while hidden', async () => {
  const compiled = await compileSource(`export default scene({},s=>{
    s.text('anchor',{text:'HH',fontSize:.5});
    const label=s.text('moving',{text:'HH',fontSize:.5,position:[-2,0],opacity:0});
    s.play(label.moveTo([2,0]),{duration:.1});
    s.play(label.fadeIn(),{duration:.2});s.wait(1);
  });`);
  expect(() => validateSceneQuality(compiled)).not.toThrow();
});


test('hidden parent replacements and meaningful named-term transforms remain valid', async () => {
  const hidden=await compileSource(`export default scene({},s=>{
    const label=s.latex('label',{tex:'x'});
    s.group('container',[label],{opacity:0});
    s.play(label.morphTo({kind:'latex',tex:'y'},{map:{}}),{duration:1});
  });`);
  const mapped=await compileSource(String.raw`export default scene({},s=>{
    const label=s.latex('term',{tex:'\\animpart{x}{x}+1'});
    s.play(label.morphTo({kind:'latex',tex:'1+\\animpart{x}{x}'},{map:{x:'x'}}),{duration:1});
  });`);
  expect(() => validateSceneQuality(hidden)).not.toThrow();
  expect(() => validateSceneQuality(mapped)).not.toThrow();
});

test('atoms may fade but not hold a partial (dithered) opacity; recede pushes them back instead', async () => {
  const make = (body: string) => compileSource(`export default scene({mode:'3d',orbit:false},s=>{const m=s.atoms('track',{source:{atoms:[[0,0,0],[4,0,0]]}});${body}});`);
  const held = await make(`s.play(m.animate({opacity:.32}),{duration:1});s.wait(3);`);
  expect(() => validateSceneQuality(held)).toThrow(/holds partial opacity 0\.32.*recede/s);
  const fade = await make(`s.play(m.animate({opacity:0}),{duration:2});s.wait(2);`);
  expect(() => validateSceneQuality(fade)).not.toThrow();
  const receded = await make(`s.play(m.animate({recede:.7}),{duration:1});s.wait(3);`);
  expect(() => validateSceneQuality(receded)).not.toThrow();
});

test('time-reactive atom opacity is judged by the live program, not frozen snapshots', async () => {
  const compiled = await compileSource(`export default scene({mode:'3d',orbit:false},s=>{const m=s.atoms('m',{source:{atoms:[[0,0,0]]}});s.bind(m,[s.time],t=>({opacity:Math.min(1,.5+.5*t)}));s.wait(3);});`);
  expect(() => validateSceneQuality(compiled)).not.toThrow();
});

test('hand-built instanced populations are steered to st.crowd', async () => {
  const many = Array.from({ length: 120 }, (_, i) => `${i},0,0,0,0,0,1,1`).join(',');
  const bad = await compileSource(`export default scene({mode:'3d',orbit:false},s=>{s.atoms('pop',{source:{atoms:[[0,0,0]]},instances:{transforms:[${many}]}});s.wait(1);});`);
  expect(() => validateSceneQuality(bad)).toThrow(/st\.crowd/);
  const ok = await compileSource(`export default scene({mode:'3d',orbit:false},s=>{s.atoms('pop',{source:{atoms:[[0,0,0]]},clearView:true,instances:{transforms:[${many}]}});s.wait(1);});`);
  expect(() => validateSceneQuality(ok)).not.toThrow();
});

test('the canonical molecular reference example passes application quality checks', async () => {
  const { readFileSync } = await import('node:fs');
  const { createAssetRegistry } = await import('animlib/core');
  const { prepareBundledAtoms } = await import('../src/molecular-atoms.js');
  const reference = readFileSync(new URL('../../shared/animlib/docs/reference.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const section = reference.slice(reference.indexOf('### 14.10'));
  const source = /```js scene\n([\s\S]*?)\n```/.exec(section)![1];
  const registry = await createAssetRegistry([{ id: 'example-protein', kind: 'atoms', version: 1, bytes: (await prepareBundledAtoms('1crn')).bytes }]);
  const compiled = await compileSource(source, { assetCatalog: registry.catalog });
  expect(() => validateSceneQuality(compiled)).not.toThrow();
});
