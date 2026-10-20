// End-to-end MCP -> peer runtime -> public Desmos API. No browser automation.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
import {createBridge} from '../src/bridge.mjs';import {createTools} from '../src/tools.mjs';
const work=path.resolve(process.env.DESMOS_TEST_DIR||'work/desmos-flow');await mkdir(work,{recursive:true});
const b=await createBridge({dataDir:path.join(work,'viewer')});b.setRpc(createTools(b));
const runtimePath=path.join(work,'viewer','runtime-test.json');await writeFile(runtimePath,JSON.stringify({baseUrl:b.baseUrl,token:b.masterToken}));
const client=spawn(process.execPath,[path.resolve('src/server.mjs')],{env:{...process.env,DESMOS_STUDIO_HOME:path.join(work,'mcp'),DESMOS_STUDIO_PORT:'0'},windowsHide:true,stdio:['pipe','pipe','pipe']});
let id=0;const pending=new Map(),report=[];let logs='';
client.stderr.on('data',s=>logs+=s);createInterface({input:client.stdout}).on('line',line=>{const m=JSON.parse(line);pending.get(m.id)?.(m);pending.delete(m.id);});
const rpc=(method,params)=>new Promise((resolve,reject)=>{const n=++id,t=setTimeout(()=>{pending.delete(n);reject(Error('MCP timeout'));},40000);pending.set(n,m=>{clearTimeout(t);m.error?reject(Error(m.error.message)):resolve(m.result);});client.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\n');});
let session,renderer;
async function call(name,args={}){const r=await rpc('tools/call',{name:'desmos_'+name,arguments:{...(session&&!['connect','sessions','help'].includes(name)?{sessionId:session.sessionId}:{}),...args}});if(r.isError)throw Error(r.content[0].text);return r.structuredContent;}
async function check(name,fn){const start=performance.now(),info=await fn(),ms=Math.round(performance.now()-start);report.push({name,pass:true,ms,info});console.log(JSON.stringify(report.at(-1)));}
try{
 await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'live-test',version:'1'}});
 const tools=(await rpc('tools/list',{})).tools;assert.ok(tools.some(t=>t.name==='desmos_scene'));
 session=await b.create({title:'Live flow tests',demo:!process.env.DESMOS_API_KEY,settings:{calculatorType:'3d',expressionsCollapsed:true}});
 const cold=performance.now();renderer=spawn(process.env.DESMOS_CHROMIUM||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe'),['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling',`--user-data-dir=${path.join(work,'profile')}`,'--window-size=1000,800',session.viewerUrl],{windowsHide:true,stdio:['ignore','ignore','pipe']});renderer.stderr.on('data',s=>logs+=s);
 while(!b.list()[0].connected){if(performance.now()-cold>45000)throw Error('Cold startup timeout');await new Promise(r=>setTimeout(r,100));}
 report.push({name:'Cold renderer startup',ms:Math.round(performance.now()-cold)});
 await check('MCP connects to existing viewer under another runtime',async()=>{const r=await call('connect',{runtimePath});assert.equal(r.connected,true);const list=await call('sessions');assert.ok(list.sessions.some(s=>s.sessionId===session.sessionId&&s.connected));return {connected:true};});
 await check('Fade cue acknowledgement is immediate; intermediate opacity and frames verified',async()=>{
  await call('flow',{operation:'start',scene:{parameters:{n:0},extent:4,objects:[]}});
  const start=performance.now();const r=await call('flow',{operation:'push',source:'lecture',sequence:1,cues:[{id:'appear',durationMs:2000,patch:{objects:[{id:'ball',type:'sphere',center:['n',0,0],radius:.7,color:'#168cba'}]}}]});
  const ackMs=Math.round(performance.now()-start);assert.ok(ackMs<500);assert.equal(r.accepted,true);assert.equal(r.flow.active.id,'appear');
  await new Promise(r=>setTimeout(r,180));
  const e=await call('inspect',{view:'expressions',ids:['object:ball']});const opacity=Number(e.expressions[0].surfaceOpacity);assert.ok(opacity>0&&opacity<1,JSON.stringify(e));
  const proof=await call('verify',{render:true,sampleMs:180,preview:{width:800,height:600}});assert.equal(proof.verification.passed,true,JSON.stringify(proof));await copyFile(proof.preview.path,path.join(work,'fade.png'));
  return {ackMs,intermediateOpacity:opacity,proof:proof.verification};
 });
 await check('Instruction interrupts tween from current visible value; stale packet rejected',async()=>{
  await call('flow',{operation:'push',source:'lecture',sequence:2,cues:[{id:'move',durationMs:1500,easing:'linear',patch:{parameters:{n:2},objects:[{id:'ball',surfaceOpacity:1}]}}]});
  await new Promise(r=>setTimeout(r,250));const before=(await call('evaluate',{latex:['n']})).values[0].value;assert.ok(before>0&&before<2);
  const start=performance.now();await call('flow',{operation:'push',source:'lecture',sequence:3,cues:[{id:'reverse',durationMs:500,easing:'linear',patch:{parameters:{n:-1}}}]});const ackMs=Math.round(performance.now()-start);
  const state=(await call('inspect',{view:'state'})).state;const from=state.desmosStudio.flow.active.from.parameters.n;assert.ok(Math.abs(from-before)<.3,JSON.stringify({from,before}));
  const stale=await call('flow',{operation:'push',source:'lecture',sequence:2,cues:[{id:'old',patch:{parameters:{n:20}}}]});assert.equal(stale.accepted,false);
  await new Promise(r=>setTimeout(r,550));const proof=await call('verify',{checks:[{latex:'n',expected:-1}]});assert.equal(proof.verification.passed,true);
  return {ackMs,before,interruptionFrom:from,staleReason:stale.reason,proof:proof.verification};
 });
 await check('Timed additions/removals run locally without chat polling',async()=>{
  const at=(await call('flow',{operation:'status'})).flow.elapsedMs;
  await call('flow',{operation:'push',mode:'append',source:'lecture',sequence:4,cues:[{id:'rod-in',atMs:at+150,durationMs:200,patch:{objects:[{id:'rod',type:'segment',from:[-1,0,0],to:[2,1,0],color:'#ed9b35',lineWidth:3}]}},{id:'ball-out',atMs:at+500,durationMs:250,patch:{removeIds:['ball']}}]});
  await new Promise(r=>setTimeout(r,850));const r=await call('inspect',{view:'expressions'});assert.ok(r.expressions.some(e=>e.id==='object:rod'));assert.ok(!r.expressions.some(e=>e.id==='object:ball'));assert.equal(r.flow.active,null);assert.equal(r.flow.queued,0);assert.equal(r.flow.lastError,null);
  return {expressions:r.expressionCount,frames:r.flow.frameCount};
 });
 await check('Renderer reconnect restores paused flow; explicit resume continues it',async()=>{
  await call('flow',{operation:'push',source:'lecture',sequence:5,cues:[{id:'long',durationMs:5000,patch:{parameters:{n:4}}}]});
  await new Promise(r=>setTimeout(r,150));await call('flow',{operation:'pause'});
  const before=(await call('evaluate',{latex:['n']})).values[0].value;
  const args=renderer.spawnargs.slice(1),exe=renderer.spawnfile;renderer.kill();await new Promise(r=>renderer.exitCode!==null?r():renderer.once('exit',r));
  while(b.list()[0].connected)await new Promise(r=>setTimeout(r,20));
  renderer=spawn(exe,args,{windowsHide:true,stdio:['ignore','ignore','pipe']});renderer.stderr.on('data',s=>logs+=s);
  const deadline=Date.now()+20000;while(!b.list()[0].connected){if(Date.now()>deadline)throw Error('Reconnect timed out');await new Promise(r=>setTimeout(r,100));}
  const status=await call('flow',{operation:'status'});assert.equal(status.flow.state,'paused');
  const after=(await call('evaluate',{latex:['n']})).values[0].value;assert.equal(after,before);
  await call('flow',{operation:'resume'});await new Promise(r=>setTimeout(r,200));const moved=(await call('evaluate',{latex:['n']})).values[0].value;assert.ok(moved>after);
  await call('flow',{operation:'cancel'});return {before,restored:after,resumed:moved};
 });
}finally{renderer?.kill();client.stdin.end();await b.close();await writeFile(path.join(work,'report.json'),JSON.stringify(report,null,2));await writeFile(path.join(work,'renderer.log'),logs.replace(/apiKey=[^\s"&]+/g,'apiKey=REDACTED'));}
