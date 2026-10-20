// End-to-end MCP -> peer runtime -> public Desmos API. No browser automation.
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdir,writeFile,copyFile,readFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
import {createBridge} from '../src/bridge.mjs';import {createTools} from '../src/tools.mjs';
const work=path.resolve(process.env.DESMOS_TEST_DIR||'work/desmos-style');await mkdir(work,{recursive:true});
const b=await createBridge({dataDir:path.join(work,'viewer')});b.setRpc(createTools(b));
const runtimePath=path.join(work,'viewer','runtime-test.json');await writeFile(runtimePath,JSON.stringify({baseUrl:b.baseUrl,token:b.masterToken}));
const client=spawn(process.execPath,[path.resolve('src/server.mjs')],{env:{...process.env,DESMOS_STUDIO_HOME:path.join(work,'mcp'),DESMOS_STUDIO_PORT:'0'},windowsHide:true,stdio:['pipe','pipe','pipe']});
let id=0;const pending=new Map(),report=[];let logs='';
client.stderr.on('data',s=>logs+=s);createInterface({input:client.stdout}).on('line',line=>{const m=JSON.parse(line);pending.get(m.id)?.(m);pending.delete(m.id);});
const rpc=(method,params)=>new Promise((resolve,reject)=>{const n=++id,t=setTimeout(()=>{pending.delete(n);reject(Error('MCP timeout'));},40000);pending.set(n,m=>{clearTimeout(t);m.error?reject(Error(m.error.message)):resolve(m.result);});client.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\n');});
let session,renderer;
async function call(name,args={}){const r=await rpc('tools/call',{name:'desmos_'+name,arguments:{...(session&&!['connect','sessions','help'].includes(name)?{sessionId:session.sessionId}:{}),...args}});if(r.isError)throw Error(r.content[0].text);return r.structuredContent;}
async function check(name,fn){const start=performance.now(),info=await fn(),ms=Math.round(performance.now()-start);report.push({name,pass:true,ms,info});console.log(JSON.stringify(report.at(-1)));}
async function corner(file,expected){
 const png=await readFile(file),chunks=[];let offset=8;
 while(offset<png.length){const length=png.readUInt32BE(offset),name=png.toString('ascii',offset+4,offset+8);if(name==='IDAT')chunks.push(png.subarray(offset+8,offset+8+length));offset+=12+length;}
 const row=inflateSync(Buffer.concat(chunks)),rgb=[...row.subarray(1,4)];
 assert.ok(rgb.every((value,i)=>Math.abs(value-expected[i])<4),JSON.stringify({rgb,expected}));return rgb;
}
try{
 await rpc('initialize',{protocolVersion:'2024-11-05',capabilities:{},clientInfo:{name:'live-test',version:'1'}});
 const tools=(await rpc('tools/list',{})).tools;assert.ok(tools.some(t=>t.name==='desmos_scene'));
 session=await b.create({title:'Fast visual style tests',demo:!process.env.DESMOS_API_KEY,settings:{calculatorType:'3d',expressionsCollapsed:true}});
 const cold=performance.now();renderer=spawn(process.env.DESMOS_CHROMIUM||path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe'),['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling',`--user-data-dir=${path.join(work,'profile')}`,'--window-size=1000,800',session.viewerUrl],{windowsHide:true,stdio:['ignore','ignore','pipe']});renderer.stderr.on('data',s=>logs+=s);
 while(!b.list()[0].connected){if(performance.now()-cold>45000)throw Error('Cold startup timeout');await new Promise(r=>setTimeout(r,100));}
 report.push({name:'Cold renderer startup',ms:Math.round(performance.now()-cold)});
 await check('MCP connects to existing viewer under another runtime',async()=>{const r=await call('connect',{runtimePath});assert.equal(r.connected,true);const list=await call('sessions');assert.ok(list.sessions.some(s=>s.sessionId===session.sessionId&&s.connected));return {connected:true};});

 await call('scene',{recipe:'solar-system',style:{preset:'midnight'}});
 const initial=(await call('inspect',{view:'state'})).state;
 await check('Solid presets preserve scene and motion with native PNG background',async()=>{
  const records=[];
  for(const preset of ['midnight','paper','ink']){
   const objects=initial.desmosStudio.scene.objects.map(o=>({id:o.id,...(o.type==='curve'?{lineWidth:1}:{}),color:preset==='paper'?'#'+[1,3,5].map(i=>Math.round(parseInt(o.color.slice(i,i+2),16)*.5).toString(16).padStart(2,'0')).join(''):o.color}));
   await call('scene',{patch:{objects}});
   const start=performance.now();const result=await call('style',{preset});const ms=Math.round(performance.now()-start);
   const proof=await call('verify',{motion:['a'],render:true,preview:{width:960,height:600}});
   assert.equal(proof.verification.passed,true);assert.equal(result.expressionCount,initial.expressions.list.length);
   const rgb=await corner(proof.preview.path,[1,3,5].map(i=>parseInt(result.style.background.slice(i,i+2),16)));
   await copyFile(proof.preview.path,path.join(work,preset+'.png'));records.push({preset,ms,background:result.style.background,rgb});
  }
  return records;
 });
 await check('Cached star backdrop renders and survives scene edits',async()=>{
  const start=performance.now();await call('style',{preset:'space'});const firstMs=Math.round(performance.now()-start);
  const again=performance.now();await call('style',{preset:'space'});const cachedMs=Math.round(performance.now()-again);
  await call('scene',{patch:{animation:{speed:.4}}});
  const proof=await call('verify',{motion:['a'],render:true,preview:{width:960,height:600}});assert.equal(proof.verification.passed,true);assert.equal(proof.style.texture,'stars');
  await corner(proof.preview.path,[7,11,22]);await copyFile(proof.preview.path,path.join(work,'space.png'));return {firstMs,cachedMs};
 });
 await check('Local raster backdrop, invalid image atomicity, checkpoint restoration',async()=>{
  const fixture=await call('script',{waitForEvaluation:false,code:"const c=document.createElement('canvas');c.width=640;c.height=400;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,640,400);g.addColorStop(0,'#123443');g.addColorStop(1,'#241b40');x.fillStyle=g;x.fillRect(0,0,640,400);return c.toDataURL('image/png');"});
  const imagePath=path.join(work,'backdrop.png');await writeFile(imagePath,Buffer.from(fixture.result.split(',')[1],'base64'));
  const start=performance.now();await call('style',{preset:'midnight',imageFilePath:imagePath});const uploadMs=Math.round(performance.now()-start);
  const saved=(await call('inspect',{view:'state'})).state;
  await assert.rejects(call('style',{imageDataUrl:'data:image/png;base64,AAAA'}),/decode/);
  assert.equal((await call('inspect')).style.image,true);
  await call('style',{preset:'paper'});await call('import',{state:saved});
  const proof=await call('verify',{motion:['a'],render:true,preview:{width:960,height:600}});assert.equal(proof.verification.passed,true);assert.equal(proof.style.image,true);
  await corner(proof.preview.path,[18,52,67]);await copyFile(proof.preview.path,path.join(work,'image.png'));return {uploadMs,restored:proof.style.image};
 });
 await check('Style change does not interrupt live flow',async()=>{
  await call('flow',{operation:'start'});await call('flow',{operation:'push',cues:[{durationMs:3000,patch:{objects:[{id:'earth',radius:.5}]}}]});
  const before=await call('flow',{operation:'status'});await call('style',{preset:'midnight'});const after=await call('flow',{operation:'status'});
  assert.equal(after.flow.active.id,before.flow.active.id);assert.equal(after.flow.state,'running');await call('flow',{operation:'cancel'});return {preserved:true};
 });
}finally{renderer?.kill();client.stdin.end();await b.close();await writeFile(path.join(work,'report.json'),JSON.stringify(report,null,2));await writeFile(path.join(work,'renderer.log'),logs.replace(/apiKey=[^\s"&]+/g,'apiKey=REDACTED'));}
