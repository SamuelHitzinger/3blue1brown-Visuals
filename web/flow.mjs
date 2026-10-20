import { compileScene, makeRecipe, mergeScene, moleculeObjects } from './scenes.mjs';

const copy = value => structuredClone(value);
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const opacityKeys = ['lineOpacity', 'pointOpacity', 'surfaceOpacity'];
const idPattern = /^[A-Za-z0-9_-]{1,80}$/;
const easing = { linear: t => t, smooth: t => t * t * (3 - 2 * t) };
function normalized(scene) {
  compileScene(scene);
  const s = copy(scene);
  s.objects = [...(s.objects || []), ...(s.molecule ? moleculeObjects(s.molecule) : [])];
  delete s.molecule;
  s.objects = s.objects.map(o => ({ ...o, ...Object.fromEntries(opacityKeys.map(k => [k, o[k] ?? 1])) }));
  return s;
}
function interpolate(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v,i) => interpolate(v,b[i],t));
  if (a && b && typeof a === 'object' && typeof b === 'object') return Object.fromEntries(Object.entries(b).map(([k,v]) => [k, interpolate(a[k],v,t)]));
  if (typeof a === 'string' && typeof b === 'string' && /^#[\da-f]{6}$/i.test(a) && /^#[\da-f]{6}$/i.test(b)) {
    return '#' + [1,3,5].map(i => Math.round(parseInt(a.slice(i,i+2),16) + (parseInt(b.slice(i,i+2),16)-parseInt(a.slice(i,i+2),16))*t).toString(16).padStart(2,'0')).join('');
  }
  return copy(b);
}
function alpha(object, value) {
  const next = copy(object);
  for (const key of opacityKeys) next[key] = typeof object[key] === 'number' ? object[key]*value : `(${object[key]})*${value}`;
  return next;
}
function incompatible(a, b) {
  if (a.type !== b.type) return true;
  const geometry = ['center','position','from','to','xyz','radius','latex','rotation','domain'];
  const conflict = (x,y) => {
    if (equal(x,y)) return false;
    if (typeof x === 'number' && typeof y === 'number') return false;
    if (Array.isArray(x) && Array.isArray(y) && x.length === y.length) return x.some((v,i) => conflict(v,y[i]));
    if (x && y && typeof x === 'object' && typeof y === 'object') return [...new Set([...Object.keys(x),...Object.keys(y)])].some(k => conflict(x[k],y[k]));
    return x !== undefined && y !== undefined;
  };
  return geometry.some(k => conflict(a[k],b[k]));
}
export function transitionFrame(from, to, progress, token = 0) {
  if (progress >= 1) return copy(to);
  const result = interpolate(from,to,progress), old = new Map(from.objects.map(o => [o.id,o])), items = [];
  for (const [index,object] of to.objects.entries()) {
    const previous = old.get(object.id); old.delete(object.id);
    if (!previous) items.push(alpha(object,progress));
    else if (incompatible(previous,object)) {
      items.push({ ...alpha(previous,1-progress), id: `flowghost-${token}-${index}` });
      items.push(alpha(object,progress));
    } else items.push(interpolate(previous,object,progress));
  }
  for (const object of old.values()) items.push(alpha(object,1-progress));
  result.objects = items;
  return result;
}

