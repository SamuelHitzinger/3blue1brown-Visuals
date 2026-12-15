import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compileSource,evaluateScene} from '../../../output/methanol-interactive/vendor/shared/animlib/dist/core.js';
import {layoutLatexGeometry} from '../../../output/methanol-interactive/vendor/shared/animlib/dist/latex.js';
const source=await readFile(new URL('./live-combustion.js',import.meta.url),'utf8');
const sha256=createHash('sha256').update(source).digest('hex');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),len=a=>Math.hypot(...a),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b)/len(a)/len(b))))*180/Math.PI;
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
// Independent stoichiometry: fuel formula + the minimum integral O2 coefficient.
const expected={methanol:{inventory:{C:2,H:8,O:8},single:{C:1,H:4,O:1},reactantComponents:[6,6,2,2,2],productComponents:[3,3,3,3,3,3]},
ethanol:{inventory:{C:2,H:6,O:7},single:{C:2,H:6,O:1},reactantComponents:[9,2,2,2],productComponents:[3,3,3,3,3]},
methane:{inventory:{C:1,H:4,O:4},single:{C:1,H:4,O:0},reactantComponents:[5,2,2],productComponents:[3,3,3]}};
const times=[0,5,6,9,15,18,19,22,26,37,48,49,51.5,54,58,62,66,70,73,76,76.5,77,85,94,95,98,101,104,120];
const counts=atoms=>Object.fromEntries(['C','H','O'].map(el=>[el,atoms.filter(a=>a.id[5]===el).length]));
const results=[];
for(const fuel of Object.keys(expected))for(const labels of [true,false]){
  const scene=await compileSource(source,{controls:{fuel,labels}}), ex=expected[fuel];
  near(scene.duration,120);assert.equal(scene.options.orbit,true);
  assert.deepEqual(scene.controls.map(c=>c.id),['fuel','labels']);
  assert.ok(scene.tracks.filter(t=>t.action.type==='camera').every(t=>t.start===0&&t.duration===0),'Orbit must be free throughout timeline');
  const first=evaluateScene(scene,0),identities=first.elements.filter(e=>e.id.startsWith('atom-')).map(e=>e.id);
  const measures=[],narrowAnnotationBounds={};
  for(const time of times){
    const frame=evaluateScene(scene,time),map=new Map(frame.elements.map(e=>[e.id,e]));
    assert.equal(frame.cameraAnimated,false);
    assert.equal(map.has('interaction-scope'),false,'Interaction caveat belongs in reserved host help');
    if(time<=5||time>=18)assert.equal(map.get('guide-fuel').opacity,0);
    if(time>=6&&time<=15)assert.equal(map.get('guide-fuel').opacity,1);
    const all=frame.elements.filter(e=>e.id.startsWith('atom-')),atoms=all.filter(e=>e.opacity>.999999);
    assert.deepEqual(all.map(e=>e.id),identities,'Every atom identity persists through rearrangement');
    assert.deepEqual(counts(all),ex.inventory);
    if(time<=19)assert.deepEqual(counts(atoms),ex.single);
    if(time>=26)assert.deepEqual(counts(atoms),ex.inventory);
    for(const atom of all){
      assert.equal(atom.geometry.kind,'sphere');assert.equal(atom.scale,1);
      assert.equal(atom.fill,{C:'BLUE',H:'WHITE',O:'RED'}[atom.id[5]]);
      const glyph=map.get(atom.id.replace('atom-','label-'));
      if(labels){assert.ok(glyph);assert.deepEqual(glyph.position,atom.position);near(glyph.opacity,atom.opacity);assert.equal(glyph.billboard,true);near(glyph.billboardOffset[2],atom.geometry.radius+.025);}
      else assert.equal(glyph,undefined);
    }
    if(time<76.5)assert.equal(map.get('formula-products').opacity,0,'Do not name products before settled bonds');
    if(time>=49&&time<76)assert.equal(map.get('formula-reactants').opacity,0,'Do not label rearrangement as reactants');
    const rods=frame.elements.filter(e=>e.id.startsWith('bond__')&&e.opacity>.999999);
    if([0,26,48,76,85,98,120].includes(time)){
      const graph=new Map(),degrees={},neighbours={};
      for(const rod of rods){
        assert.equal(rod.strokeProfile,'round');
        // Independent ownership inference from actual surface contact, not source graph.
        const ends=rod.geometry.points.map(p=>{
          const candidates=atoms.filter(a=>Math.abs(len(sub(p,a.position))-a.geometry.radius)<1e-7);
          assert.equal(candidates.length,1,`${fuel} ${time} ${rod.id}: surface endpoint ownership`);return candidates[0].id;
        });
        const [,a,b]=rod.id.split('__');assert.deepEqual(ends,['atom-'+a,'atom-'+b]);
        const key=ends.slice().sort().join(':');graph.set(key,(graph.get(key)||0)+1);
        for(let i=0;i<2;i++){const a=ends[i],b=ends[1-i];degrees[a]=(degrees[a]||0)+1;neighbours[a]??=new Set();neighbours[a].add(b);}
      }
      for(const atom of atoms)assert.equal(degrees[atom.id],{C:4,O:2,H:1}[atom.id[5]],`${fuel} ${time} valence ${atom.id}`);
      const components=[],remaining=new Set(atoms.map(a=>a.id));
      while(remaining.size){const stack=[remaining.values().next().value],component=[];while(stack.length){const id=stack.pop();if(!remaining.delete(id))continue;component.push(id);stack.push(...neighbours[id]);}components.push(component);}
      if(time===26||time===48)assert.deepEqual(components.map(c=>c.length).sort(),ex.reactantComponents.slice().sort());
      if(time>=76){
        assert.deepEqual(components.map(c=>c.length).sort(),ex.productComponents.slice().sort());
        let co2=0,water=0;
        for(const ids of components){
          const center=ids.find(id=>id[5]==='C')||ids.find(id=>id[5]==='O');
          const arms=ids.filter(id=>id!==center).map(id=>sub(map.get(id).position,map.get(center).position));
          if(center[5]==='C'){co2++;assert.equal(ids.filter(id=>id[5]==='O').length,2);near(angle(...arms),180);}
          else{water++;assert.equal(ids.filter(id=>id[5]==='H').length,2);near(angle(...arms),104.5);}
        }
        assert.equal(co2,ex.inventory.C);assert.equal(water,ex.inventory.H/2);
      }
      if(time===0){
        for(const atom of atoms.filter(a=>a.id[5]==='C')){
          const arms=[...neighbours[atom.id]].map(id=>sub(map.get(id).position,atom.position));
          assert.equal(arms.length,4);
          for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)near(angle(arms[i],arms[j]),Math.acos(-1/3)*180/Math.PI,fuel==='methanol'?1:1e-6);
        }
        if(fuel==='ethanol'){
          assert.ok(neighbours['atom-O1'].has('atom-C2'));assert.ok(neighbours['atom-O1'].has('atom-H6'));
          near(angle(sub(map.get('atom-C2').position,map.get('atom-O1').position),sub(map.get('atom-H6').position,map.get('atom-O1').position)),108.5);
        }
      }
      measures.push({time,atoms:atoms.length,bondRods:rods.length,components:components.map(ids=>ids.length)});
    }
    for(const e of frame.elements.filter(e=>e.space==='screen'&&e.opacity>.001)){
      assert.deepEqual(e.viewportOffset,[-.5,.5]);
      const points=layoutLatexGeometry(e.geometry).paths.flatMap(p=>p.contours.flat()),size=e.geometry.fontSize;
      assert.ok(!/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(e.geometry.tex));
      for(const [w,h]of [[1280,610],[1530,935]]){
        const cx=e.position[0],cy=-e.position[1];
        const bounds={left:cx+Math.min(...points.map(p=>p[0]))*size,right:cx+Math.max(...points.map(p=>p[0]))*size,top:cy-Math.max(...points.map(p=>p[1]))*size,bottom:cy-Math.min(...points.map(p=>p[1]))*size};
        near(bounds.left,32,1e-5);
        assert.ok(bounds.right<w-235&&bounds.top>10&&bounds.bottom<100,`${fuel} ${time} ${e.id} ${JSON.stringify(bounds)}`);
      }
      // Exact host presentation transform: screen position and element scale
      // shrink together; viewportOffset stays fixed at the top-left corner.
      const narrowWidth=390,screenScale=Math.min(1,Math.max(.1,(narrowWidth-48)/520));
      const bounds={left:(e.position[0]+Math.min(...points.map(p=>p[0]))*size)*screenScale,
        right:(e.position[0]+Math.max(...points.map(p=>p[0]))*size)*screenScale,
        top:(-e.position[1]-Math.max(...points.map(p=>p[1]))*size)*screenScale,
        bottom:(-e.position[1]-Math.min(...points.map(p=>p[1]))*size)*screenScale};
      assert.ok(bounds.left>=16&&bounds.right<=narrowWidth-24&&bounds.top>=8&&bounds.bottom<70,`${fuel} ${e.id}: narrow presentation containment`);
      narrowAnnotationBounds[e.id]={canvasWidth:narrowWidth,screenScale,effectiveEm:size*screenScale,...bounds};
    }
    // Backward/forward samples are pure and do not mutate previously evaluated frames.
    assert.deepEqual(evaluateScene(scene,time),frame);
  }
  let minimumSeparationRatio=Infinity;
  for(let time=54;time<=70;time+=.125){
    const atoms=evaluateScene(scene,time).elements.filter(e=>e.id.startsWith('atom-'));
    for(let i=0;i<atoms.length;i++)for(let j=i+1;j<atoms.length;j++){
      const ratio=len(sub(atoms[i].position,atoms[j].position))/(atoms[i].geometry.radius+atoms[j].geometry.radius);
      minimumSeparationRatio=Math.min(minimumSeparationRatio,ratio);
      assert.ok(ratio>1,`${fuel} ${time}: atoms intersect during schematic rearrangement`);
    }
  }
  results.push({fuel,labels,criticalTimes:times,measures,minimumSeparationRatio,narrowAnnotationBounds});
}
const report={status:'pass',source:'live-combustion.js',sha256,duration:120,compiledControlStates:6,evaluatedFrames:6*times.length,results,
scope:'Native compile/evaluation: independent stoichiometry, topology, surface contact, ideal angles, identity, controls, native desktop screen bounds and 390px host-transform containment. Narrow readability/control clearance, browser interaction and rendered visual inspection remain separate gates.'};
await writeFile(new URL('./live-verification.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.status,sha256,compiledControlStates:6,evaluatedFrames:report.evaluatedFrames}));
