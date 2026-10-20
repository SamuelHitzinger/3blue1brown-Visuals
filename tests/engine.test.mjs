import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../web/engine.mjs';

function fakeCalculator() {
  let state = { version: 11, graph: {}, expressions: { list: [] } };
  const calc = {
    getState: () => structuredClone(state),
    setState: x => { state = structuredClone(x); },
    getExpressions: () => structuredClone(state.expressions.list),
    setExpressions: xs => { for (const x of xs) {
      if (x.latex === 'THROW') throw Error('rejected');
      const i = state.expressions.list.findIndex(y => y.id === x.id);
      if (i < 0) state.expressions.list.push(x); else Object.assign(state.expressions.list[i], x);
    } },
    removeExpressions: xs => { state.expressions.list = state.expressions.list.filter(x => !xs.some(y => y.id === x.id)); },
    updateSettings: x => Object.assign(state.graph, x),
    setMathBounds: x => { state.graph.viewport = x; },
    expressionAnalysis: {},
    setBlank: () => { state = { version: 11, graph: {}, expressions: { list: [] } }; }
  };
  calc.setExpression = x => calc.setExpressions([x]);
  return calc;
}

test('a valid style recovers an invalid saved style without touching graph contents',async()=>{
 const calc=fakeCalculator(),engine=createEngine(calc,{});
 engine.restoreState({version:11,graph:{},expressions:{list:[{id:'curve',latex:'y=x'}]},desmosStudio:{version:1,style:{preset:'invalid'}}});
 await assert.rejects(engine.execute('inspect'),/preset/);
 const recovered=await engine.execute('style',{preset:'midnight'});
 assert.equal(recovered.style.preset,'midnight');assert.equal(recovered.expressionCount,1);
 assert.equal((await engine.execute('inspect')).style.lastError,null);
});
test('style persists through shape replacement and export/import',async()=>{
 const calc=fakeCalculator();calc.updateSettings({threeDMode:true});const engine=createEngine(calc,{});
 await engine.execute('style',{preset:'paper'});
 await engine.execute('shape',{shape:'cube',rotate:false,waitForEvaluation:false});
 const saved=engine.exportState();assert.equal(saved.desmosStudio.style.preset,'paper');
 await engine.execute('style',{preset:'midnight'});engine.restoreState(saved);
 assert.equal(engine.summary().style.preset,'paper');
 engine.dispose();
});

test('batch changes existing ids without duplicating and preserves unrelated expressions', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  await engine.execute('batch', { expressions: [{ id: 'a', latex: 'a=1' }, { id: 'curve', latex: 'y=ax' }] });
  const r = await engine.execute('batch', { expressions: [{ id: 'a', latex: 'a=3' }] });
  assert.equal(r.expressionCount, 2);
  assert.equal(calc.getExpressions()[0].latex, 'a=3');
});

test('invalid operation rolls whole batch back', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  await engine.execute('batch', { expressions: [{ id: 'a', latex: 'a=1' }] });
  const before = calc.getState();
  await assert.rejects(engine.execute('batch', { expressions: [{ id: 'a', latex: 'a=2' }, { id: 'bad', latex: 'THROW' }] }), /rejected/);
  assert.deepEqual(calc.getState(), before);
});

test('extended items require explicit experimental opt-in and round-trip', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  await assert.rejects(engine.execute('batch', { items: [{ id: 'folder', type: 'folder', title: 'Art' }] }), /experimental/);
  await engine.execute('batch', { experimental: true, items: [{ id: 'folder', type: 'folder', title: 'Art' }, { id: 'pic', type: 'image', image_url: 'data:image/png;base64,AA==' }] });
  assert.equal(calc.getState().expressions.list[1].type, 'image');
});

test('rejects duplicate ids and invalid bounds before changing state', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  await assert.rejects(engine.execute('batch', { expressions: [{ id: 'a' }, { id: 'a' }] }), /Duplicate/);
  await assert.rejects(engine.execute('batch', { bounds: { left: 2, right: 1, bottom: -1, top: 1 } }), /bounds/);
  assert.equal(calc.getExpressions().length, 0);
});

test('advanced script gets direct calculator API and returns compact result', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  const r = await engine.execute('script', { code: 'calculator.setExpressions(Array.from({length:1000},(_,i)=>({id:`e${i}`,latex:`y=${i}x`}))); return calculator.getExpressions().length;' });
  assert.equal(r.result, 1000);
});

