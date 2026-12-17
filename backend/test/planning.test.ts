import { expect, test } from 'bun:test';
import { compileSource, evaluateScene } from 'animlib/core';
import { parsePlannedLesson } from '../src/agents/planning.js';
import type { PlannedLesson } from '../src/agents/planning.js';
import { validateScenePlan } from '../src/agents/scene-plan.js';

const request = { title: 'Counting', topic: 'Dots', documents: [{ name: 'notes.pdf', text: '[Page 1]\nTwo dots.' }] };
function lesson(): PlannedLesson {
  return { schemaVersion: 1, markdown: '# Counting\n\n## Beat 1 — Count\n\nContent needed: Two dots.\n\nNarration: Two dots.', plan: {
    audience: 'Newcomer', prerequisites: [], learningGoal: 'Count two objects', centralQuestion: 'How many?',
    keyInsight: 'Count each object once', runningExample: 'Two dots', misconceptions: [],
    entities: [{ id: 'dot', meaning: 'The original object', color: 'BLUE' }, { id: 'helper', meaning: 'Temporary hint', color: 'GREY' }],
    scenes: [{ id: 'beat-1', purpose: 'Count', whyNow: 'Establish the example', keyPoints: ['Two objects'],
      visualDescription: 'Two dots', endsWith: 'One core dot remains', carry: ['dot'], cleanup: ['helper'],
      sourceRefs: [{ document: 'notes.pdf', location: 'Page 1', supports: 'Two dots' }], interactions: [] }],
  } };
}

test('planning validates source names and ordered scene identity before accepting speech', () => {
  expect(parsePlannedLesson(JSON.stringify(lesson()), request)).toEqual(lesson());
  const wrongSource = lesson(); wrongSource.plan.scenes[0].sourceRefs[0].document = 'invented.pdf';
  expect(() => parsePlannedLesson(JSON.stringify(wrongSource), request)).toThrow('unavailable source invented.pdf');
  const wrongScene = lesson(); wrongScene.plan.scenes[0].id = 'beat-2';
  expect(() => parsePlannedLesson(JSON.stringify(wrongScene), request)).toThrow('expected beat-1');
  const absent = lesson(); absent.plan.scenes = [];
  expect(() => parsePlannedLesson(JSON.stringify(absent), request)).toThrow('exactly one scene plan');
  const noSpeech = lesson(); noSpeech.markdown = '# Counting\n\n## Beat 1\n\nContent needed: Two dots.';
  expect(() => parsePlannedLesson(JSON.stringify(noSpeech), request)).toThrow();
});

test('planning rejects contradictory ownership and unsupported palette/control declarations', () => {
  const overlap = lesson(); overlap.plan.scenes[0].cleanup.push('dot');
  expect(() => parsePlannedLesson(JSON.stringify(overlap), request)).toThrow('disjoint');
  const missing = lesson(); missing.plan.scenes[0].carry.push('unknown');
  expect(() => parsePlannedLesson(JSON.stringify(missing), request)).toThrow('unknown entity');
  const duplicate = lesson(); duplicate.plan.entities.push({ ...duplicate.plan.entities[0] });
  expect(() => parsePlannedLesson(JSON.stringify(duplicate), request)).toThrow('unique');
  const color = lesson(); color.plan.entities[0].color = '#123456';
  expect(() => parsePlannedLesson(JSON.stringify(color), request)).toThrow('palette token');
  const unsupported = lesson();
  Object.assign(unsupported.plan.scenes[0], { interactions: [{ id: 'dot', type: 'telepathy', label: 'Move', drives: 'Position', discover: 'Compare' }] });
  expect(() => parsePlannedLesson(JSON.stringify(unsupported), { ...request, videoMode: 'interactive' })).toThrow('interaction type');
});

test('planning round-trips explicit view choices and rejects malformed choices', () => {
  for (const mode of ['2d', '3d'] as const) {
    const planned = lesson();
    planned.plan.scenes[0].view = { mode, rationale: 'Show the relevant geometry clearly.' };
    expect(parsePlannedLesson(JSON.stringify(planned), request)).toEqual(planned);
  }
  const explicit = lesson();
  explicit.plan.scenes[0].view = { mode: '2d', rationale: 'A flat graph exposes the relationship.' };
  explicit.plan.scenes[0].visualDescription = '3D: legacy prose that predates the structured view.';
  expect(parsePlannedLesson(JSON.stringify(explicit), request).plan.scenes[0].view).toEqual(explicit.plan.scenes[0].view);
  for (const view of [{ mode: '4d', rationale: 'Depth' }, { mode: '3d', rationale: '' }, '3d', null]) {
    const planned = lesson();
    Object.assign(planned.plan.scenes[0], { view });
    expect(() => parsePlannedLesson(JSON.stringify(planned), request)).toThrow('view');
  }
});

