// Public API operations and the deliberately isolated v1.11 state adapter.
import { compileScene, mergeScene, makeRecipe, numberLatex } from './scenes.mjs';
import { createFlow } from './flow.mjs';
import { createStyleController } from './style.mjs';
const clone = x => JSON.parse(JSON.stringify(x));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
// Public setExpression accepts numeric styles. Raw setState does not: passing
// pointSize:6 directly can crash Desmos's worker instead of reporting an error.
const latexStyleFields = ['pointSize', 'movablePointSize', 'pointOpacity', 'lineWidth', 'lineOpacity', 'fillOpacity', 'surfaceOpacity', 'labelSize', 'labelAngle', 'resolution'];
export function normalizeState(state) {
  const next = clone(state);
  delete next.desmosStudio;
  for (const item of next.expressions?.list || []) {
    for (const target of [item, ...(item.columns || [])]) {
      for (const key of latexStyleFields) {
        if (typeof target[key] === 'number') target[key] = String(target[key]);
      }
    }
  }
  return next;
}
function requireExperimental(p) {
  if (!p.experimental) throw Error('This operation requires experimental:true (undocumented Desmos state/API compatibility).');
}
function validateBounds(b) {
  if (!['left', 'right', 'bottom', 'top'].every(k => Number.isFinite(b[k])) || b.left >= b.right || b.bottom >= b.top) throw Error('Invalid math bounds.');
}
function merge(base, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return clone(patch);
  const out = base && typeof base === 'object' && !Array.isArray(base) ? clone(base) : {};
  for (const [k, v] of Object.entries(patch)) {
    if (['__proto__', 'constructor', 'prototype'].includes(k)) throw Error('Unsafe state key.');
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? merge(out[k], v) : clone(v);
  }
  return out;
}

