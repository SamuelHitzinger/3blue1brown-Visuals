// Offscreen host for the unmodified library renderer, following its native GPU test.
// Native geometry, shader, 4x MSAA, timeline, and MathJax all come from main.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {create,globals} from '../../output/euler-animlib-0030-0100/vendor/node_modules/webgpu/index.js';
import {CanvasRenderer} from '../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/renderer.js';
import {SceneSequence} from '../../output/euler-animlib-0030-0100/vendor/frontend/animlib/dist/sequence.js';
const proof=process.argv.includes('--proof');
const out=new URL(proof?'../../output/sine-retry/proof/':'../../output/sine-retry/',import.meta.url);
const width=1280,height=720,errors=[];
Object.assign(globalThis,globals);
globalThis.ResizeObserver=class{observe(){}disconnect(){}};
globalThis.devicePixelRatio=1;
const gpu=create(['backend=d3d12']);
const adapter=await gpu.requestAdapter();
if(!adapter)throw Error('No native D3D12 WebGPU adapter.');
const device=await adapter.requestDevice();
const format=gpu.getPreferredCanvasFormat();
device.addEventListener('uncapturederror',e=>errors.push(e.error.message));
const texture=device.createTexture({size:[width,height],format,usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
const context={configure(){},unconfigure(){},getCurrentTexture(){return texture;}};
const canvas={width,height,style:{},getBoundingClientRect:()=>({width,height}),getContext:()=>context,addEventListener(){},removeEventListener(){}};
Object.defineProperty(globalThis,'navigator',{value:{gpu:{requestAdapter:async()=>({requestDevice:async()=>device}),getPreferredCanvasFormat:()=>format}},configurable:true});
const renderer=new CanvasRenderer(canvas);renderer.onError=e=>errors.push(e.message);
const sequence=new SceneSequence({executionLimitMs:10000,prepare:scenes=>renderer.prepare(scenes)});
const source=await readFile(new URL(proof?'proof.js':'scene.js',import.meta.url),'utf8');
const result=await sequence.submit({type:'load',scenes:[{id:'sine-retry',source}]});
if(!result.ok)throw Error(JSON.stringify(result));
const scene=sequence.compiled[0];
console.log(JSON.stringify({adapter:adapter.info,format,duration:scene.duration,tracks:scene.tracks.length}));
const duration=proof?8:30, frames=duration*30; if(Math.abs(scene.duration-duration)>1e-8)throw Error('Duration must be 30 seconds.');
const bytesPerRow=width*4;
const buffer=device.createBuffer({size:bytesPerRow*height,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
async function pixels(time){
  renderer.render(sequence.frame(0,time),scene.options);
  const command=device.createCommandEncoder();command.copyTextureToBuffer({texture},{buffer,bytesPerRow,rowsPerImage:height},[width,height]);device.queue.submit([command.finish()]);
  await buffer.mapAsync(GPUMapMode.READ);const rgba=Buffer.from(new Uint8Array(buffer.getMappedRange()));buffer.unmap();
  if(format==='bgra8unorm')for(let i=0;i<rgba.length;i+=4){const r=rgba[i];rgba[i]=rgba[i+2];rgba[i+2]=r;}
  if(errors.length)throw Error(errors.join('\n'));return rgba;
}
function png(rgba){
  const crc=data=>{let c=0xffffffff;for(const b of data){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;};
  const chunk=(kind,data)=>{const type=Buffer.from(kind),size=Buffer.alloc(4),check=Buffer.alloc(4);size.writeUInt32BE(data.length);check.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([size,type,data,check]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const rows=Buffer.alloc(height*(width*4+1));for(let y=0;y<height;y++)rows.set(rgba.subarray(y*width*4,(y+1)*width*4),y*(width*4+1)+1);
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]);
}
await mkdir(new URL('review/',out),{recursive:true});
const sampleTimes=proof?[0,2,2.5,3,3.5,4,4.5,5.2,7.9]:[0,3,5.2,7.9,9,11,14,16,18,20,23,26,29.9];
for(const t of sampleTimes)await writeFile(new URL(`review/frame-${t.toFixed(1)}.png`,out),png(await pixels(t)));
const first=await pixels(3.5);await pixels(duration-.1);const repeated=await pixels(3.5);
if(!first.equals(repeated))throw Error('Deterministic seeking failed');
const report={library:'3yellow3white/frontend/animlib',branch:'main',commit:'c842afa84838a72fd2f8a3acfe8b5d5db2789f97',backend:'Native Dawn WebGPU / D3D12',renderer:'Unmodified CanvasRenderer from main',duration:scene.duration,width,height,fps:30,frames,audio:false,deterministic_seek:true,gpu_errors:errors,source_sha256:createHash('sha256').update(source).digest('hex'),sampleTimes};
if(!process.argv.includes('--preview')){
  const ffmpeg=fileURLToPath(new URL('../../.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v7.1.exe',import.meta.url));
  const proc=spawn(ffmpeg,['-y','-f','rawvideo','-pixel_format','rgba','-video_size',`${width}x${height}`,'-framerate','30','-i','pipe:0','-an','-c:v','libx264','-crf','17','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',fileURLToPath(new URL('film.mp4',out))],{stdio:['pipe','ignore','pipe'],windowsHide:true});
  let stderr='';proc.stderr.on('data',b=>{stderr+=b;});const completed=once(proc,'close');
  for(let i=0;i<frames;i++){const rgba=await pixels(i/30);if(!proc.stdin.write(rgba))await once(proc.stdin,'drain');if(i%150===0)console.log('Rendered frame',i,'/',frames);}
  proc.stdin.end();const [code]=await completed;if(code!==0)throw Error(stderr);
  report.film_sha256=createHash('sha256').update(await readFile(new URL('film.mp4',out))).digest('hex');
}
await writeFile(new URL('render-report.json',out),JSON.stringify(report,null,2));
buffer.destroy();texture.destroy();renderer.dispose();sequence.dispose();device.destroy();
console.log('Done.');process.exit(0);