test('3D settles without unsupported asyncScreenshot and exports PNG only', async () => {
  const calc = fakeCalculator();
  calc.updateSettings({ threeDMode: true });
  let destroyed = 0;
  calc.HelperExpression = ({ latex }) => ({ numericValue: Number(latex), destroy: () => destroyed++ });
  calc.asyncScreenshot = () => { throw Error('3D asyncScreenshot is unsupported'); };
  calc.screenshot = () => 'data:image/png;base64,AA==';
  const engine = createEngine(calc, {});
  const result = await engine.execute('batch', { expressions: [{ id: 'p', latex: '(1,2,3)' }] });
  assert.equal(result.expressionCount, 1);
  const exported = await engine.execute('export', { format: 'png' });
  assert.equal(exported.format, 'png'); assert.equal(exported.data, 'data:image/png;base64,AA==');
  assert.equal(destroyed, 2);
  await assert.rejects(engine.execute('export', { format: 'svg' }), /3D supports PNG/);
});

test('ticker stop accepts Desmos sparse serialization of default false', async () => {
  const calc = fakeCalculator(), read = calc.getState;
  calc.getState = () => { const s = read(); if (s.expressions.ticker?.playing === false) delete s.expressions.ticker.playing; return s; };
  const engine = createEngine(calc, {});
  await engine.execute('batch', { experimental: true, ticker: { handlerLatex: 'n\\to n+1', playing: true } });
  await engine.execute('batch', { experimental: true, ticker: { playing: false } });
  assert.equal(calc.getState().expressions.ticker.playing, undefined);
});

test('remove, import and clear stop clocks instead of resurrecting expressions', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  for (const operation of ['remove', 'import', 'clear']) {
    await engine.execute('clock', { id: 'timer', variable: 'q', intervalMs: 16 });
    if (operation === 'remove') await engine.execute('batch', { removeIds: ['timer'] });
    if (operation === 'import') await engine.execute('import', { state: { version: 11, graph: {}, expressions: { list: [] } } });
    if (operation === 'clear') await engine.execute('history', { operation: 'setBlank' });
    await new Promise(resolve => setTimeout(resolve, 40));
    try { assert.equal(calc.getExpressions().length, 0, operation); }
    finally { engine.dispose(); }
  }
});

test('raw imports, compatibility edits and scripts normalize numeric LaTeX style fields', async () => {
  const calc = fakeCalculator(), set = calc.setState;
  calc.setState = state => {
    for (const e of state.expressions.list) {
      for (const k of ['pointSize', 'lineWidth', 'surfaceOpacity']) {
        if (typeof e[k] === 'number') throw Error('worker crash: parse requires a string');
      }
    }
    set(state);
  };
  const engine = createEngine(calc, {});
  await engine.execute('import', { state: { graph: {}, expressions: { list: [{ id: 'p', type: 'expression', latex: '(0,0,1)', pointSize: 6 }] } } });
  await engine.execute('batch', { experimental: true, items: [{ id: 'p', type: 'expression', lineWidth: 4 }] });
  await engine.execute('script', { code: 'const s=calculator.getState();s.expressions.list[0].surfaceOpacity=0.4;calculator.setState(s);' });
  assert.equal(calc.getExpressions()[0].pointSize, '6');
  assert.equal(calc.getExpressions()[0].lineWidth, '4');
  assert.equal(calc.getExpressions()[0].surfaceOpacity, '0.4');
});

test('stalled 3D evaluation returns pending quickly without undoing the edit', async () => {
  const calc = fakeCalculator(); calc.updateSettings({ threeDMode: true });
  let destroyed = 0;
  calc.HelperExpression = () => ({ destroy: () => destroyed++ });
  const engine = createEngine(calc, {}, { evaluationTimeoutMs: 30 });
  const start = performance.now();
  const result = await engine.execute('batch', { expressions: [{ id: 'p', latex: '(0,0,1)' }] });
  assert.equal(result.evaluation.status, 'pending');
  assert.equal(calc.getExpressions()[0].id, 'p');
  assert.ok(performance.now() - start < 500);
  assert.equal(destroyed, 1);
  await assert.rejects(engine.execute('export', { format: 'png' }), /not ready/);
});

