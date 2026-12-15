import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const dir=new URL('./',import.meta.url),captureDir=new URL('../../production-captures/euler-step-error/proof-e205e85b8ddb/',dir);
const manifest=JSON.parse(await fs.readFile(new URL('captures.json',captureDir),'utf8'));
const hash=b=>createHash('sha256').update(b).digest('hex'),sha='e205e85b8ddb3902ac9cee349913165a3c4d05e19845fa22a29c0f5094f2c939';
const filesystemPath=url=>fileURLToPath(url).replaceAll('\\','/');
assert.equal(manifest.sourceSha256,sha);
assert.equal(hash(await fs.readFile(new URL('proof.js',dir))),sha);
assert.equal(hash(await fs.readFile(new URL('candidates/proof-e205e85b8ddb.js',dir))),sha);
const dims=b=>{assert.equal(b.readUInt16BE(0),0xffd8);let i=2;while(i<b.length){while(b[i]===0xff)i++;const marker=b[i++];if(marker===0xd9||marker===0xda)break;const len=b.readUInt16BE(i);if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker))return[b.readUInt16BE(i+5),b.readUInt16BE(i+3)];i+=len;}throw Error('No JPEG SOF');};
const immutableSource='http://127.0.0.1:5175/artifact/topics/euler-step-error/candidates/proof-e205e85b8ddb.js';
const findings=[
 '0: empty dark stage with native navigation and transport.',
 '1: orange complete Euler step, common initial point, h=.5 run, .5×1 rise and endpoint1.5 are visible and spatially joined.',
 '1.9: first short segment grows along the original slope from the same anchor; current run/rise meet the moving dot. Fading old .5 components remain distinguishable by orange. .25 and .25×1 identify target construction increments, not current partial lengths.',
 '2.7: first endpoint sits on x=.25,y=1.25; its label has a clear leader. slope=1.25 is teal and lies above the future second segment. This is a new approximate-point slope, not an exact-curve tangent; no exact curve is present yet.',
 '3.65: second teal segment is visibly steeper than the retained orange continuation. Its run and rise join the current endpoint. Old first-rise text is fading; new .25×1.25 lies in the right annotation region. No glyph/stroke collision appears. Its distance from the moving rise is a motion-review watchpoint, not proof of a false formula.',
 '4.55: fine endpoint has reached the same x=.5 as coarse; separate teal and orange leaders identify1.5625 and1.5. Temporary component labels are fading. The slope label stays clear of the second segment.',
 '5.1: exact reference is appearing above the Euler approximation; white bracket endpoints match exact and fine ordinates. Delta>0 refers to this bracket, not the coarse-to-fine difference.',
 '6.5 and8 canonical: original anchor and approximate midpoint persist, all three endpoints share x=.5, coarse endpoint remains visible, labels are readable in separate leader lanes. No combined-expression ambiguity or stroke/glyph contact observed in these result stills.',
 '8 tall: uniform fitted stage preserves world, labels and native controls together, with black letterbox space. No clipping/obscuration seen.'
];
const images=[];
for(const e of manifest.captures){
 const b=await fs.readFile(new URL(e.image,captureDir)),ax=await fs.readFile(new URL(e.ax,captureDir),'utf8');
 assert.equal(hash(b),e.sha256);assert.deepEqual(dims(b),e.dimensions);assert.deepEqual(dims(b),e.viewport);
 const match=ax.match(/slider[^\n]*?Value: ([\d.]+)/);assert.ok(match);const observed=Number(match[1]);assert.ok(Math.abs(observed-e.requestedTime)<1e-5);assert.equal(observed,e.observedSliderTime);
 assert.ok(ax.includes('/artifact/topics/euler-step-error/candidates/proof-e205e85b8ddb.js'));
 images.push({imagePath:filesystemPath(new URL(e.image,captureDir)),sha256:hash(b),axPath:filesystemPath(new URL(e.ax,captureDir)),axSha256:hash(ax),requestedTime:e.requestedTime,observedAXTime:observed,viewport:e.viewport,dimensions:dims(b),detectedFormat:'JPEG',immutableSource,personallyViewedWith:'tools.view_image via functions.exec',viewed:true});
}
const receipt={source_sha256:sha,author:'euler_step_author_v6',date:'2026-10-10',status:'author still inspection complete; independent four-gate verdict pending',modality:'Ten personally viewed native JPEG stills supplied centrally; separate AX snapshots and local immutable-source byte hashes verified. No browser mutation or playback performed by author.',manifestPath:filesystemPath(new URL('captures.json',captureDir)),manifestSha256:hash(await fs.readFile(new URL('captures.json',captureDir))),images,findings,materialIssuesFoundInViewedStills:[],watchpoints:['During partial construction, step/rise numbers are completed-step targets. Still captures alone cannot certify that temporal interpretation is unambiguous at normal speed.','The new rise formula is separated from its moving vertical stroke at3.65; reviewer should assess moment-to-moment association against the retained orange comparison.'],priorDefectProvenance:'Author native preflight independently detected slope-label intersection in37a8d420 before central captures. Evidence preserved in preflight-r0-37a8d420. e205e85 label moved to y258;3.65 current-source image shows clearance.',uncoveredIntervals:['All continuous playback between sampled times is unobserved by author.','No tall-aspect setup/interior images supplied; only tall endpoint8.','No fullscreen API or direct play/pause/backward/forward interaction tested by author.'],limits:'No self-scored acceptance. Numerical961-sample verification remains separate from still inspection; stills do not prove continuous perceptual timing. No full lesson expansion authorized.'};
// Verify the actual serialized filesystem strings, not only their source URLs.
for(const e of receipt.images){assert.equal(hash(await fs.readFile(e.imagePath)),e.sha256);assert.equal(hash(await fs.readFile(e.axPath)),e.axSha256);}
assert.equal(hash(await fs.readFile(receipt.manifestPath)),receipt.manifestSha256);
await fs.writeFile(new URL('proof-author-inspection.json',dir),JSON.stringify(receipt,null,2));
const md=[
 '# Euler proof — author native-still inspection',
 '',
 `Source SHA256: ${sha}. Working and immutable candidate bytes match. Status: author inspection complete; independent reasoning/readability/reference-style/technical-delivery gates pending.`,
 '',
 'I personally viewed every image below with the image tool on2026-10-10. JPEG markers/dimensions and all image hashes were independently checked from bytes. Each separate AX snapshot gives the actual slider time and links the immutable candidate. The JSON receipt contains absolute image/AX paths and AX hashes.',
 '',
 '| Image | AX time | Viewport / JPEG dimensions | Image SHA256 |',
 '|---|---:|---|---|',
 ...images.map(e=>`| ${e.imagePath.split('/').at(-1)} | ${e.observedAXTime} | ${e.dimensions.join(' × ')} | ${e.sha256} |`),
 '',
 `Immutable source link in all ten AX witnesses: ${immutableSource}`,
 '',
 ...findings.map(f=>'- '+f),
 '',
 'No material geometry, clipping, glyph/stroke collision or endpoint-grouping defect was identified in these ten stills. This is an observation, not an acceptance verdict. The moving first/second run and rise meet their current dots; equal completed horizontal increments retain the same interval; exact blue curve remains above the approximate midpoint rather than passing through it. The endpoint leaders diverge into separate lanes: fine-value text lies near the coarse endpoint’s height but its teal leader/color unambiguously returns to the upper teal point in the inspected result images. Delta>0 is a separate white bracket annotation, not part of the nearby teal number.',
 '',
 'Watchpoints for independent motion review: numbers .25 and .25×1.25 appear while their segments are still growing and denote construction targets. Stills cannot establish how clearly that interpretation reads at normal speed. At3.65 the new rise formula is farther right than its still-moving vertical stroke; its temporal association should be checked. No source edit was made after freeze.',
 '',
 'Compared with the actually viewed baseline stills, the mathematical world owns the frame, the initial reference persists, local component constructions earn the endpoint comparison, and there is no footer/card recap. The model expression identifies the differential equation in the world; sparse grid and restrained stable colors remain. This is a comparison record, not a self-rated style gate.',
 '',
 receipt.priorDefectProvenance,
 '',
 'Evidence is still-only. All intervals between samples, all tall-aspect setup/interior motion, uninterrupted pacing, author-operated playback/seeking and fullscreen behavior remain unobserved. Central screenshots show native controls and sampled slider states; they do not prove that the author personally exercised those controls. Full expansion remains withheld.'
].join('\n');
await fs.writeFile(new URL('proof-author-inspection.md',dir),md+'\n');
console.log(JSON.stringify({sourceSha256:sha,verifiedAndViewedImages:images.length,allHashesDimensionsAndAXTimesMatch:true}));
