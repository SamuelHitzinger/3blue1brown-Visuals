import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {SceneSequence} from '../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/sequence.js';
const sequence=new SceneSequence({executionLimitMs:10000});
const result=await sequence.submit({type:'load',scenes:[{id:'sine',source:await readFile(new URL('scene.js',import.meta.url),'utf8')}]});
assert.equal(result.ok,true,JSON.stringify(result));
const frame=t=>new Map(sequence.frame(0,t).elements.map(e=>[e.id,e]));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);
const U=Math.PI/3,H=Math.PI/2,px=280+150*U,dy=110*Math.sin(U);
for(const t of[1.3,1.8,2.2,2.6,3.2]){
 const f=frame(t),p=f.get('copied-point').position;
 near(p[0]*90+640,px);
 const height=380-(360-p[1]*90);
 assert.ok(height>=dy-1e-7 && height<=2*dy+1e-7);
}
near(frame(3.2).get('copied-point').position[1]*90+20,2*dy);
const doubled=frame(9.31).get('stretched-sine');
for(const p of doubled.geometry.points){const x=p[0]*90+640,y=360-p[1]*90;near(y,380-220*Math.sin((x-280)/150));}
const initial=frame(13.5).get('coherent-shift').position;
near(initial[0],0);near(initial[1],0);
const mid=frame(15).get('coherent-shift').position;
assert.ok(mid[0]>0 && mid[0]<150*H/90);near(mid[1],0);
assert.equal(frame(15).get('phase-distance-label').opacity,0);
const final=frame(29.9),group=final.get('coherent-shift');
near(group.position[0]*90,150*H);near(group.position[1],0);
for(const p of final.get('shifted-sine').geometry.points){
 const x=(p[0]+group.position[0])*90+640,y=360-(p[1]+group.position[1])*90;
 near(y,380-220*Math.sin((x-280)/150-H));
}
assert.equal(final.get('final-old-argument').opacity,0);
for(const id of['substitution-x','substitution-minus','substitution-phase'])near(final.get(id).opacity,1);
near(sequence.compiled[0].duration,30);
const report={status:'passed',native_compilation:true,vertical_mapping_x_fixed:true,copied_height_range_and_endpoint:true,all_stretched_curve_vertices_verified:true,horizontal_translation_preserves_height:true,rightward_shift_radians:H,all_final_curve_vertices_match:'2 sin(x - pi/2)',phase_distance_hidden_during_motion:true,substitution_glyphs_present:true,duration_seconds:30};
await writeFile(new URL('../../output/sine-astra/mathematical-verification.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));sequence.dispose();
