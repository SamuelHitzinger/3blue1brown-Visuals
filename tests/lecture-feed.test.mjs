import {test} from 'node:test';import assert from 'node:assert/strict';
import {followLecture} from '../examples/lecture-flow.mjs';
test('lecture adapter forwards structured timed instructions and ignores unrelated transcript fields',async()=>{
 const calls=[];const events=[{operation:'start',scene:{objects:[]}},{sequence:1,transcript:'not executable',cues:[{id:'add',durationMs:400,patch:{objects:[]}}]},{operation:'pause'},{operation:'resume'}];
 await followLecture(events,async(name,args)=>{calls.push({name,args});return{flow:{lastError:null}};},{sessionId:'viewer'});
 assert.equal(calls.length,4);assert.ok(calls.every(c=>c.name==='desmos_flow'&&c.args.sessionId==='viewer'));
 assert.equal(calls[1].args.transcript,undefined);assert.equal(calls[1].args.mode,'interrupt');assert.equal(calls[1].args.sequence,1);
});
test('lecture adapter requires sequencing and surfaces renderer failures',async()=>{
 await assert.rejects(followLecture([{cues:[]}],async()=>{}, {sessionId:'v'}),/sequence/);
 await assert.rejects(followLecture([{operation:'status'}],async()=>({flow:{lastError:'render failed'}}), {sessionId:'v'}),/render failed/);
});