export function createEngine(calculator, Desmos, { evaluationTimeoutMs = 750, onTheme } = {}) {
  const visualStyle=createStyleController(calculator,{onTheme});
  let revision = 0;
  let barrier = 1000000;
  const is3D = () => calculator.getState().graph?.threeDMode === true;
  const clocks = new Map();
  let activeScene = null;
  let flow = null, flowPausedClocks = [];
  const cancelFlow = () => { flow?.cancel(); flow?.dispose(); flow = null; flowPausedClocks = []; };
  let evaluation = { status: 'pending', reason: 'Not checked yet.' };
  function errors() {
    return Object.entries(calculator.expressionAnalysis || {}).filter(([, v]) => v.isError).map(([id, v]) => ({ id, error: v.errorMessage || v.error || 'Expression error' }));
  }
  function summary() {
    return { revision, expressionCount: calculator.getState().expressions?.list?.length ?? calculator.getExpressions().length, errors: errors(), evaluation, clocks: [...clocks.keys()], ...(flow ? {flow:flow.status()} : {}), ...(visualStyle.summary()?{style:visualStyle.summary()}:{}) };
  }
  function compat(p) {
    requireExperimental(p);
    const s = calculator.getState();
    if (!s.expressions || !Array.isArray(s.expressions.list)) throw Error('Unsupported Desmos state schema; graph unchanged.');
    if (p.items) {
      for (const item of p.items) {
        if (!item.id || !item.type) throw Error('Extended items need id and type.');
        const i = s.expressions.list.findIndex(e => e.id === item.id);
        if (i < 0) s.expressions.list.push(clone(item)); else s.expressions.list[i] = merge(s.expressions.list[i], item);
      }
    }
    if (p.ticker) s.expressions.ticker = merge(s.expressions.ticker || {}, p.ticker);
    const next = p.statePatch ? merge(s, p.statePatch) : s;
    calculator.setState(normalizeState(next), { allowUndo: true });
    const actual = calculator.getState();
    for (const item of p.items || []) {
      const found = actual.expressions?.list?.find(x => x.id === item.id);
      if (!found || found.type !== item.type) throw Error(`Desmos rejected extended item ${item.id}; compatibility may have changed.`);
    }
    // Desmos serializes sparse state: values equal to defaults disappear.
    const ticker = { handlerLatex: '', minStepLatex: '', open: false, playing: false, secret: false, ...actual.expressions?.ticker };
    if (p.ticker && Object.entries(p.ticker).some(([k, v]) => JSON.stringify(ticker[k]) !== JSON.stringify(v))) throw Error(`Desmos rejected ticker settings; returned ${JSON.stringify(actual.expressions?.ticker)}.`);
  }
  async function evaluate(latex, timeoutMs = 4000) {
    if (!Array.isArray(latex) || latex.length > 200) throw Error('latex must be an array of at most 200 expressions.');
    return Promise.all(latex.map(async text => {
      const helper = calculator.HelperExpression({ latex: text });
      const start = Date.now();
      try {
        while (Date.now() - start < timeoutMs) {
          if (typeof helper.numericValue === 'number') return { latex: text, value: Number.isFinite(helper.numericValue) ? helper.numericValue : String(helper.numericValue) };
          if (Array.isArray(helper.listValue)) return { latex: text, value: helper.listValue.map(x => Number.isFinite(x) ? x : String(x)) };
          await sleep(15);
        }
        return { latex: text, error: 'No numeric/list value before timeout (invalid, non-numeric, or unresolved).' };
      } finally { helper.destroy?.(); }
    }));
  }
  // asyncScreenshot is the documented evaluator barrier. It does not inspect the UI.
  async function settled() {
    await visualStyle.ready();
    if (is3D()) {
      // 3D exposes asyncScreenshot but throws when it is called. A fresh helper
      // evaluation is a worker barrier, followed by a render opportunity.
      const marker = ++barrier, helper = calculator.HelperExpression({ latex: String(marker) });
      const deadline = Date.now() + evaluationTimeoutMs;
      let recovered = false;
      try {
        while (helper.numericValue !== marker) {
          // This compatibility hook is used only after Desmos reports a killed
          // worker, never merely because a large graph is slow to evaluate.
          const worker = calculator._calc?.evaluator;
          if (!recovered && worker?.droppedMessage && typeof worker.restartWorker === 'function') {
            recovered = true;
            calculator.setState(normalizeState(calculator.getState()));
            worker.restartWorker();
          }
          if (Date.now() >= deadline) return evaluation = { status: 'pending', reason: '3D evaluator not ready; edit applied. Retry inspect/evaluate when ready.', recovered };
          await sleep(10);
        }
        await sleep(40);
      } finally { helper.destroy?.(); }
      return evaluation = { status: 'ready', recovered };
    }
    if (!calculator.asyncScreenshot) return evaluation = { status: 'unavailable' };
    const ready = await new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), evaluationTimeoutMs);
      calculator.asyncScreenshot({ width: 8, height: 8 }, () => { clearTimeout(timer); resolve(true); });
    });
    return evaluation = ready ? { status: 'ready' } : { status: 'pending', reason: 'Evaluator still working; edit applied. Verify again when ready.' };
  }
  function stopClock(id) {
    const c = clocks.get(id);
    if (c) clearInterval(c.timer);
    clocks.delete(id);
  }
  function clock(p) {
    if (!p.id) throw Error('Clock id required.');
    if (p.stop) { stopClock(p.id); return; }
    const previous = clocks.get(p.id);
    p = { ...previous?.config, ...p, from: p.from ?? previous?.value ?? 0 };
    if (typeof p.variable !== 'string' || !/^[A-Za-z](?:_\{[A-Za-z0-9]+\})?$/.test(p.variable)) throw Error('Clock variable must be a Desmos scalar, e.g. t or t_{clock}.');
    const period = Math.max(16, Number(p.intervalMs) || 33), speed = Number(p.speed ?? 1), from = Number(p.from ?? 0);
    if (![period, speed, from].every(Number.isFinite)) throw Error('Invalid clock settings.');
    stopClock(p.id);
    const start = performance.now();
    const record = { timer: null, config: { ...clone(p), intervalMs: period, speed, from }, value: from };
    const tick = () => {
      let value = from + (performance.now() - start) * speed / 1000;
      if (Number.isFinite(p.loop) && p.loop > 0) value = ((value % p.loop) + p.loop) % p.loop;
      calculator.setExpression({ id: p.id, latex: `${p.variable}=${numberLatex(value)}`, playing: false });
      record.value = value;
    };
    tick();
    if (!p.paused) record.timer = setInterval(tick, period);
    clocks.set(p.id, record);
  }
  function exportState() {
    const state = calculator.getState();
    if (clocks.size || activeScene || visualStyle.snapshot()) state.desmosStudio = { version: 1, clocks: [...clocks.values()].map(c => ({ ...c.config, from: c.value })), scene: activeScene, style:visualStyle.snapshot(), ...(flow && flow.status().state!=='cancelled' ? {flow:flow.snapshot(),flowPausedClocks} : {}) };
    return state;
  }
  function restoreState(state, options, keepFlow = false) {
    const next = normalizeState(state);
    if (!keepFlow) { flow?.dispose(); flow=null; flowPausedClocks=[]; }
    for (const id of clocks.keys()) stopClock(id);
    calculator.setState(next, options);
    if(keepFlow)visualStyle.reapply();else visualStyle.restore(state.desmosStudio?.style);
    activeScene = state.desmosStudio?.version === 1 ? state.desmosStudio.scene || null : null;
    for (const c of state.desmosStudio?.version === 1 ? state.desmosStudio.clocks || [] : []) {
      if (next.expressions?.list?.some(e => e.id === c.id)) clock(c);
    }
    if (!keepFlow && state.desmosStudio?.flow && activeScene) {
      flow=createFlow({initial:activeScene,onFrame:applyFlowFrame}); flow.restore(state.desmosStudio.flow);
      flowPausedClocks=state.desmosStudio.flowPausedClocks || [];
      for (const [id,c] of [...clocks]) if (!c.config.paused) { if(!flowPausedClocks.includes(id))flowPausedClocks.push(id); clock({id,paused:true}); }
    }
    evaluation = { status: 'pending', reason: 'State restored.' };
  }
  // Keep the public API available while guarding scripts' raw state boundary.
  const scriptCalculator = new Proxy(calculator, { get(target, key) {
    if (key === 'setState') return restoreState;
    const value = Reflect.get(target, key, target);
    if (['setExpression','setExpressions','removeExpression','removeExpressions','setBlank'].includes(key) && typeof value === 'function') return (...args) => { cancelFlow(); activeScene = null; return value.apply(target,args); };
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  function scene(p) {
    if (!is3D()) throw Error('Scenes require a 3D session.');
    if ([p.recipe, p.scene, p.patch].filter(x => x !== undefined).length !== 1) throw Error('Supply exactly one of recipe, scene or patch.');
    const spec = p.patch !== undefined ? mergeScene(activeScene, p.patch) : p.scene ?? makeRecipe(p.recipe);
    const compiled = compileScene(spec); // Validate before changing anything.
    const previous = p.patch !== undefined ? compileScene(activeScene) : null;
    const animation = spec.animation;
    if (animation && !Object.hasOwn(spec.parameters || {}, animation.variable)) throw Error('Animation variable must exist in scene parameters.');
    if (!previous) {
      const state = calculator.getState(); state.expressions.list = []; state.expressions.ticker = { playing: false };
      Object.assign(state.graph, { degreeMode: false, showAxis3D: false, showBox3D: false, showPlane3D: false, speed3D: 0 });
      restoreState(state, undefined, true);
    }
    const old = new Map((previous?.expressions || []).map(e => [e.id, e]));
    const changed = compiled.expressions.filter(e => JSON.stringify(old.get(e.id)) !== JSON.stringify(e));
    const ids = new Set(compiled.expressions.map(e => e.id));
    const removed = [...old.keys()].filter(id => !ids.has(id));
    if (removed.length) calculator.removeExpressions(removed.map(id => ({ id })));
    if (changed.length) {
      calculator.setExpressions(changed);
      // v1.11's public expression whitelist drops surfaceOpacity. The internal
      // API property dispatcher supports it with beta3d's per-surface blending.
      for (const expression of changed) if (expression.surfaceOpacity !== undefined && calculator.controller?.dispatch) {
        calculator.controller.dispatch({type:'set-expression-properties-from-api',id:expression.id,properties:{surfaceOpacity:String(expression.surfaceOpacity)}});
      }
    }
    if (JSON.stringify(previous?.bounds) !== JSON.stringify(compiled.bounds)) calculator.setMathBounds(compiled.bounds);
    if (previous?.spec.animation && previous.spec.animation.variable !== animation?.variable) stopClock('parameter:' + previous.spec.animation.variable);
    if (animation && (!previous || p.patch.animation !== undefined || Object.hasOwn(p.patch.parameters || {}, animation.variable))) {
      clock({ id: 'parameter:' + animation.variable, ...animation, ...(!previous || previous.spec.animation?.variable !== animation.variable || Object.hasOwn(p.patch.parameters || {}, animation.variable) ? { from: spec.parameters[animation.variable] } : {}) });
    }
    activeScene = compiled.spec;
    return { recipe: spec.recipe || null, objects: compiled.objectCount, changedExpressions: changed.length, removedExpressions: removed.length };
  }
  function applyFlowFrame(spec) {
    if (!activeScene) throw Error('Structured scene was replaced; restart flow.');
    const patch = { objects:spec.objects, removeIds:(activeScene.objects||[]).filter(o=>!spec.objects.some(n=>n.id===o.id)).map(o=>o.id),removeParameters:Object.keys(activeScene.parameters||{}).filter(k=>!Object.hasOwn(spec.parameters||{},k)) };
    const parameters = Object.fromEntries(Object.entries(spec.parameters||{}).filter(([k,v])=>activeScene.parameters?.[k]!==v));
    if (Object.keys(parameters).length) patch.parameters=parameters;
    for (const key of ['animation','rotation','bounds','extent','recipe']) if (JSON.stringify(activeScene[key])!==JSON.stringify(spec[key])) patch[key]=spec[key]??null;
    scene({patch}); activeScene=clone(spec); revision++;
  }
  function flowCommand(p) {
    const operation=p.operation||'push';
    if (operation==='start') {
      let initial=p.scene ?? (p.recipe?makeRecipe(p.recipe):activeScene);
      if(!initial)throw Error('Start flow with scene/recipe, or create a structured scene first.');
      const config=calculator.controller?.getGraphSettings?.().config;
      if(config && !config.beta3d)throw Error('Per-surface flow requires beta3d compatibility mode. Reload an upgraded Studio viewer with beta3d enabled.');
      compileScene(initial); cancelFlow();
      if(p.scene!==undefined||p.recipe!==undefined)scene({scene:initial});else initial=activeScene;
      flow=createFlow({initial,onFrame:applyFlowFrame}); activeScene=flow.current(); revision++;
    } else if (!flow) throw Error('No live flow. Start one first.');
    let result;
    if(operation==='push') {
      for(const cue of p.cues||[])for(const c of clocks.values())if(!c.config.paused && Object.hasOwn(cue.patch?.parameters||{},c.config.variable) && cue.patch?.animation?.paused!==true)throw Error('Pause scene animation before tweening its clock variable; use animation.speed to change rotation speed.');
      result=flow.push(p);
    }
    else if(operation==='pause') {
      if(flow.status().state==='running') {
        flow.pause();flowPausedClocks=[];
        for(const [id,c] of [...clocks])if(!c.config.paused){flowPausedClocks.push(id);clock({id,paused:true});}
      }
    } else if(operation==='resume') { for(const id of flowPausedClocks)if(clocks.has(id))clock({id,paused:false});flowPausedClocks=[];flow.resume(); }
    else if(operation==='cancel')flow.cancel();
    else if(!['start','status'].includes(operation))throw Error('Unknown flow operation.');
    if(operation==='start'||result?.accepted)evaluation={status:'pending',reason:'Flow accepted; verify current evaluated frame.'};
    return {...summary(),...(result?{accepted:result.accepted,reason:result.reason}:{}),flow:flow.status()};
  }
  function shape(p) {
    if (!is3D()) throw Error('Shapes require a 3D session. Create with settings:{calculatorType:"3d"}.');
    if (p.shape === 'sphere') { const s = makeRecipe('sphere'); s.animation.speed = p.speed ?? 0.7; s.animation.paused = p.rotate === false; return scene({ scene: s }); }
    if (!['cube', 'pyramid'].includes(p.shape)) throw Error('shape must be cube or pyramid.');
    const vertices = p.shape === 'pyramid' ? [[-1,-1,-0.8],[1,-1,-0.8],[1,1,-0.8],[-1,1,-0.8],[0,0,1.4]] :
      [-1,1].flatMap(x => [-1,1].flatMap(y => [-1,1].map(z => [x,y,z])));
    const edges = p.shape === 'pyramid' ? [[0,1],[1,2],[2,3],[3,0],[0,4],[1,4],[2,4],[3,4]] :
      vertices.flatMap((v,i) => vertices.flatMap((w,j) => j > i && v.filter((c,k) => c !== w[k]).length === 1 ? [[i,j]] : []));
    const list = [{ id: 'angle', latex: 'a=0' }];
    vertices.forEach(([x,y,z],i) => list.push({ id: `vertex-${i}`, latex: `P_{${i}}=(${x}\\cos(a)-(${y})\\sin(a),${x}\\sin(a)+(${y})\\cos(a),${z})`, color: '#17324d', pointSize: 6 }));
    edges.forEach(([i,j],k) => list.push({ id: `edge-${k}`, latex: `(1-t)P_{${i}}+tP_{${j}}`, parametricDomain: { min: '0', max: '1' }, color: ['#2563eb','#0891b2','#e58a24'][k % 3], lineWidth: 4 }));
    const state = calculator.getState();
    state.expressions.list = [];
    state.expressions.ticker = { playing: false };
    Object.assign(state.graph, { degreeMode: false, showAxis3D: false, showBox3D: false, showPlane3D: false, speed3D: 0 });
    restoreState(state, undefined, true);
    calculator.setExpressions(list);
    calculator.setMathBounds({ xmin: -2.2, xmax: 2.2, ymin: -2.2, ymax: 2.2, zmin: -2.2, zmax: 2.2 });
    if (p.rotate !== false) clock({ id: 'angle', variable: 'a', speed: p.speed ?? 0.7, loop: 2 * Math.PI, intervalMs: 33 });
    return { shape: p.shape, vertices: vertices.length, edges: edges.length, rotating: p.rotate !== false };
  }
  async function executeCore(kind, p = {}) {
    const start = performance.now();
    if (kind === 'flow') return flowCommand(p);
    if (kind === 'inspect') {
      if (evaluation.status === 'pending' && is3D()) await settled();
      const base = summary();
      if (p.view === 'state') return { ...base, state: exportState() };
      if (p.view === 'expressions') {
        const list = calculator.getState().expressions.list;
        return { ...base, expressions: p.ids ? list.filter(x => p.ids.includes(x.id)) : list };
      }
      return base;
    }
    if (kind === 'evaluate') { return { values: await evaluate(p.latex, p.timeoutMs) }; }
    if (kind === 'export') {
      if (p.format === 'state') return { state: exportState() };
      const options = { width: 1200, height: 800, showLabels: true, ...p.options, format: p.format || 'png' };
      if (!['png', 'svg'].includes(options.format) || ![options.width, options.height].every(v => Number.isInteger(v) && v > 0 && v <= 8192)) throw Error('Export requires png/svg and dimensions between 1 and 8192.');
      if (is3D()) {
        if (options.format !== 'png') throw Error('Desmos 3D supports PNG export, not SVG.');
        if ((await settled()).status !== 'ready') throw Error('3D evaluator not ready; PNG export withheld to avoid a blank or stale image.');
        return { format: 'png', data: visualStyle.screenshot3d(options) };
      }
      const data = await new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(Error('Screenshot timed out.')), 20000);
        calculator.asyncScreenshot({...options,...(options.format==='png'&&visualStyle.summary()?{transparentBackground:true}:{})}, x => { clearTimeout(t); resolve(x); });
      });
      return { format: options.format, data:options.format==='png'?await visualStyle.composite2d(data):data };
    }
    const before = exportState();
    evaluation = { status: 'pending', reason: 'Edit not yet evaluated.' };
    try {
      let result;
      if (kind === 'batch') {
        if (p.bounds) validateBounds(p.bounds);
        const ids = (p.expressions || []).concat(p.items || []).map(x => x.id);
        if (ids.some(x => typeof x !== 'string' || !x)) throw Error('Every expression/item needs a stable string id.');
        if (new Set(ids).size !== ids.length) throw Error('Duplicate ids in batch.');
        if (p.items || p.ticker || p.statePatch) requireExperimental(p);
        if (p.expressions || p.removeIds || p.items || p.statePatch) activeScene = null;
        if (p.removeIds) { calculator.removeExpressions(p.removeIds.map(id => ({ id }))); for (const id of p.removeIds) stopClock(id); }
        if (p.expressions) calculator.setExpressions(p.expressions);
        if (p.items || p.ticker || p.statePatch) compat(p);
        if (p.settings) calculator.updateSettings(p.settings);
        if (p.bounds) calculator.setMathBounds(p.bounds);
        if (p.order) {
          requireExperimental(p);
          const state = calculator.getState(), list = state.expressions.list;
          if (p.order.length !== list.length || new Set(p.order).size !== list.length || p.order.some(id => !list.some(x => x.id === id))) throw Error('order must contain every existing id exactly once.');
          state.expressions.list = p.order.map(id => list.find(x => x.id === id));
          calculator.setState(normalizeState(state), { allowUndo: true });
        }
      } else if (kind === 'import') {
        if (!p.state || typeof p.state !== 'object') throw Error('state object required.');
        restoreState(p.state, { allowUndo: true });
      } else if (kind === 'shape') {
        result = shape(p);
      } else if (kind === 'scene') {
        result = scene(p);
      } else if (kind === 'action') {
        requireExperimental(p);
        if (!calculator.controller?.dispatch) throw Error('Native action dispatch unavailable in this Desmos build.');
        if (!calculator.getState().expressions.list.some(x => x.id === p.id)) throw Error('Action expression id not found.');
        calculator.controller.dispatch({ type: 'action-single-step', id: p.id });
      } else if (kind === 'clock') {
        clock(p);
      } else if (kind === 'history') {
        if (!['undo', 'redo', 'setBlank'].includes(p.operation)) throw Error('Unknown history operation.');
        for (const id of clocks.keys()) stopClock(id);
        activeScene = null;
        calculator[p.operation]();
      } else if (kind === 'script') {
        if (typeof p.code !== 'string' || p.code.length > 1000000) throw Error('code must be JavaScript under 1 MB.');
        const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        const result = await new AsyncFunction('calculator', 'Desmos', 'bridge', `"use strict";\n${p.code}`)(scriptCalculator, Desmos, { evaluate, settled, execute, style:p=>execute('style',p), flow:p=>execute('flow',p), batch: p => execute('batch', p), shape: p => execute('shape', p), scene: p => execute('scene', p), clock, summary });
        revision++;
        if (p.waitForEvaluation !== false) await settled();
        return { ...summary(), result: result ?? null, elapsedMs: Math.round((performance.now() - start) * 100) / 100 };
      } else throw Error(`Unknown command: ${kind}`);
      revision++;
      if (p.waitForEvaluation !== false) await settled();
      return { ...summary(), ...(result ? { result } : {}), elapsedMs: Math.round((performance.now() - start) * 100) / 100 };
    } catch (error) {
      restoreState(before, { allowUndo: true });
      throw error;
    }
  }
  async function preview(options = {}) {
    const opts = { width: 800, height: 600, ...options, format: 'png' };
    if (![opts.width, opts.height].every(n => Number.isInteger(n) && n > 0 && n <= 2048)) throw Error('Preview dimensions must be 1–2048.');
    if (evaluation.status !== 'ready') return { status: 'pending', reason: 'Preview withheld until evaluator ready.' };
    if (is3D()) return { format: 'png', data: visualStyle.screenshot3d(opts) };
    const result=await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Preview timed out.')), 4000);
      calculator.asyncScreenshot({...opts,...(visualStyle.summary()?{transparentBackground:true}:{})}, data => { clearTimeout(timer); resolve({ format: 'png', data }); });
    });
    result.data=await visualStyle.composite2d(result.data);return result;
  }
  async function verify(p = {}) {
    if (evaluation.status !== 'ready') await settled();
    const checks = p.checks || [];
    if (!Array.isArray(checks) || checks.length > 200) throw Error('At most 200 verification checks.');
    const values = checks.length ? await evaluate(checks.map(c => c.latex), evaluationTimeoutMs) : [];
    const assertions = values.map((v,i) => ({ ...v, ...(checks[i].expected !== undefined ? { expected: checks[i].expected } : {}), passed: !v.error && (checks[i].expected === undefined ? typeof v.value === 'number' : typeof v.value === 'number' && Math.abs(v.value - checks[i].expected) <= (checks[i].tolerance ?? 1e-6)) }));
    const motion = p.motion ? [p.motion].flat() : [];
    if (motion.length > 20 || !motion.every(x => typeof x === 'string')) throw Error('Motion must contain at most 20 LaTeX strings.');
    let movement = [], render;
    if (motion.length || p.render) {
      const first = motion.length ? await evaluate(motion, evaluationTimeoutMs) : [];
      const image1 = p.render ? await preview({ width: 320, height: 240 }) : null;
      await sleep(Math.min(1000, Math.max(30, p.sampleMs ?? 120)));
      const second = motion.length ? await evaluate(motion, evaluationTimeoutMs) : [];
      movement = first.map((v,i) => ({ latex: v.latex, before: v.value, after: second[i].value, passed: typeof v.value === 'number' && typeof second[i].value === 'number' && Math.abs(v.value - second[i].value) > 1e-8 }));
      if (p.render) { const image2 = await preview({ width: 320, height: 240 }); render = { changed: !!image1?.data && !!image2.data && image1.data !== image2.data }; }
    }
    return { passed: evaluation.status === 'ready' && !errors().length && assertions.every(c => c.passed) && movement.every(c => c.passed) && (!p.render || render.changed), evaluation, errors: errors(), checks: assertions, motion: movement, ...(render ? { render } : {}) };
  }
  async function execute(kind, p = {}) {
    const start = performance.now();
    if(kind==='style') {
      // A valid replacement must also recover failed saved-style restoration.
      await visualStyle.ready().catch(()=>{});
      await visualStyle.apply(p);revision++;
      const result={...summary()};
      if(p.verify)result.verification=await verify(p.verify);
      if(p.preview){if(evaluation.status!=='ready')await settled();result.preview=await preview(p.preview);}
      result.timings={totalMs:Math.round(performance.now()-start)};
      return result;
    }
    if(kind!=='import')await visualStyle.ready();
    if (['batch','scene','shape','clock','action','history'].includes(kind)) cancelFlow();
    let result;
    if (kind === 'verify') { await settled(); const verification = await verify(p); result = { ...summary(), verification }; }
    else result = await executeCore(kind, p);
    if(p.style){await visualStyle.apply(p.style);result.style=visualStyle.summary();}
    const applied = performance.now();
    if (p.verify) result.verification = await verify(p.verify);
    const verified = performance.now();
    if (p.preview) {
      if (evaluation.status !== 'ready') await settled();
      result.preview = await preview(p.preview);
    }
    result.timings = { operationMs: Math.round(applied-start), verificationMs: Math.round(verified-applied), previewMs: Math.round(performance.now()-verified), totalMs: Math.round(performance.now()-start) };
    return result;
  }
  return { execute, summary, exportState, restoreState, dispose: () => { flow?.dispose(); for (const id of clocks.keys()) stopClock(id); } };
}
