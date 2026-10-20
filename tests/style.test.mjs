import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveStyle, createStyleController} from '../web/style.mjs';

test('presets resolve fast defaults and validate before mutation',()=>{
 assert.equal(resolveStyle({preset:'midnight'}).background,'#080d18');
 assert.equal(resolveStyle({preset:'space'}).texture,'stars');
 assert.throws(()=>resolveStyle({background:'url(http://example.com)'}),/color/);
 assert.throws(()=>resolveStyle({preset:'missing'}),/preset/);
 assert.throws(()=>resolveStyle({imageDataUrl:'https://example.com/image.png'}),/raster/);
});
test('solid style uses settings without changing expressions or clocks',async()=>{
 let settings={}; const calc={updateSettings:p=>Object.assign(settings,p),getState:()=>({graph:{threeDMode:true}})};
 const s=createStyleController(calc);
 await s.apply({preset:'midnight'});
 assert.equal(settings.backgroundColor,'#080d18');
 assert.equal(settings.expressions,false);
 assert.equal(s.snapshot().preset,'midnight');
 assert.equal(s.summary().image,false);
 await s.apply({background:'#123456',presentation:false});
 assert.equal(settings.expressions,true);
 assert.equal(settings.backgroundColor,'#123456');
});
test('invalid or unavailable raster backdrop leaves prior style intact',async()=>{
 let writes=0;const s=createStyleController({updateSettings:()=>writes++,getState:()=>({graph:{threeDMode:true}})});
 await s.apply({preset:'paper'});const before=s.snapshot(), count=writes;
 await assert.rejects(s.apply({imageDataUrl:'data:image/png;base64,AAAA'}),/backdrop/);
 assert.deepEqual(s.snapshot(),before);assert.equal(writes,count);
});