test('a dropped 3D worker is restarted once and readiness is verified', async () => {
  const calc = fakeCalculator(); calc.updateSettings({ threeDMode: true });
  let restarts = 0;
  calc._calc = { evaluator: { droppedMessage: true, restartWorker() { restarts++; this.droppedMessage = false; } } };
  calc.HelperExpression = ({ latex }) => ({ get numericValue() { return restarts ? Number(latex) : undefined; }, destroy() {} });
  const engine = createEngine(calc, {}, { evaluationTimeoutMs: 100 });
  const result = await engine.execute('batch', { expressions: [{ id: 'p', latex: '(0,0,1)' }] });
  assert.equal(result.evaluation.status, 'ready'); assert.equal(restarts, 1);
});

test('clock survives state export/import and resumes from its last phase', async () => {
  const calc = fakeCalculator(), engine = createEngine(calc, {});
  try {
    await engine.execute('clock', { id: 'angle', variable: 'a', from: 2, speed: 1, intervalMs: 16 });
    await new Promise(r => setTimeout(r, 40));
    const exported = (await engine.execute('export', { format: 'state' })).state;
    const phase = Number(calc.getExpressions()[0].latex.split('=')[1]);
    engine.dispose();
    await engine.execute('import', { state: exported });
    await new Promise(r => setTimeout(r, 40));
    assert.ok(Number(calc.getExpressions()[0].latex.split('=')[1]) > phase);
    assert.deepEqual(engine.summary().clocks, ['angle']);
  } finally { engine.dispose(); }
});

test('shape recipe replaces prior shape, starts one clock and preserves graph settings', async () => {
  const calc = fakeCalculator(); calc.updateSettings({ threeDMode: true, degreeMode: true });
  calc.HelperExpression = ({latex}) => ({numericValue:Number(latex),destroy(){}});
  const engine = createEngine(calc, {});
  try {
    const cube = await engine.execute('shape', { shape: 'cube' });
    assert.equal(cube.result.edges, 12);
    const pyramid = await engine.execute('shape', { shape: 'pyramid' });
    assert.equal(pyramid.result.edges, 8);
    assert.equal(pyramid.result.vertices, 5);
    assert.equal(pyramid.expressionCount, 14);
    assert.deepEqual(engine.summary().clocks, ['angle']);
    assert.equal(calc.getState().graph.degreeMode, false);
    assert.equal(calc.getState().graph.threeDMode, true);
  } finally { engine.dispose(); }
});

function fake3D() {
  const calc = fakeCalculator(); calc.updateSettings({threeDMode:true});
  calc.HelperExpression = ({latex}) => ({ get numericValue() { const e=calc.getExpressions().find(e=>e.latex?.startsWith(latex+'='));return e?Number(e.latex.slice(latex.length+1)):Number(latex); },destroy(){} });
  calc.screenshot=()=>JSON.stringify(calc.getExpressions());
  return calc;
}
test('scene patch touches only changed ids, preserves phase and rolls back invalid mechanism',async()=>{
 const calc=fake3D(), engine=createEngine(calc,{});
 try{
  await engine.execute('scene',{recipe:'slider-crank'});
  await engine.execute('clock',{id:'parameter:a',from:2});
  const r=await engine.execute('scene',{patch:{parameters:{c:1},objects:[{id:'rod',color:'#123456'}]}});
  assert.equal(r.result.changedExpressions,2);
  assert.ok(Number(calc.getExpressions().find(e=>e.id==='parameter:a').latex.split('=')[1])>=2);
  assert.equal(calc.getExpressions().find(e=>e.id==='object:rod').color,'#123456');
  await assert.rejects(engine.execute('scene',{patch:{parameters:{l:.5}}}),/longer/);
  assert.equal(engine.exportState().desmosStudio.scene.parameters.l,4);
  const state=engine.exportState();engine.restoreState(state);
  assert.equal((await engine.execute('scene',{patch:{objects:[{id:'rod',lineWidth:4}]}})).result.changedExpressions,1);
 }finally{engine.dispose();}
});
test('clock speed and pause/resume preserve phase without repeating variable',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});
 try{
  await engine.execute('clock',{id:'a',variable:'a',from:7,speed:2,intervalMs:16});
  await engine.execute('clock',{id:'a',paused:true});const phase=engine.exportState().desmosStudio.clocks[0].from;
  await new Promise(r=>setTimeout(r,50));assert.equal(engine.exportState().desmosStudio.clocks[0].from,phase);
  await engine.execute('clock',{id:'a',speed:4,paused:false});
  assert.ok(engine.exportState().desmosStudio.clocks[0].from>phase);
 }finally{engine.dispose();}
});
test('one-call proof checks evaluated motion, numbers, frames; failed assertion stays explicit',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});
 try{
  const r=await engine.execute('scene',{recipe:'sphere',verify:{motion:['a'],checks:[{latex:'4',expected:4}],render:true},preview:{width:320,height:240}});
  assert.equal(r.verification.passed,true);assert.ok(r.preview.data);
  const failed=await engine.execute('verify',{checks:[{latex:'4',expected:5}]});assert.equal(failed.verification.passed,false);
  const paused=await engine.execute('scene',{patch:{animation:{paused:true}},verify:{motion:['a'],render:true}});
  assert.equal(paused.verification.passed,false);
  assert.equal(paused.verification.render.changed,false);
 }finally{engine.dispose();}
});