// Browser-side scheduler. Producer packets contain data, never executable code.
export function createFlow({ initial, onFrame, now = () => performance.now(), schedule = true, intervalMs = 33 } = {}) {
  let current = normalized(initial), active = null, queue = [], state = 'running';
  let origin = now(), frozen = 0, counter = 0, timer = null, frameCount = 0, lastError = null;
  const sources = new Map(), seen = new Set(), history = [];
  const elapsed = () => state === 'running' ? frozen + now() - origin : frozen;
  const record = event => { history.push(event); if (history.length > 30) history.shift(); };
  const stopTimer = () => { if (timer !== null) clearInterval(timer); timer = null; };
  const arm = () => { if (schedule && state === 'running' && (active || queue.length) && timer === null) timer = setInterval(step,intervalMs); };
  function targetBase(base, destination) {
    const targets = new Map((destination?.objects || []).map(o=>[o.id,o]));
    return {...base,objects:base.objects.filter(o=>!o.id.startsWith('flowghost-')).map(o=>{
      const target=targets.get(o.id);
      return target ? {...o,...Object.fromEntries(opacityKeys.map(k=>[k,target[k]]))} : o;
    })};
  }
  function materialize(base,cue,destination) {
    return normalized(cue.recipe ? makeRecipe(cue.recipe) : cue.scene ? cue.scene : mergeScene(targetBase(base,destination),cue.patch));
  }
  function sample(time) {
    if (!active) return;
    const t = active.durationMs === 0 ? 1 : Math.max(0, Math.min(1,(time-active.atMs)/active.durationMs));
    current = transitionFrame(active.from,active.to,easing[active.easing](t),active.token);
    if (t === 1) { record({id:active.id,event:'completed',atMs:time}); active = null; }
  }
  function step() {
    if (state !== 'running') return;
    const time = elapsed(), before = current;
    try {
      while (queue.length && queue[0].atMs <= time) {
        const cue = queue.shift();
        if (time-cue.atMs > cue.lateToleranceMs) { record({id:cue.id,event:'late-skipped',atMs:time}); continue; }
        sample(cue.atMs);
        if (active) record({id:active.id,event:'interrupted',atMs:cue.atMs});
        active = { ...cue, from:copy(current), to:materialize(current,cue,active?.to ?? cue.interruptedDestination), token:++counter };
        record({id:cue.id,event:'started',atMs:cue.atMs});
      }
      sample(time);
      if (!equal(before,current)) { onFrame(copy(current)); frameCount++; }
      if (!active && !queue.length) stopTimer();
    } catch (e) { current = before; lastError = e.message; frozen = time; state = 'error'; stopTimer(); record({event:'error',error:e.message,atMs:time}); }
  }
  function status() {
    return { state, elapsedMs:Math.round(elapsed()), queued:queue.length, active:active ? {id:active.id,atMs:active.atMs,durationMs:active.durationMs} : null, frameCount, lastError, recent:copy(history) };
  }
  function push(packet = {}) {
    if (state === 'cancelled' || state === 'error') throw Error('Start a new flow after cancellation/error.');
    const { source = 'default', sequence, mode = 'interrupt' } = packet;
    if (typeof source !== 'string' || !idPattern.test(source) || !['interrupt','append'].includes(mode)) throw Error('Invalid flow source or mode.');
    if (sequence !== undefined && (!Number.isSafeInteger(sequence) || sequence < 0)) throw Error('Sequence must be a nonnegative safe integer.');
    if (sequence !== undefined && sequence <= (sources.get(source) ?? -1)) return {accepted:false,reason:'stale-sequence',...status()};
    if(sequence!==undefined&&!sources.has(source)&&sources.size>=64)throw Error('Flow source limit: 64. Start a new flow for new producers.');
    if (!Array.isArray(packet.cues) || !packet.cues.length || packet.cues.length > 128) throw Error('Supply 1–128 cues.');
    const time = elapsed();
    let nextAt = mode === 'append' ? Math.max(time,active ? active.atMs+active.durationMs : 0,...queue.map(c=>c.atMs+c.durationMs)) : time;
    const ids = new Set(), additions = packet.cues.map(c => {
      const cue = copy(c); delete cue.interruptedDestination; cue.id ??= `cue-${++counter}`;
      if (!idPattern.test(cue.id) || cue.id.startsWith('flowghost-') || ids.has(cue.id) || seen.has(cue.id)) throw Error('Cue IDs must be unique; duplicate or reserved ID.');
      ids.add(cue.id);
      if ([cue.patch,cue.scene,cue.recipe].filter(x=>x!==undefined).length !== 1) throw Error('Cue needs exactly one patch, scene or recipe.');
      cue.atMs ??= nextAt; cue.durationMs ??= 350; cue.easing ??= 'smooth'; cue.lateToleranceMs ??= 1000;
      if (!Number.isFinite(cue.atMs) || cue.atMs < 0 || cue.atMs > 86400000 || !Number.isFinite(cue.durationMs) || cue.durationMs < 0 || cue.durationMs > 60000 || !Number.isFinite(cue.lateToleranceMs) || cue.lateToleranceMs < 0 || cue.lateToleranceMs > 60000 || !Object.hasOwn(easing,cue.easing)) throw Error('Invalid cue time, duration, lateness or easing.');
      nextAt = cue.atMs + cue.durationMs;
      return cue;
    });
    const nextQueue = [...(mode==='append'?queue:[]),...additions].sort((a,b)=>a.atMs-b.atMs);
    if (nextQueue.length > 128) throw Error('Flow queue limit: 128 cues.');
    // Validate all targets before accepting a packet or interrupting current work.
    let projected = mode==='append' && active ? active.to : targetBase(current,active?.to);
    for (const cue of nextQueue) projected = materialize(projected,cue);
    if (mode === 'interrupt') {
      step();
      if (active) record({id:active.id,event:'interrupted',atMs:time});
      if (active && nextQueue.length) nextQueue[0].interruptedDestination=copy(active.to);
      active = null;
    }
    queue = nextQueue;
    for (const cue of additions) seen.add(cue.id);
    if (seen.size > 4096) { const oldest = seen.values(); while (seen.size > 2048) seen.delete(oldest.next().value); }
    if (sequence !== undefined) sources.set(source,sequence);
    step(); arm(); return {accepted:true,...status()};
  }
  function pause() { if (state==='running') { step(); frozen=elapsed(); state='paused'; stopTimer(); } return status(); }
  function resume() { if (state==='paused') { origin=now(); state='running'; step(); arm(); } return status(); }
  function cancel() { if (state==='running') step(); frozen=elapsed(); state='cancelled'; active=null; queue=[]; stopTimer(); return status(); }
  function snapshot() { return {version:1,current:copy(current),elapsedMs:elapsed(),queue:copy(queue),active:active?copy(active):null,sources:[...sources],seen:[...seen],counter}; }
  function restore(saved) {
    if (saved?.version !== 1 || !Array.isArray(saved.queue) || saved.queue.length > 128) throw Error('Unsupported flow checkpoint.');
    const validTime = c => c && Number.isFinite(c.atMs) && c.atMs>=0 && Number.isFinite(c.durationMs) && c.durationMs>=0 && c.durationMs<=60000 && Object.hasOwn(easing,c.easing);
    if(!Number.isFinite(saved.elapsedMs)||saved.elapsedMs<0||saved.queue.some(c=>!validTime(c))||(saved.active&&!validTime(saved.active)))throw Error('Invalid flow checkpoint timeline.');
    if(saved.active){normalized(saved.active.from);normalized(saved.active.to);}
    stopTimer(); current=normalized(saved.current); frozen=saved.elapsedMs; origin=now(); queue=copy(saved.queue); active=copy(saved.active); counter=saved.counter||0;
    sources.clear(); for(const [k,v] of saved.sources||[])sources.set(k,v); seen.clear();for(const id of saved.seen||[])seen.add(id);
    state='paused'; lastError=null; return status();
  }
  return {push,step,pause,resume,cancel,status,snapshot,restore,dispose:stopTimer,current:()=>copy(current)};
}
