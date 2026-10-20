import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFlow} from '../web/flow.mjs';
const ball={id:'ball',type:'sphere',center:[0,0,0],radius:1,color:'#ff0000'};
function setup(objects=[]){let time=0;const frames=[];const f=createFlow({initial:{objects,parameters:{n:0},extent:4},now:()=>time,schedule:false,onFrame:s=>frames.push(s)});return {f,frames,at(ms){time=ms;f.step();}};}
test('adds and removes fade at midpoint then disappear completely',()=>{
 const {f,at}=setup();f.push({cues:[{id:'add',durationMs:1000,patch:{objects:[ball]}}]});at(500);
 assert.equal(f.current().objects[0].surfaceOpacity,.5);at(1000);assert.equal(f.current().objects[0].surfaceOpacity,1);
 f.push({cues:[{id:'remove',durationMs:1000,patch:{removeIds:['ball']}}]});at(1500);assert.equal(f.current().objects[0].surfaceOpacity,.5);at(2000);assert.equal(f.current().objects.length,0);
});
test('interrupt starts at interpolated position and cancels obsolete queued cues',()=>{
 const {f,at}=setup([ball]);f.push({cues:[{id:'move',durationMs:1000,easing:'linear',patch:{objects:[{id:'ball',center:[10,0,0]}]}},{id:'obsolete',patch:{objects:[{id:'ball',radius:9}]}}]});
 at(400);assert.equal(f.current().objects[0].center[0],4);
 f.push({cues:[{id:'reverse',durationMs:1000,easing:'linear',patch:{objects:[{id:'ball',center:[-6,0,0]}]}}]});
 assert.equal(f.current().objects[0].center[0],4);assert.equal(f.status().queued,0);at(900);assert.equal(f.current().objects[0].center[0],-1);at(1400);assert.equal(f.current().objects[0].center[0],-6);assert.equal(f.current().objects[0].radius,1);
});
test('append timing, pause/resume and checkpoint preserve playhead',()=>{
 const {f,at}=setup([ball]);f.push({cues:[{id:'one',durationMs:1000,patch:{parameters:{n:10}}}]});f.push({mode:'append',cues:[{id:'two',durationMs:1000,patch:{parameters:{n:20}}}]});at(500);f.pause();at(5000);assert.equal(f.current().parameters.n,5);f.resume();at(5500);assert.equal(f.current().parameters.n,10);
 const saved=f.snapshot();const restored=setup();restored.f.restore(saved);assert.equal(restored.f.status().state,'paused');restored.at(9000);assert.equal(restored.f.current().parameters.n,10);restored.f.resume();restored.at(9500);assert.equal(restored.f.current().parameters.n,15);
});
test('stale source messages rejected; late cues skipped; invalid packets atomic',()=>{
 const {f,at}=setup([ball]);f.push({source:'lecture',sequence:5,cues:[{id:'one',atMs:1000,patch:{parameters:{n:3}}}]});
 assert.equal(f.push({source:'lecture',sequence:4,cues:[{id:'stale',patch:{parameters:{n:9}}}]}).accepted,false);
 assert.throws(()=>f.push({source:'lecture',sequence:6,cues:[{id:'bad',patch:{objects:[{id:'new',type:'sphere',radius:-1}]}}]}),/positive/);
 assert.equal(f.status().queued,1);at(3000);assert.equal(f.current().parameters.n,0);assert.equal(f.status().recent.at(-1).event,'late-skipped');
});
test('formula replacement crossfades rather than interpreting formula text as a number',()=>{
 const {f,at}=setup([{...ball,center:['n',0,0]}]);f.push({cues:[{id:'formula',durationMs:1000,patch:{objects:[{id:'ball',center:['2n',0,0]}]}}]});at(500);
 assert.equal(f.current().objects.length,2);assert.equal(f.current().objects[0].surfaceOpacity,.5);assert.equal(f.current().objects[1].surfaceOpacity,.5);at(1000);assert.equal(f.current().objects.length,1);assert.equal(f.current().objects[0].center[0],'2n');
});
test('queue limits and frame errors are visible, no repeated failing writes',()=>{
 const {f}=setup();assert.throws(()=>f.push({cues:Array.from({length:129},(_,i)=>({id:'q'+i,patch:{}}))}),/128/);
 let time=0,calls=0;const broken=createFlow({initial:{objects:[]},schedule:false,now:()=>time,onFrame:()=>{calls++;throw Error('renderer rejected');}});
 broken.push({cues:[{patch:{objects:[ball]}}]});assert.equal(broken.status().state,'error');assert.match(broken.status().lastError,/renderer rejected/);time=100;broken.step();assert.equal(calls,1);
});
test('interrupting formula crossfade removes temporary geometry after new transition',()=>{
 const {f,at}=setup([{...ball,center:['n',0,0]}]);
 f.push({cues:[{durationMs:1000,patch:{objects:[{id:'ball',center:['2n',0,0]}]}}]});at(500);
 assert.equal(f.current().objects.length,2);
 f.push({cues:[{durationMs:1000,patch:{objects:[{id:'ball',color:'#00ff00'}]}}]});at(1500);
 assert.deepEqual(f.current().objects.map(o=>o.id),['ball']);
 assert.equal(f.current().objects[0].surfaceOpacity,1);
});
