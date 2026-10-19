import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeCalculator} from '../web/calculator.mjs';
test('uses real 3D constructor and removes bridge-only setting',()=>{
  let called;
  const result=makeCalculator({Calculator3D:(el,opts)=>{called={el,opts};return '3d';}},'element',{calculatorType:'3d',showGrid:false});
  assert.equal(result,'3d');assert.equal(called.opts.showGrid,false);assert.equal(called.opts.calculatorType,undefined);
});
test('2D remains default; unavailable 3D gives explicit failure',()=>{
  assert.equal(makeCalculator({GraphingCalculator:()=>42},{}),42);
  assert.throws(()=>makeCalculator({Calculator3D:()=>42,enabledFeatures:{Calculator3D:false}},{},{calculatorType:'3d'}),/unavailable/);
});
