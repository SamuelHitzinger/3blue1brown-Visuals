import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { compileSource, evaluateScene } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/core.js';
import { layoutLatexGeometry } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/latex.js';

const file = new URL('./explorer.js', import.meta.url);
const source = await readFile(file, 'utf8');
const previousSource = await readFile(new URL('./explorer-b1c9acb07ebd3a25.js',import.meta.url),'utf8');
const hash = createHash('sha256').update(source).digest('hex');
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const length = a => Math.hypot(...a);
const dot = (a,b) => a.reduce((v,x,i)=>v+x*b[i],0);
const angle = (a,b) => Math.acos(Math.max(-1,Math.min(1,dot(a,b)/length(a)/length(b))))*180/Math.PI;
const near = (a,b,t=1e-8) => assert.ok(Math.abs(a-b)<t, `${a} != ${b}`);
// Subject expectations from formula stoichiometry and standard valence graph:
// CH3OH has C valence 4, O valence 2; O2 has a double bond;
// CO2 has two double bonds; H2O has two single bonds.
const expected = {
  methanol: {counts:{C:1,O:1,H:4}, edges:5, order:5, formula:'\\mathrm{CH_3OH}'},
  oxygen: {counts:{O:2}, edges:1, order:2, formula:'\\mathrm{O_2}'},
  'carbon dioxide': {counts:{C:1,O:2}, edges:2, order:4, formula:'\\mathrm{CO_2}'},
  water: {counts:{O:1,H:2}, edges:2, order:2, formula:'\\mathrm{H_2O}'},
};
const results = [];
for (const molecule of Object.keys(expected)) for (const representation of ['ball-and-stick','space-filling']) for (const labels of [true,false]) {
  const scene = await compileSource(source, {controls:{molecule,representation,labels}});
  const frame = evaluateScene(scene, .5);
  const prior = await compileSource(previousSource,{controls:{molecule,representation,labels}});
  const annotationIds = ['molecule-formula','model-note'];
  assert.deepEqual(frame.elements.filter(e=>!annotationIds.includes(e.id)),
    evaluateScene(prior,.5).elements.filter(e=>!annotationIds.includes(e.id)));
  assert.deepEqual(scene.controls,prior.controls);
  assert.deepEqual(scene.tracks,prior.tracks);
  assert.equal(scene.options.orbit,true); assert.equal(scene.options.end,'hold'); near(scene.duration,1);
  assert.equal(frame.cameraAnimated,false);
  assert.ok(scene.tracks.every(t=>t.action.type==='camera' && t.start===0 && t.duration===0));
  assert.deepEqual(scene.controls.map(c=>c.id),['molecule','labels','representation']);
  const atoms = frame.elements.filter(e=>e.geometry.kind==='sphere');
  const counts = {}; for(const atom of atoms) counts[atom.id.slice(5,6)] = (counts[atom.id.slice(5,6)]||0)+1;
  assert.deepEqual(counts,expected[molecule].counts);
  const elements = new Map(frame.elements.map(e=>[e.id,e]));
  assert.equal(elements.get('molecule-formula').geometry.tex,expected[molecule].formula);
  const annotationBounds=[];
  // Screen projection is pixel offset + viewportOffset * canvas extent.
  // Include full host-size extents and reduced canvases above bottom controls.
  for(const [width,height] of [[1280,720],[640,800],[1530,1039],[1280,616],[640,695],[1530,935],[640,360]]) {
    const bounds=annotationIds.map(id=> {
      const element=elements.get(id);
      assert.equal(element.space,'screen');assert.deepEqual(element.viewportOffset,[-.5,.5]);
      const points=layoutLatexGeometry(element.geometry).paths.flatMap(p=>p.contours.flat());
      const size=element.geometry.fontSize;
      const cx=width/2 + element.position[0] + element.viewportOffset[0]*width;
      const cy=height/2 - element.position[1] - element.viewportOffset[1]*height;
      const box={id,left:cx+Math.min(...points.map(p=>p[0]))*size,
        right:cx+Math.max(...points.map(p=>p[0]))*size,
        top:cy-Math.max(...points.map(p=>p[1]))*size,
        bottom:cy-Math.min(...points.map(p=>p[1]))*size};
      near(box.left,24);assert.ok(box.right<width-24 && box.top>=24 && box.bottom<height-24);
      return box;
    });
    assert.ok(bounds[1].top-bounds[0].bottom>9,'Formula/note require a readable gap');
    annotationBounds.push({canvas:[width,height],bounds});
  }
  const glyphs=frame.elements.filter(e=>e.id.startsWith('label-'));
  assert.equal(glyphs.length,labels?atoms.length:0);
  for(const glyph of glyphs) {
    const atom=elements.get(glyph.id.replace('label-','atom-'));
    assert.deepEqual(glyph.position,atom.position); assert.equal(glyph.billboard,true);
    assert.equal(glyph.geometry.tex,'\\mathrm{'+atom.id.slice(5,6)+'}');
    near(glyph.billboardOffset[2],atom.geometry.radius+.025);
  }
  const rods=frame.elements.filter(e=>e.id.startsWith('bond-'));
  assert.equal(rods.length,representation==='ball-and-stick'?expected[molecule].order:0);
  const graph=new Map();
  for(const rod of rods) {
    assert.equal(rod.strokeProfile,'round');
    // Infer endpoint ownership from executed coordinates, independent of rod ids.
    const ends=rod.geometry.points.map(p=> {
      const touching=atoms.filter(a=>Math.abs(length(sub(p,a.position))-a.geometry.radius)<1e-8);
      assert.equal(touching.length,1); return touching[0].id;
    });
    assert.notEqual(ends[0],ends[1]);
    const edge=ends.sort().join(':');graph.set(edge,(graph.get(edge)||0)+1);
    assert.ok(length(sub(...rod.geometry.points))>.1);
  }
  if(rods.length) {
    assert.equal(graph.size,expected[molecule].edges);
    const degrees={};for(const [edge,order] of graph) for(const id of edge.split(':')) degrees[id]=(degrees[id]||0)+order;
    for(const atom of atoms) assert.equal(degrees[atom.id],{C:4,O:2,H:1}[atom.id.slice(5,6)]);
  }
  const p=id=>elements.get('atom-'+id).position;
  const measured={};
  if(molecule==='methanol') {
    const arms=atoms.filter(a=>a.id!=='atom-C1'&&a.id!=='atom-H4').map(a=>sub(a.position,p('C1')));
    // A regular tetrahedron's unit vertex dot products are -1/3.
    const ideal=Math.acos(-1/3)*180/Math.PI;
    measured.carbonAngles=[];
    for(let i=0;i<arms.length;i++)for(let j=i+1;j<arms.length;j++) {
      const a=angle(arms[i],arms[j]); near(a,ideal,1); measured.carbonAngles.push(a);
    }
    const triple=dot(arms[0],[arms[1][1]*arms[2][2]-arms[1][2]*arms[2][1],arms[1][2]*arms[2][0]-arms[1][0]*arms[2][2],arms[1][0]*arms[2][1]-arms[1][1]*arms[2][0]]);
    assert.ok(Math.abs(triple)>.5,'Carbon neighbors must not be coplanar');
  }
  if(molecule==='water') {measured.HOH=angle(sub(p('H1'),p('O1')),sub(p('H2'),p('O1')));near(measured.HOH,104.5);}
  if(molecule==='carbon dioxide') {measured.OCO=angle(sub(p('O1'),p('C1')),sub(p('O2'),p('C1')));near(measured.OCO,180);}
  // Endpoints and backwards seeks preserve a static model and leave orbit free.
  for(const t of [0,1,.2]) assert.deepEqual(evaluateScene(scene,t),frame);
  assert.ok(!frame.elements.some(e=>/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(e.geometry.tex||'')));
  results.push({molecule,representation,labels,atoms:atoms.length,bondRods:rods.length,measured,annotationBounds});
}
const report={source:'explorer.js',sha256:hash,compiledStates:results.length,status:'pass',results,
  preservedFrom:'b1c9acb07ebd3a255fc1a45ffe11d5ccb8e7f1ed6d015906786290e54cd7a204',
  preservation:'All compiled molecule elements, controls and camera tracks equal predecessor in all 16 states. Only formula/note screen placements changed.',
  limits:'Numerical native compilation/evaluation only. Visual inspection and browser interaction are separate receipts.'};
await writeFile(new URL('./explorer-verification.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({sha256:hash,compiledStates:results.length,status:'pass'}));
