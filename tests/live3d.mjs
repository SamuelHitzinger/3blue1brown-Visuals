// Real Desmos 3D regression test. Application rendering only: no browser automation.
import {spawn} from 'node:child_process';
import {mkdir,writeFile,readFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {createBridge} from '../src/bridge.mjs';
import {createTools} from '../src/tools.mjs';
const work=path.resolve(process.env.DESMOS_TEST_DIR || 'work/desmos-live3d');
await mkdir(work,{recursive:true});
const browser=process.env.DESMOS_CHROMIUM || path.join(os.homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
const b=await createBridge({dataDir:path.join(work,'data')});const invoke=createTools(b);b.setRpc(invoke);
const session=await b.create({title:'3D speed regression',demo:!process.env.DESMOS_API_KEY,settings:{calculatorType:'3d',expressionsCollapsed:true}});
const call=(name,args={})=>invoke('desmos_'+name,{sessionId:session.sessionId,...args});
let renderer,logs='';
async function start(){renderer=spawn(browser,['--headless','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling',`--user-data-dir=${path.join(work,'profile')}`,'--window-size=1000,800',session.viewerUrl],{windowsHide:true,stdio:['ignore','ignore','pipe']});renderer.stderr.on('data',x=>logs+=x);const end=Date.now()+45000;while(!b.list().find(x=>x.sessionId===session.sessionId).connected){if(Date.now()>end)throw Error('Renderer startup timeout');await new Promise(r=>setTimeout(r,100));}}
async function stop(){if(!renderer)return;renderer.kill();await new Promise(r=>renderer.exitCode!==null?r():renderer.once('exit',r));renderer=null;const end=Date.now()+3000;while(b.list().find(x=>x.sessionId===session.sessionId).connected){if(Date.now()>end)throw Error('Renderer did not disconnect');await new Promise(r=>setTimeout(r,20));}}
const report=[];
async function check(name,fn){const start=performance.now();const info=await fn();const ms=Math.round(performance.now()-start);report.push({name,pass:true,ms,info});console.log(JSON.stringify({name,ms,info}));}
try{
 await start();
 await check('Warm cube/pyramid ready within 2 seconds per call',async()=>{const times=[];for(const shape of ['cube','pyramid','cube','pyramid','pyramid']){const start=performance.now();const r=await call('shape',{shape});const ms=Math.round(performance.now()-start);assert.equal(r.evaluation.status,'ready');assert.deepEqual(r.errors,[]);assert.equal(r.persistence.saved,true);assert.ok(ms<2000);times.push({shape,ms});}return times;});
 await check('Real rendering changes while rotation runs',async()=>{const before=await call('evaluate',{latex:['a']});const first=await call('export',{format:'png',options:{width:800,height:600}});await new Promise(r=>setTimeout(r,350));const after=await call('evaluate',{latex:['a']});const second=await call('export',{format:'png',options:{width:800,height:600}});assert.notEqual(before.values[0].value,after.values[0].value);assert.notEqual(createHash('sha256').update(first.imageData).digest('hex'),createHash('sha256').update(second.imageData).digest('hex'));await copyFile(first.path,path.join(work,'rotation-before.png'));await copyFile(second.path,path.join(work,'rotation-after.png'));return {before:before.values[0].value,after:after.values[0].value};});
 await check('Raw numeric styles cannot crash worker through script/import',async()=>{let r=await call('script',{code:"const s=calculator.getState();s.expressions.list.find(x=>x.id==='vertex-0').pointSize=6;s.expressions.list.find(x=>x.id==='edge-0').lineWidth=4;calculator.setState(s);return 'raw state normalized';"});assert.equal(r.evaluation.status,'ready');const state=(await call('inspect',{view:'state'})).state;state.expressions.list.find(x=>x.id==='vertex-0').pointSize=7;r=await call('import',{state});assert.equal(r.evaluation.status,'ready');assert.deepEqual(r.errors,[]);const v=await call('evaluate',{latex:['12345']});assert.equal(v.values[0].value,12345);return {evaluatorValue:v.values[0].value};});
 await check('Rotation survives renderer disconnect/reconnect',async()=>{await call('shape',{shape:'pyramid'});await call('clock',{id:'angle',variable:'a',from:1,speed:0.7,intervalMs:33});const state=await call('export',{format:'state'});const saved=JSON.parse(await readFile(state.path,'utf8'));assert.equal(saved.desmosStudio.clocks.length,1);await stop();await start();const before=await call('evaluate',{latex:['a']});await new Promise(r=>setTimeout(r,250));const after=await call('evaluate',{latex:['a']});assert.ok(before.values[0].value>=1);assert.ok(after.values[0].value>before.values[0].value);assert.deepEqual((await call('inspect')).clocks,['angle']);return {before:before.values[0].value,after:after.values[0].value};});
}finally{await stop();await b.close();await writeFile(path.join(work,'report.json'),JSON.stringify(report,null,2));await writeFile(path.join(work,'renderer.log'),logs);}