test('3d plans inspect compiled cameras, including subviews, transitions, and inherited state', async () => {
  const plan = { ...lesson().plan.scenes[0], carry: [], cleanup: [], view: { mode: '3d' as const, rationale: 'Compare spatial orientations.' } };
  for (const source of [
    `export default scene({mode:'3d'},s=>{s.sphere('model');s.wait(1);});`,
    `export default scene({},s=>{s.view('model',{rect:[0,0,1,1]},v=>v.sphere('ball'));s.wait(1);});`,
    `export default scene({},s=>{s.sphere('model');s.play(s.camera.to3D(),{duration:1});s.play(s.camera.to2D(),{duration:1});});`,
    `export default scene({},s=>{s.sphere('model');s.play(s.camera.animate({yaw:0.4}),{duration:1});});`,
  ]) {
    const compiled = await compileSource(source);
    expect(() => validateScenePlan(compiled, evaluateScene(compiled, compiled.duration), plan)).not.toThrow();
  }
  const flat = await compileSource(`export default scene({},s=>{s.text('claim',{text:'mode: 3d, s.camera.to3D()'});s.sphere('model');s.wait(1);});`);
  expect(() => validateScenePlan(flat, evaluateScene(flat, 1), plan)).toThrow('planned 3d view');
  const inheritedFlat = await compileSource(`export default scene({mode:'3d'},s=>{s.sphere('model');s.wait(1);});`, { previous: evaluateScene(flat, 1) });
  expect(() => validateScenePlan(inheritedFlat, evaluateScene(inheritedFlat, 1), plan)).toThrow('planned 3d view');
  const spatial = await compileSource(`export default scene({mode:'3d'},s=>{s.wait(1);});`);
  const inheritedSpatial = await compileSource(`export default scene({},s=>{s.sphere('model');s.wait(1);});`, { previous: evaluateScene(spatial, 1) });
  expect(() => validateScenePlan(inheritedSpatial, evaluateScene(inheritedSpatial, 1), plan)).not.toThrow();
  // Legacy plans remain valid; 2d intentions do not prohibit transitional 3d views.
  expect(() => validateScenePlan(flat, evaluateScene(flat, 1), { ...plan, view: undefined })).not.toThrow();
  expect(() => validateScenePlan(spatial, evaluateScene(spatial, 1), { ...plan, view: { mode: '2d', rationale: 'Return to a flat diagram.' } })).not.toThrow();
});

test('insertions accept one scene and reject multi-scene plans without limiting ordinary lessons', () => {
  const planned = lesson();
  const followup = { ...request, sceneRequest: true };
  expect(parsePlannedLesson(JSON.stringify(planned), followup)).toEqual(planned);
  planned.markdown += '\n\n## Beat 2 — Continue\n\nContent needed: Two more dots.\n\nNarration: Count the next pair.';
  planned.plan.scenes.push({ ...planned.plan.scenes[0], id: 'beat-2' });
  expect(() => parsePlannedLesson(JSON.stringify(planned), followup)).toThrow('at most one scene');
  expect(parsePlannedLesson(JSON.stringify(planned), request)).toEqual(planned);
});

test('planning accepts direct manipulation, custom behaviors, and more than two interactions', () => {
  const draft = lesson();
  draft.plan.scenes[0].interactions = ['drag', 'custom', 'slider', 'toggle', 'select'].map((type, i) => ({
    id: `target-${i}`, type: type as 'drag' | 'custom' | 'slider' | 'toggle' | 'select',
    label: 'Explore', drives: 'The model and its dependent geometry', discover: 'Compare the result',
  }));
  expect(parsePlannedLesson(JSON.stringify(draft), { ...request, videoMode: 'interactive' })).toEqual(draft);
  expect(parsePlannedLesson(JSON.stringify(draft), request)).toEqual(draft);
  draft.plan.scenes[0].interactions[1].id = 'target-0';
  expect(() => parsePlannedLesson(JSON.stringify(draft), { ...request, videoMode: 'interactive' })).toThrow('interaction IDs must be unique');
});

test('planned direct behaviors require the right target and type without excluding additional interactions', async () => {
  for (const type of ['drag', 'custom'] as const) {
    const plan = { ...lesson().plan.scenes[0], carry: [], cleanup: [], interactions: [
      { id: 'handle', type, label: 'Move', drives: 'Position and attached label', discover: 'Explore geometry' },
      { id: 'visible', type: 'toggle' as const, label: 'Visible', drives: 'Visibility', discover: 'Compare' },
    ] };
    const compile = (target: string, behavior: string) => compileSource(`export default scene({},s=>{
      const handle=s.circle('handle'),other=s.circle('other',{position:[2,0]});
      const label=s.text('label',{text:'Object'});s.attach(label,handle,{offset:[0,1,0]});
      s.behavior(${target},${behavior});
      s.toggle('visible',{default:true});s.select('extra',{options:['a','b'],default:'a'});
      s.wait(1);
    });`);
    const spec = type === 'drag' ? "{type:'drag',axis:'x'}" : "{type:'custom',name:'host-registered-behavior'}";
    const valid = await compile('handle', spec);
    expect(() => validateScenePlan(valid, evaluateScene(valid, 1), plan)).not.toThrow();
    // A behavior on a different object or an automatic spring cannot stand in for the requested gesture.
    for (const invalid of [await compile('other', spec), await compile('handle', "{type:'spring'}")]) {
      expect(() => validateScenePlan(invalid, evaluateScene(invalid, 1), plan)).toThrow(`handle:${type}`);
    }
    plan.interactions = [];
    expect(() => validateScenePlan(valid, evaluateScene(valid, 1), plan)).not.toThrow();
  }
});

test('scene style references must cite attached references', () => {
  const planned = lesson();
  planned.plan.scenes[0].references = ['ref-a'];
  expect(parsePlannedLesson(JSON.stringify(planned), request, new Set(['ref-a', 'ref-b'])).plan.scenes[0].references).toEqual(['ref-a']);
  expect(() => parsePlannedLesson(JSON.stringify(planned), request, new Set(['ref-b']))).toThrow('not an attached style reference');
  expect(() => parsePlannedLesson(JSON.stringify(planned), request)).toThrow('not an attached style reference');
  planned.plan.scenes[0].references = ['ref-a', 'ref-a'];
  expect(() => parsePlannedLesson(JSON.stringify(planned), request, new Set(['ref-a']))).toThrow('distinct');
});