test('stalled 2D evaluation leaves edit applied and returns pending promptly',async()=>{
 const calc=fakeCalculator();calc.asyncScreenshot=()=>{};const engine=createEngine(calc,{}, {evaluationTimeoutMs:20});
 const r=await engine.execute('batch',{expressions:[{id:'p',latex:'y=x'}]});
 assert.equal(r.evaluation.status,'pending');assert.equal(calc.getExpressions().length,1);
});
test('raw edits invalidate structured metadata instead of reusing stale specification',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});try{
 await engine.execute('scene',{recipe:'sphere'});
 await engine.execute('batch',{expressions:[{id:'object:marker',latex:'(1,2,3)'}]});
 await assert.rejects(engine.execute('scene',{patch:{objects:[{id:'marker',radius:1}]}}),/No structured scene/);
 assert.equal(calc.getExpressions().find(e=>e.id==='object:marker').latex,'(1,2,3)');
 }finally{engine.dispose();}
});

test('live flow accepts timed scene cues without waiting for animation completion',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});
 try{
  await assert.doesNotReject(engine.execute('flow',{operation:'start',scene:{objects:[],extent:3}}));
  const r=await engine.execute('flow',{operation:'push',cues:[{id:'appear',durationMs:1000,patch:{objects:[{id:'ball',type:'sphere',center:[0,0,0],radius:1}]}}]});
  assert.equal(r.flow.state,'running');assert.equal(r.flow.active.id,'appear');
 }finally{engine.dispose();}
});

test('flow pause is idempotent and restored flow waits for explicit resume',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});try{
 await engine.execute('flow',{operation:'start',recipe:'sphere'});
 await engine.execute('flow',{operation:'push',cues:[{id:'change',durationMs:1000,patch:{objects:[{id:'marker',radius:.2}]}}]});
 await engine.execute('flow',{operation:'pause'});await engine.execute('flow',{operation:'pause'});
 assert.equal(engine.exportState().desmosStudio.clocks[0].paused,true);
 await engine.execute('flow',{operation:'resume'});assert.equal(engine.exportState().desmosStudio.clocks[0].paused,false);
 const saved=engine.exportState();await engine.execute('import',{state:saved});
 assert.equal(engine.summary().flow.state,'paused');assert.equal(engine.exportState().desmosStudio.clocks[0].paused,true);
 await engine.execute('flow',{operation:'resume'});assert.equal(engine.exportState().desmosStudio.clocks[0].paused,false);
 await engine.execute('scene',{recipe:'methane'});assert.equal(engine.summary().flow,undefined);
 }finally{engine.dispose();}
});
test('flow scene replacement removes old parameter expressions and recipe constraints',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});try{
 await engine.execute('flow',{operation:'start',recipe:'slider-crank'});
 const r=await engine.execute('flow',{operation:'push',cues:[{id:'replacement',recipe:'benzene',durationMs:0}]});
 assert.equal(r.flow.lastError,null);assert.equal(calc.getExpressions().some(e=>e.id==='parameter:c'),false);
 assert.equal(engine.exportState().desmosStudio.scene.recipe,'benzene');
 }finally{engine.dispose();}
});

test('starting flow on existing scene preserves animation phase',async()=>{
 const calc=fake3D(),engine=createEngine(calc,{});try{
 await engine.execute('scene',{recipe:'benzene'});await engine.execute('clock',{id:'parameter:a',from:3});
 await engine.execute('flow',{operation:'start'});
 assert.ok(engine.exportState().desmosStudio.clocks[0].from>=3);
 const r=await engine.execute('flow',{operation:'push',cues:[{patch:{objects:[{id:'atom-c0',radius:.4}]},durationMs:0}]});
 assert.equal(r.flow.lastError,null);
 }finally{engine.dispose();}
});
