import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { createConnections } from './connections.mjs';

const obj = { type: 'object', additionalProperties: true };
const str = { type: 'string' };
const session = { sessionId: { type: 'string', description: 'Exact sessionId returned by create or sessions.' } };
const proof = { style:{...obj,description:'Optional visual style in same call: {preset:midnight|ink|paper|space|classic,background:#RRGGBB,presentation:true}. Solid styles add no expressions. Space/raster backdrops require experimental 3D renderer.'}, verify: { ...obj, description: 'Optional one-call checks: motion:[scalar names], sampleMs:120, checks:[{latex,expected,tolerance}], render:true compares two API frames.' }, preview: { ...obj, description: 'Optional PNG returned inline after readiness checks: {width:800,height:600}.' } };
function tool(name, description, properties, required = [], readOnly = false) {
  return { name: `desmos_${name}`, description, inputSchema: { type: 'object', properties, required, additionalProperties: false }, annotations: { readOnlyHint: readOnly, destructiveHint: false, idempotentHint: readOnly, openWorldHint: false } };
}
export const TOOLS = [
  tool('style','Instant visual styling; preserves geometry, animation phase and live flow. Presets: midnight, ink, paper, space, classic. Background/foreground accept #RRGGBB. presentation hides calculator controls. Optional imageFilePath (absolute PNG/JPEG/WebP) or imageDataUrl creates cached 3D backdrop; null clears image. texture:stars or null. New preset resets previous image. Palette returned for stable semantic color roles; existing objects are never silently recolored. Image/space textures use experimental native 3D adapter and appear in PNG exports. No per-frame styling loop.',{...session, preset:{enum:['midnight','ink','paper','space','classic']},background:str,foreground:str,presentation:{type:'boolean'},texture:{enum:['stars',null]},imageFilePath:str,imageDataUrl:{type:['string','null']},verify:proof.verify,preview:proof.preview},['sessionId']),
  tool('create', 'Create a persistent Desmos graph. Open returned viewerUrl in Codex browser panel, then batch/script. No computer use. A renderer tab must stay open.', { title: str, settings: obj, demo: { type: 'boolean', description: 'Explicit public Desmos demo key for development only. Default false; otherwise configure personal key.' } }),
  tool('sessions', 'List graph sessions, renderer connectivity and viewer URLs.', {}, [], true),
  tool('flow', 'Live 3D scene choreography. start adopts structured scene or accepts scene/recipe; push accepts cues:[{id,patch|scene|recipe,atMs?,durationMs:350,easing:smooth|linear,lateToleranceMs:1000}]. Times are milliseconds on flow playhead; omitted times run sequentially from now. Default mode:interrupt replaces pending work and transitions from visible state; append queues. source+sequence reject stale packets. Numeric edits tween, objects fade, changed formulas crossfade. Returns accepted/status immediately; animation runs in renderer. pause/resume/cancel/status control flow. Check status.lastError and verify after requested cue; acceptance is not rendered proof. Reconnect restores paused. Only structured data, no speech interpretation.', {...session,operation:{enum:['start','push','status','pause','resume','cancel']},scene:obj,recipe:str,cues:{type:'array',items:obj,maxItems:128},mode:{enum:['interrupt','append']},source:str,sequence:{type:'integer',minimum:0}}, ['sessionId','operation']),
  tool('connect', 'Register another running local Desmos Studio runtime for this and future chats. Pass absolute runtime-PID.json path returned by its server. Tokens stay local. sessions then finds its open viewers and edits route automatically.', { runtimePath: str }, ['runtimePath']),
  tool('help', 'Get concise plugin-only recipes and geometry schema without reading files. style gives fast visual presets; flow gives live lecture-cue protocol.', { topic: { enum: ['quickstart','scene','molecule','verification','flow','style'] } }, [], true),
  tool('shape', 'Fast one-call 3D cube, square pyramid or wireframe sphere. Replaces contents; rotation defaults on. Optional verification/preview in same call. Check evaluation.status.', { ...session, ...proof, shape: { enum: ['cube', 'pyramid','sphere'] }, rotate: { type: 'boolean' }, speed: { type: 'number', description: 'Radians per second; default 0.7.' } }, ['sessionId', 'shape']),
  tool('scene', 'Create or edit structured 3D geometry in one call. Choose recipe, supply scene, or patch existing scene. Recipes: sphere, solar-system, slider-crank, benzene, methane. Scene: parameters:{a:0}, objects:[{id,type:sphere|point|segment|curve|surface,...}], extent, animation. Patch:{parameters,objects:[id + changed fields],removeIds,animation:{speed,paused}} preserves other objects and animation phase. molecule:{atoms:[{id,element,position:[x,y,z]}],bonds:[{from,to,order}]} accepts supplied coordinates. help gives full schema. Optional verify + preview avoid extra round trips.', { ...session, ...proof, recipe: { enum:['sphere','solar-system','slider-crank','benzene','methane'] }, scene:obj, patch:obj }, ['sessionId']),
  tool('verify', 'Check evaluator/errors plus optional numeric assertions, actual evaluated motion and rendered-frame changes. Returns passed/pending/fail evidence, never treats empty errors as proof. Optional preview returns PNG inline. No graph edits.', { ...session, checks:{type:'array',items:obj}, motion:{type:'array',items:str}, sampleMs:{type:'integer',minimum:30,maximum:1000}, render:{type:'boolean'}, preview:obj }, ['sessionId'], true),
  tool('configure', 'Save a Desmos API key locally. Reload existing viewer tabs after configuring. Key can instead be entered directly in viewer.', { apiKey: str }, ['apiKey']),
  tool('batch', 'Edit a graph in one round trip. Public API: expressions, removeIds, settings, bounds. Compatibility: items (images/folders/raw expression fields), ticker, order, statePatch require experimental:true. Returns compact errors/count, not full graph. Optional verify/preview in same call.', { ...session, ...proof, expressions: { type: 'array', items: obj }, removeIds: { type: 'array', items: str }, settings: obj, bounds: obj, items: { type: 'array', items: obj }, ticker: obj, order: { type: 'array', items: str }, statePatch: obj, experimental: { type: 'boolean' }, waitForEvaluation: { type: 'boolean' } }, ['sessionId']),
  tool('inspect', 'Read compact summary/errors by default. Request expressions with ids for targeted reads; state only when needed.', { ...session, view: { enum: ['summary', 'expressions', 'state'] }, ids: { type: 'array', items: str } }, ['sessionId'], true),
  tool('evaluate', 'Evaluate scalar or numeric-list LaTeX through Desmos, after evaluator settles.', { ...session, latex: { type: 'array', items: str, maxItems: 200 }, timeoutMs: { type: 'integer', minimum: 100, maximum: 10000 } }, ['sessionId', 'latex'], true),
  tool('script', 'Run a JavaScript function BODY directly against Desmos. Variables: calculator, Desmos, bridge (scene/style/flow/batch/evaluate/settled/clock/summary/execute). Return small JSON. Generate complex scenes with loops then bridge.scene({scene}); use bridge.flow for timed choreography. Optional verify/preview in same call. No browser automation or UI selectors. Only execute code authored for request. Code must terminate.', { ...session, ...proof, code: str, waitForEvaluation: { type: 'boolean' } }, ['sessionId', 'code']),
  tool('image', 'Insert/update an image from an absolute local raster file or data URL using experimental Desmos state adapter. No image upload to an account. Additional properties: center,width,height,angle,opacity,foreground,folderId,clickableInfo.', { ...session, id: str, filePath: str, dataUrl: str, properties: obj }, ['sessionId', 'id']),
  tool('action', 'Run one native Desmos action by expression id. Experimental internal dispatch, checked at runtime.', { ...session, id: str }, ['sessionId', 'id']),
  tool('clock', 'Create/update persistent animation. Existing clock speed/paused edits preserve phase; from explicitly resets phase. paused:true pauses; paused:false resumes; stop:true removes clock. Supply variable on first start. Scene clock id is parameter:<variable>, e.g. parameter:a. Browser throttling applies.', { ...session, ...proof, id: str, variable: str, from: { type: 'number' }, speed: { type: 'number' }, loop: { type: 'number' }, intervalMs: { type: 'number' }, stop: { type: 'boolean' }, paused:{type:'boolean'} }, ['sessionId', 'id']),
  tool('history', 'Undo, redo or clear the graph using public API.', { ...session, operation: { enum: ['undo', 'redo', 'setBlank'] } }, ['sessionId', 'operation']),
  tool('export', 'Export PNG (2D/3D), SVG (2D only), or state JSON including Studio animation clocks. 3D PNG requires evaluator readiness to avoid blank/stale output. Returns absolute file path; PNG also returned inline. Never exports account URLs.', { ...session, format: { enum: ['png', 'svg', 'state'] }, options: obj }, ['sessionId']),
  tool('import', 'Restore an opaque saved Desmos state from JSON object or absolute local JSON file.', { ...session, state: obj, filePath: str }, ['sessionId'])
];

