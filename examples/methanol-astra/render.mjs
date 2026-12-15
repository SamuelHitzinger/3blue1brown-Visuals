// Native animlib export host. Scene code, geometry, timing and rendering remain in animlib.
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {create, globals} from '../../output/methanol-astra/vendor/node_modules/webgpu/index.js';
import {CanvasRenderer} from '../../output/methanol-astra/vendor/shared/animlib/dist/renderer.js';
import {SceneSequence} from '../../output/methanol-astra/vendor/shared/animlib/dist/sequence.js';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../..');
const argv=process.argv.slice(2);
const debug=argv.includes('--debug');
if(debug){process.on('exit',code=>console.error('NODE EXIT',code));process.on('uncaughtExceptionMonitor',e=>console.error('UNCAUGHT',e));}
const arg=(name,fallback)=>argv.includes(name)?argv[argv.indexOf(name)+1]:fallback;
const manifestPath=path.resolve(arg('--manifest',path.join(here,'generated/manifest.json')));
const manifestData=JSON.parse(await readFile(manifestPath,'utf8'));
const manifest=Array.isArray(manifestData)?manifestData:manifestData.scenes;
const sceneNumber=arg('--scene',null);
const selected=sceneNumber===null?manifest.map((_,i)=>i):[Number(sceneNumber)-1];
if(selected.some(i=>!Number.isInteger(i)||i<0||i>=manifest.length))throw Error('--scene is a valid one-based scene number');
const prefix=manifest.slice(0,Math.max(...selected)+1);
const width=Number(arg('--width','1920')),height=Number(arg('--height','1080')),fps=30;
const out=path.resolve(arg('--out',path.join(root,'output/methanol-astra')));
const preview=argv.includes('--preview');
const sha=data=>createHash('sha256').update(data).digest('hex');
const writeJSON=async(file,value)=>writeFile(file,JSON.stringify(value,null,2));
const sources=await Promise.all(prefix.map(async entry=>({id:entry.id,source:await readFile(path.resolve(path.dirname(manifestPath),entry.file),'utf8')})));
const errors=[];
Object.assign(globalThis,globals);
globalThis.ResizeObserver=class{observe(){}disconnect(){}};
globalThis.devicePixelRatio=1;
const gpu=create(['backend=d3d12']);
// Dawn's lifetime follows its create() result. Keep a strong host reference
// throughout asynchronous readback, including allocation-heavy sphere frames.
globalThis.__methanolNativeGpu=gpu;
const hostKeepAlive=setInterval(()=>{},1000);
const adapter=await gpu.requestAdapter();
if(!adapter)throw Error('No native D3D12 WebGPU adapter');
const device=await adapter.requestDevice();
const format=gpu.getPreferredCanvasFormat();
device.addEventListener('uncapturederror',e=>errors.push(e.error.message));
const texture=device.createTexture({size:[width,height],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
const context={configure(){},unconfigure(){},getCurrentTexture(){return texture;}};
const canvas={width,height,style:{},getBoundingClientRect:()=>({width,height}),getContext:()=>context,addEventListener(){},removeEventListener(){}};
Object.defineProperty(globalThis,'navigator',{value:{gpu:{requestAdapter:async()=>({requestDevice:async()=>device}),getPreferredCanvasFormat:()=>format}},configurable:true});
const renderer=new CanvasRenderer(canvas);
renderer.onError=e=>errors.push(e.message);
const sequence=new SceneSequence({executionLimitMs:20000,prepare:scenes=>renderer.prepare(scenes)});
const result=await sequence.submit({type:'load',scenes:sources});
if(!result.ok)throw Error(JSON.stringify(result));
const pitch=Math.ceil(width*4/256)*256;
const buffer=device.createBuffer({size:pitch*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
async function pixels(index,time){
  renderer.render(sequence.frame(index,time),sequence.compiled[index].options);
  const command=device.createCommandEncoder();
  command.copyTextureToBuffer({texture},{buffer,bytesPerRow:pitch,rowsPerImage:height},[width,height]);
  device.queue.submit([command.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);
  const mapped=new Uint8Array(buffer.getMappedRange());
  const rgba=Buffer.alloc(width*height*4);
  for(let y=0;y<height;y++)rgba.set(mapped.subarray(y*pitch,y*pitch+width*4),y*width*4);
  buffer.unmap();
  if(format==='bgra8unorm')for(let i=0;i<rgba.length;i+=4){const r=rgba[i];rgba[i]=rgba[i+2];rgba[i+2]=r;}
  if(errors.length)throw Error(errors.join('\n'));
  return rgba;
}
function png(rgba){
  const crc=data=>{let c=0xffffffff;for(const b of data){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
  const chunk=(kind,data)=>{const type=Buffer.from(kind),size=Buffer.alloc(4),check=Buffer.alloc(4);size.writeUInt32BE(data.length);check.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([size,type,data,check]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const rows=Buffer.alloc(height*(width*4+1));
  for(let y=0;y<height;y++)rows.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
function differences(a,b,prefix='',found=[]){
  if(typeof a==='number'&&typeof b==='number'){
    if(Math.abs(a-b)>1e-7)found.push({path:prefix,before:a,after:b});
  }else if(a&&b&&typeof a==='object'&&typeof b==='object'){
    for(const key of new Set([...Object.keys(a),...Object.keys(b)]))differences(a[key],b[key],`${prefix}/${key}`,found);
  }else if(a!==b)found.push({path:prefix,before:a,after:b});
  return found;
}
const boundaries=[];
for(let i=1;i<sequence.compiled.length;i++){
  const previous=sequence.frame(i-1,sequence.compiled[i-1].duration),current=sequence.frame(i,0);
  const incoming=new Map(current.elements.map(e=>[e.id,e]));
  const diff=[];
  for(const element of previous.elements.filter(e=>e.persistent))differences(element,incoming.get(element.id),element.id,diff);
  differences(previous.camera,current.camera,'camera',diff);
  differences(previous.views??[],current.views??[],'views',diff);
  boundaries.push({from:prefix[i-1].id,to:prefix[i].id,tolerance:1e-7,persistent_objects:previous.elements.filter(e=>e.persistent).length,equivalent:diff.length===0,difference_count:diff.length,differences:diff.slice(0,40)});
}
await mkdir(out,{recursive:true});
await writeJSON(path.join(out,'boundary-verification.json'),{source_hashes:sources.map(s=>({id:s.id,sha256:sha(s.source)})),boundaries,status:boundaries.every(b=>b.equivalent)?'passed':'revise'});
const reports=[];
for(const index of selected){
  const entry=prefix[index],scene=sequence.compiled[index],duration=scene.duration;
  if(entry.duration!==undefined&&Math.abs(duration-entry.duration)>1e-7)throw Error(`${entry.id} duration ${duration} differs from expected ${entry.duration}`);
  const frames=Math.round(duration*fps);
  if(Math.abs(frames/fps-duration)>1e-7)throw Error('Duration must fit an integer count of 30fps frames');
  const target=path.join(out,'scenes',entry.id),review=path.join(target,'review');
  await mkdir(review,{recursive:true});
  const initial=sequence.frame(index,0),endpoint=sequence.frame(index,duration);
  await writeJSON(path.join(target,'initial-state.json'),initial);
  await writeJSON(path.join(target,'endpoint-state.json'),endpoint);
  await writeFile(path.join(target,'initial.png'),png(await pixels(index,0)));
  await writeFile(path.join(target,'endpoint.png'),png(await pixels(index,duration)));
  const timeArg=arg('--times',null);
  const times=timeArg?timeArg.split(',').map(Number):(entry.reviewTimes??[0,Math.min(1,duration),duration/4,duration/2,3*duration/4,Math.max(0,duration-1/fps),duration]);
  for(const time of [...new Set(times)]){
    if(!Number.isFinite(time)||time<0||time>duration+1e-7)throw Error(`Invalid sample ${time}`);
    await writeFile(path.join(review,`frame-${time.toFixed(3)}.png`),png(await pixels(index,time)));
  }
  const testTime=Math.min(duration/2,3.5),firstState=JSON.stringify(sequence.frame(index,testTime)),first=await pixels(index,testTime);
  await pixels(index,duration);
  const secondState=JSON.stringify(sequence.frame(index,testTime)),second=await pixels(index,testTime);
  let seekDelta=0,seekMax=0,seekChanged=0;
  for(let i=0;i<first.length;i++){const delta=Math.abs(first[i]-second[i]);seekDelta+=delta;seekMax=Math.max(seekMax,delta);if(delta)seekChanged++;}
  // Native state must be exact. At 4x MSAA boundaries, allow only a tiny
  // raster footprint: at most 48 channel samples, at most one coverage step.
  const seek={time:testTime,state_equal:firstState===secondState,pixels_exact:first.equals(second),mean_abs_channel_delta:seekDelta/first.length,max_delta:seekMax,changed_channels:seekChanged,total_channels:first.length,max_allowed_channel_delta:64,max_allowed_changed_channels:48,max_allowed_mean_delta:0.001};
  const seekPassed=seek.state_equal&&seekMax<=64&&seekChanged<=48&&seek.mean_abs_channel_delta<0.001;
  if(!first.equals(second)){
    await writeFile(path.join(target,'seek-first.png'),png(first));
    await writeFile(path.join(target,'seek-second.png'),png(second));
  }
  await writeJSON(path.join(target,'seek-diagnostic.json'),{...seek,first_state_sha256:sha(firstState),second_state_sha256:sha(secondState),passed:seekPassed});
  if(!seekPassed)throw Error(`Seek state or raster tolerance failed in ${entry.id}; see seek-diagnostic.json`);
  const report={id:entry.id,source_sha256:sha(sources[index].source),dependency_sources:sources.slice(0,index).map(s=>({id:s.id,sha256:sha(s.source)})),library:'3yellow3white/shared/animlib',branch:'amilibsam',commit:'9acab7cf13327071d871ed1c46d464e3bcf4b8b0',backend:'Native Dawn WebGPU / D3D12',adapter:adapter.info,renderer:'Unmodified CanvasRenderer',duration,width,height,fps,frames,audio:false,tracks:scene.tracks.length,deterministic_state_seek:seek.state_equal,raster_seek:seek,gpu_errors:errors,initial_state_sha256:sha(JSON.stringify(initial)),endpoint_state_sha256:sha(JSON.stringify(endpoint)),sample_times:times,preview_only:preview};
  console.log(JSON.stringify({scene:entry.id,duration,tracks:scene.tracks.length,preview}));
  if(!preview){
    const film=path.join(target,'film.mp4');
    const ffmpeg=path.join(root,'.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe');
    const frameDir=path.join(target,'native-frames');
    await mkdir(frameDir,{recursive:true});
    for(let frame=0;frame<frames;frame++){
      if(debug)console.error('FRAME START',frame);
      const bytes=await pixels(index,frame/fps);
      if(debug)console.error('FRAME READBACK',frame);
      await writeFile(path.join(frameDir,`frame-${String(frame).padStart(6,'0')}.png`),png(bytes));
      if(frame%150===0)console.log(`${entry.id}: ${frame}/${frames}`);
    }
    const proc=spawn(ffmpeg,['-y','-filter_threads','1','-framerate',String(fps),'-i',path.join(frameDir,'frame-%06d.png'),'-frames:v',String(frames),'-an','-c:v','libx264','-threads','2','-crf','17','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',film],{stdio:['ignore','ignore','pipe'],windowsHide:true});
    let stderr='';proc.stderr.on('data',b=>{stderr+=b;if(debug)console.error(String(b));});
    const [code]=await once(proc,'close');
    if(code!==0)throw Error(stderr);
    report.export_path='Native WebGPU PNG frame sequence, then separate FFmpeg encoding';
    report.film_sha256=sha(await readFile(film));
  }
  await writeJSON(path.join(target,preview?'preview-report.json':'render-report.json'),report);
  reports.push(report);
}
buffer.destroy();texture.destroy();renderer.dispose();sequence.dispose();device.destroy();
clearInterval(hostKeepAlive);delete globalThis.__methanolNativeGpu;
console.log(JSON.stringify({status:boundaries.every(b=>b.equivalent)?'passed':'boundary-revision-needed',reports:reports.map(r=>({id:r.id,frames:r.frames,duration:r.duration}))}));
process.exit(boundaries.every(b=>b.equivalent)?0:2);
