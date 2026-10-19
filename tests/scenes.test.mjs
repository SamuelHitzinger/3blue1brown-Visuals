import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileScene,makeRecipe,mergeScene} from '../web/scenes.mjs';
test('recipes compile stable ids, equal bounds and valid strings',()=>{for(const name of ['sphere','solar-system','slider-crank','benzene','methane']){const c=compileScene(makeRecipe(name));assert.ok(c.expressions.length>5);assert.equal(new Set(c.expressions.map(e=>e.id)).size,c.expressions.length);assert.ok(c.expressions.every(e=>typeof e.latex==='string'));assert.equal(c.bounds.xmax-c.bounds.xmin,c.bounds.zmax-c.bounds.zmin);}});
test('molecule rejects broken bonds and preserves supplied coordinates',()=>{const s={molecule:{atoms:[{id:'c',element:'C',position:[0,0,0]},{id:'o',element:'O',position:[1.4,0,0]}],bonds:[{from:'c',to:'o',order:2}]}};const c=compileScene(s);assert.equal(c.objectCount,4);assert.throws(()=>compileScene({...s,molecule:{...s.molecule,bonds:[{from:'c',to:'missing'}]}}),/bond/i);});
test('patch preserves other objects and detects invalid mechanism dimensions',()=>{const s=makeRecipe('slider-crank');const next=mergeScene(s,{parameters:{c:1},objects:[{id:'crank',color:'#ff0000'}]});assert.equal(next.parameters.l,s.parameters.l);assert.equal(next.objects.length,s.objects.length);assert.equal(next.objects.find(x=>x.id==='crank').color,'#ff0000');assert.throws(()=>compileScene(mergeScene(s,{parameters:{c:8}})),/longer/);});
test('arbitrary parametric curves and implicit surfaces compile without fixed recipes',()=>{const c=compileScene({parameters:{a:0},objects:[{id:'organic',type:'surface',latex:'x^4+y^4+z^4=1'},{id:'helix',type:'curve',xyz:['\\cos(t+a)','\\sin(t+a)','t/8'],domain:{min:'0',max:'8\\pi'}}]});assert.equal(c.objectCount,2);assert.equal(c.expressions.find(x=>x.id==='object:helix').parametricDomain.max,'8\\pi');});

test('scientific notation becomes LaTeX multiplication, never Euler e',()=>{
 const c=compileScene({parameters:{a:1e-9},objects:[{id:'tiny',type:'point',position:[1e-16,-1e20,0]}]});
 assert.equal(c.expressions[0].latex,'a=1\\cdot10^{-9}');
 assert.match(c.expressions[1].latex,/10\^\{-16\}/);
 assert.doesNotMatch(c.expressions[1].latex,/e[+-]\d/);
 assert.throws(()=>compileScene({parameters:{r:1}}),/reserved/);
});