export function createTools(bridge) {
  const connections = createConnections(bridge);
  return async function invoke(name, args = {}) {
    // Authenticated server-to-server route; deliberately excludes file operations.
    if (name === 'desmos_runtime') {
      if (args.operation === 'status') return { protocol: 1, sessions: bridge.list() };
      if (args.operation === 'command') return bridge.command(args.sessionId, args.kind, args.params);
      throw Error('Unknown runtime operation.');
    }
    if (!TOOLS.some(t => t.name === name)) throw Error(`Unknown tool: ${name}`);
    const kind = name.replace('desmos_', '');
    if (kind === 'create') return bridge.create(args);
    if (kind === 'sessions') return { sessions: await connections.list() };
    if (kind === 'connect') return connections.connect(args.runtimePath);
    if(kind==='help'&&args.topic==='style')return {
      fast:'Use style:{preset:"midnight"} in shape/scene/script/batch for one-call visuals. desmos_style changes existing viewer without replacing geometry or cancelling flow.',
      presets:{midnight:'Navy mathematical canvas; blue/teal/orange/violet roles.',ink:'Near-black neutral canvas.',paper:'Warm light background with darker accents.',space:'Cached subtle star texture for spatial context; 3D only.',classic:'White background and editing controls.'},
      example:{preset:'midnight',background:'#080d18',presentation:true},
      image:'desmos_style({sessionId,preset:"midnight",imageFilePath:"C:/absolute/backdrop.png"}). PNG/JPEG/WebP up to 10 MiB and 16 megapixels, 3D only. Use imageDataUrl:null to clear. Preset switch also clears image.',
      guidance:'Keep identity and semantic colors stable. Return style.palette roles for new geometry; never recolor existing objects automatically. Images should clarify context, not compete with geometry. No image generation/network needed for presets.',
      limits:'Texture and custom background adapters depend on Desmos v1.11 compatibility. Images are fixed screen backdrops, stretched to view; no texture-mapping onto objects. API PNG includes backdrop; no CSS-only screenshot discrepancy.'
    };
    if(kind==='help'&&args.topic==='flow')return {
      workflow:'flow start once (adopt existing scene or supply scene/recipe), then push short structured cues as lecture instructions arrive. No polling chat loop required for scheduled cues. Stable IDs, one source sequence per packet. Default interrupt discards obsolete future work; append extends timeline.',
      start:{operation:'start',scene:{parameters:{n:0},extent:4,objects:[]}},
      reveal:{operation:'push',source:'lecture',sequence:1,cues:[{id:'explain-ball',durationMs:450,patch:{objects:[{id:'ball',type:'sphere',center:['n',0,0],radius:.6,color:'#298fbd'}]}}]},
      interrupt:{operation:'push',source:'lecture',sequence:2,cues:[{id:'move-ball',durationMs:350,patch:{parameters:{n:2}}}]},
      timing:'atMs is relative to flow start, excluding pauses; omitted times start now and subsequent cues follow previous duration. Default lateToleranceMs=1000 skips obsolete cues. Duration 0–60000 ms, queue up to 128 cues. New packet acceptance does not mean finished rendering.',
      controls:'status / pause / resume / cancel. Pause also pauses active Studio clocks; resume restores them. Cancel stops cues but leaves independent clocks. Reconnect restores flow paused; resume explicitly. A raw scene/batch edit cancels flow.',
      verification:'Use flow status to check active/queued/recent/lastError; verify checks actual evaluated values and optionally frame changes. For newly generated semantics, inspect preview and invariants. Avoid repeated screenshots for every routine cue.',
      limits:'Structured 3D scenes only. Native surface fades use experimental beta3d plus a feature-checked internal opacity adapter. No audio capture, transcript interpretation or real-time scheduling guarantee. Browser/background/GPU load applies. Pause scene animation before tweening its clock variable.'
    };
    if (kind === 'help') return {
      workflow:'sessions → scene/shape/batch/script with optional verify+preview. Reuse explicit session. One mutation normally suffices; do not export/evaluate repeatedly after passed verification.',
      scene:{parameters:{a:0},extent:4,objects:[{id:'atom',type:'sphere',center:[0,0,0],radius:0.3,color:'#df4c4c'},{id:'rod',type:'segment',from:[0,0,0],to:['2\\cos(a)','2\\sin(a)',0],lineWidth:2},{id:'helix',type:'curve',xyz:['\\cos(t)','\\sin(t)','t/5'],domain:{min:'0',max:'4\\pi'}},{id:'surface',type:'surface',latex:'x^4+y^4+z^4=1'}],animation:{variable:'a',speed:.7}},
      patch:{parameters:{c:1.2},objects:[{id:'crank',color:'#ff0000'}],animation:{speed:1.4,paused:false}},
      verification:{verify:{motion:['a'],checks:[{latex:'2+2',expected:4,tolerance:1e-8}],render:true},preview:{width:800,height:600}},
      molecule:{atoms:[{id:'c',element:'C',position:[0,0,0]},{id:'o',element:'O',position:[1.4,0,0]}],bonds:[{from:'c',to:'o',order:2}]},
      notes:['Molecule coordinates must be supplied; no chemical structure prediction or energy minimization.','Recipe scales are illustrative. Scene XYZ bounds default equal.','Surface objects take implicit LaTeX; custom spatial formulas remain available via script.','rotation:{angle:"a",tilt:0.4} rotates centers/segments/curves; surface transforms must be in their LaTeX.']
    };
    if (kind === 'configure') return bridge.configure(args.apiKey);
    const { sessionId, ...params } = args;
    if(kind==='style'&&params.imageFilePath){
      if(params.imageDataUrl!==undefined)throw Error('Provide imageFilePath or imageDataUrl, not both.');
      if(!path.isAbsolute(params.imageFilePath))throw Error('Backdrop path must be absolute.');
      const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp'}[path.extname(params.imageFilePath).toLowerCase()];
      if(!mime)throw Error('Backdrop must be PNG, JPEG or WebP.');
      const bytes=await readFile(params.imageFilePath);if(bytes.length>10*1024*1024)throw Error('Backdrop exceeds 10 MiB.');
      params.imageDataUrl=`data:${mime};base64,${bytes.toString('base64')}`;delete params.imageFilePath;
    }
    if (kind === 'image') {
      if (Boolean(params.filePath) === Boolean(params.dataUrl)) throw Error('Provide exactly one of filePath or dataUrl.');
      let data = params.dataUrl;
      if (params.filePath) {
        if (!path.isAbsolute(params.filePath)) throw Error('Image path must be absolute.');
        const ext = path.extname(params.filePath).toLowerCase();
        const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' }[ext];
        if (!mime) throw Error('Supported local images: PNG, JPEG, WebP, GIF.');
        const bytes = await readFile(params.filePath);
        if (bytes.length > 10 * 1024 * 1024) throw Error('Image exceeds 10 MiB.');
        data = `data:${mime};base64,${bytes.toString('base64')}`;
      }
      if (typeof data !== 'string' || !/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 14 * 1024 * 1024) throw Error('Invalid raster image data URL (limit 10 MiB).');
      return connections.command(sessionId, 'batch', { experimental: true, items: [{ center: '(0,0)', width: '5', height: '5', angle: '0', opacity: '1', ...params.properties, type: 'image', id: params.id, image_url: data }] });
    }
    if (kind === 'import' && params.filePath) {
      if (params.state) throw Error('Provide state or filePath, not both.');
      if (!path.isAbsolute(params.filePath)) throw Error('State file path must be absolute.');
      const bytes = await readFile(params.filePath);
      if (bytes.length > 20 * 1024 * 1024) throw Error('State file exceeds 20 MiB.');
      params.state = JSON.parse(bytes.toString()); delete params.filePath;
    }
    if (kind === 'action') params.experimental = true;
    const result = await connections.command(sessionId, kind, params);
    if (result.preview?.data) {
      const imageData=result.preview.data.replace(/^data:image\/png;base64,/, '');
      const file=path.join(bridge.dataDir,'exports',`${sessionId}-${randomUUID()}.png`);
      await writeFile(file,Buffer.from(imageData,'base64'),{flag:'wx'});
      result.preview={format:'png',path:file};result.imageData=imageData;
    }
    if (kind !== 'export') return result;
    const format = params.format || 'png';
    const outputPath = path.join(bridge.dataDir, 'exports', `${sessionId}-${Date.now()}-${randomUUID().slice(0, 8)}.${format === 'state' ? 'json' : format}`);
    const bytes = format === 'state' ? JSON.stringify(result.state, null, 2) : format === 'png' ? Buffer.from(result.data.replace(/^data:image\/png;base64,/, ''), 'base64') : result.data;
    await writeFile(outputPath, bytes, { flag: 'wx' });
    return { path: outputPath, format, ...(format === 'png' ? { imageData: result.data.replace(/^data:image\/png;base64,/, '') } : {}) };
  };
}

export function mcpResult(result) {
  const { imageData, ...summary } = result;
  return { content: [{ type: 'text', text: JSON.stringify(summary) }, ...(imageData ? [{ type: 'image', mimeType: 'image/png', data: imageData }] : [])], structuredContent: summary };
}
