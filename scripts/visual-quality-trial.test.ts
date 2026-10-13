import { expect, test } from 'bun:test';
import { assessTargets } from './visual-quality-trial.js';
const single={sceneCount:1,durationSec:[35,45] as [number,number],narrationWords:[75,95] as [number,number]};
const double={sceneCount:2,durationSec:[70,90] as [number,number],narrationWords:[150,190] as [number,number]};
const scene=(index:number,duration:number,words:number)=>({index,duration,narration:Array(words).fill('word').join(' '),nativeApproved:true});
test('two-scene lesson uses total duration/words and requires every planned scene',()=>{
  expect(assessTargets(double,2,[scene(0,36,77),scene(1,42,84)]).passed).toBe(true);
  const partial=assessTargets(double,2,[scene(0,78,161)]);
  expect(partial.sceneCount).toBe(false);expect(partial.plannedScenesDelivered).toBe(false);expect(partial.passed).toBe(false);
});
test('single-scene ranges are inclusive and never accept a shortened total',()=>{
  expect(assessTargets(single,1,[scene(0,35,75)]).passed).toBe(true);
  expect(assessTargets(single,1,[scene(0,45,95)]).passed).toBe(true);
  expect(assessTargets(single,1,[scene(0,34.734,85)]).duration).toBe(false);
  expect(assessTargets(single,1,[scene(0,40,74)]).words).toBe(false);
});
test('duplicate indices, unapproved native scenes, and missing plan cannot pass',()=>{
  expect(assessTargets(double,2,[scene(0,40,80),scene(0,40,80)]).plannedScenesDelivered).toBe(false);
  expect(assessTargets(single,1,[{...scene(0,40,80),nativeApproved:false}]).nativeCoverage).toBe(false);
  expect(assessTargets(single,undefined,[scene(0,40,80)]).passed).toBe(false);
});

test('reference input preserves image order, exact bytes, metadata and changes in identity', async () => {
  const { mkdtemp, writeFile, rm } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { createHash } = await import('node:crypto');
  const { referenceImages } = await import('./visual-quality-trial.js');
  const directory = await mkdtemp(join(tmpdir(), 'visual-reference-'));
  try {
    const paths = [join(directory, 'open.png'), join(directory, 'packed.jpg')];
    const contents = [Buffer.from('first test image bytes'), Buffer.from('second test image bytes')];
    await Promise.all(paths.map((path, index) => writeFile(path, contents[index])));
    const refs = await referenceImages(paths);
    expect(refs.map(ref => ref.metadata.name)).toEqual(['open.png', 'packed.jpg']);
    expect(refs.map(ref => ref.image.mimeType)).toEqual(['image/png', 'image/jpeg']);
    for (const [index, ref] of refs.entries()) {
      expect(Buffer.from(ref.image.data, 'base64')).toEqual(contents[index]);
      expect(ref.metadata.size).toBe(contents[index].length);
      expect(ref.metadata.sha256).toBe(createHash('sha256').update(contents[index]).digest('hex'));
    }
    expect((await referenceImages([...paths].reverse())).map(ref => ref.metadata.sha256)).toEqual(refs.map(ref => ref.metadata.sha256).reverse());
    await writeFile(paths[0], 'changed');
    expect((await referenceImages(paths))[0].metadata.sha256).not.toBe(refs[0].metadata.sha256);
    await expect(referenceImages([join(directory, 'movie.mp4')])).rejects.toThrow('PNG or JPEG');
  } finally { await rm(directory, { recursive: true, force: true }); }
});
