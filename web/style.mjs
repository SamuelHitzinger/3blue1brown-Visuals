const palette = {primary:'#7ea8ff',secondary:'#47d7c8',emphasis:'#ffac66',tertiary:'#c7a0ff',neutral:'#f0f2f8'};
export const STYLE_PRESETS = {
  classic:{background:'#ffffff',foreground:'#222222',presentation:false,texture:null,palette:{...palette,neutral:'#333333'}},
  midnight:{background:'#080d18',foreground:'#f0f2f8',presentation:true,texture:null,palette},
  ink:{background:'#101010',foreground:'#f3f1e9',presentation:true,texture:null,palette},
  paper:{background:'#f5f0e6',foreground:'#263243',presentation:true,texture:null,palette:{primary:'#315ca8',secondary:'#087f78',emphasis:'#a84b15',tertiary:'#7350a3',neutral:'#263243'}},
  space:{background:'#070b16',foreground:'#f0f2f8',presentation:true,texture:'stars',palette}
};
const hex = /^#[\da-f]{6}$/i;
// beta3d's final copy pass writes linear background channels directly. Compensate
// the Color constructor's sRGB conversion so supplied hex matches exported pixels.
const background3d = color => '#'+[1,3,5].map(i=>{
  const n=parseInt(color.slice(i,i+2),16)/255;
  return Math.round(255*(n<=.0031308?12.92*n:1.055*Math.pow(n,1/2.4)-.055)).toString(16).padStart(2,'0');
}).join('');
export function resolveStyle(input={}, previous) {
  if(!input || typeof input!=='object' || Array.isArray(input))throw Error('Style must be an object.');
  const name=input.preset ?? previous?.preset ?? 'midnight';
  if(!Object.hasOwn(STYLE_PRESETS,name))throw Error('Unknown style preset.');
  const base=input.preset!==undefined || !previous ? {...STYLE_PRESETS[name],preset:name,imageDataUrl:null} : previous;
  const s={...structuredClone(base),...Object.fromEntries(['background','foreground','presentation','texture','imageDataUrl'].filter(k=>Object.hasOwn(input,k)).map(k=>[k,input[k]])),preset:name};
  for(const key of ['background','foreground'])if(typeof s[key]!=='string'||!hex.test(s[key]))throw Error('Style color must use #RRGGBB.');
  if(typeof s.presentation!=='boolean')throw Error('presentation must be boolean.');
  if(![null,'stars'].includes(s.texture))throw Error('texture must be null or stars.');
  if(s.imageDataUrl!==null && (typeof s.imageDataUrl!=='string'||!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s.imageDataUrl)||s.imageDataUrl.length>14*1024*1024))throw Error('Invalid raster backdrop (PNG/JPEG/WebP, max 10 MiB).');
  if(s.imageDataUrl)s.texture=null;
  // Preset palettes are fixed roles. Never silently recolor existing geometry.
  s.palette=structuredClone(STYLE_PRESETS[name].palette);
  return s;
}
function stars(background) {
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d');c.fillStyle=background;c.fillRect(0,0,1024,512);
  let seed=8319;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<220;i++){const x=random()*1024,y=random()*512,r=.3+random()*.8;c.fillStyle=`rgba(190,210,242,${.12+random()*.35})`;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
  return canvas;
}
async function decode(data) {
  return new Promise((resolve,reject)=>{
    const image=new Image(), timer=setTimeout(()=>reject(Error('Backdrop decode timed out.')),4000);
    image.onload=()=>{clearTimeout(timer);image.naturalWidth*image.naturalHeight>16777216?reject(Error('Backdrop exceeds 16 megapixels.')):resolve(image);};
    image.onerror=()=>{clearTimeout(timer);reject(Error('Backdrop image could not decode.'));};image.src=data;
  });
}
export function createStyleController(calculator,{onTheme=()=>{}}={}) {
  let current=null, cached=null, cacheKey=null, pending=Promise.resolve(), lastError=null;
  const originalUpdates=new WeakMap();
  const encodedImages=new WeakMap();
  const layer=()=>calculator.controller?.getGrapher3d?.()?.webglLayer;
  function attachBackdrop(target) {
    if(!target || typeof target.updateBackgroundColor!=='function')return;
    if(!originalUpdates.has(target)) {
      const original=target.updateBackgroundColor;originalUpdates.set(target,original);
      target.updateBackgroundColor=function(){original.call(this);if(cached)this.scene.background=null;};
    }
    target.updateBackgroundColor();
  }
  const summary=()=>current?{preset:current.preset,background:current.background,foreground:current.foreground,presentation:current.presentation,texture:current.texture,image:!!current.imageDataUrl,palette:current.palette,lastError}:null;
  function bind() {
    if(!current)return;
    calculator.updateSettings({backgroundColor:current.background,textColor:current.foreground,invertedColors:false,
      colors:Object.fromEntries(Object.entries(current.palette).map(([k,v])=>[k.toUpperCase(),v])),
      expressions:!current.presentation,settingsMenu:!current.presentation,zoomButtons:!current.presentation,keypad:!current.presentation,border:false});
    if(calculator.getState().graph?.threeDMode && calculator.controller?.dispatch) {
      const beta=calculator.controller.getGraphSettings?.().config?.beta3d;
      calculator.controller.dispatch({type:'set-graph-settings',backgroundColor3d:beta===false?current.background:background3d(current.background)});
    }
    if(cached)attachBackdrop(layer());
    const canvas=layer()?.canvas;
    if(canvas?.style){
      if(cached&&!current.imageDataUrl&&!encodedImages.has(cached))encodedImages.set(cached,cached.toDataURL('image/png'));
      canvas.style.backgroundColor=current.background;canvas.style.backgroundImage=cached?`url("${current.imageDataUrl || encodedImages.get(cached)}")`:'';canvas.style.backgroundSize='100% 100%';
    }
    calculator.controller?.requestRedrawGraph?.();
    onTheme(summary());
  }
  async function apply(input) {
    const next=resolveStyle(input,current);
    const key=next.imageDataUrl || (next.texture?`${next.texture}:${next.background}`:null);
    let texture=key===cacheKey?cached:null;
    if(key&&!texture) {
      const l=layer();
      if(!l?.scene || typeof l.updateBackgroundColor!=='function' || calculator.getState().graph?.threeDMode!==true)throw Error('Image/texture backdrop requires compatible 3D renderer.');
      const source=next.imageDataUrl?await decode(next.imageDataUrl):stars(next.background);
      texture=source;
    }
    const old=cached, oldCurrent=current, oldKey=cacheKey;
    current=next;cached=texture;cacheKey=key;
    try{bind();}catch(e){current=oldCurrent;cached=old;cacheKey=oldKey;bind();throw e;}
    lastError=null;return summary();
  }
  function restore(saved) {
    if(!saved&&!current)return;
    pending=apply(saved||{preset:'classic'}).catch(e=>{lastError=e.message;});
  }
  function screenshot3d(options) {
    if(!cached)return calculator.screenshot(options);
    // Mirror the native 3D screenshot path with transparent clearing, then
    // composite the same cached image used behind the live canvas.
    const source=layer(), grapher=calculator.controller.getGrapher3d();
    const canvas=document.createElement('canvas');canvas.width=options.width;canvas.height=options.height;
    const output=new source.constructor(canvas,calculator.controller);
    try {
      const rotation=new source.spinningWorld.matrix.constructor().setFromMatrix3(grapher.controls.worldRotation3D);
      output.spinningWorld.setRotationFromMatrix(rotation);
      attachBackdrop(output);output.redraw(grapher.graphSketches,grapher.__drawLayers);
      const composite=document.createElement('canvas');composite.width=canvas.width;composite.height=canvas.height;
      const ctx=composite.getContext('2d');ctx.fillStyle=current.background;ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(cached,0,0,canvas.width,canvas.height);ctx.drawImage(canvas,0,0);return composite.toDataURL('image/png');
    }finally{output.remove();}
  }
  async function composite2d(data) {
    if(!current)return data;
    const image=await decode(data),canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d');ctx.fillStyle=current.background;ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0);return canvas.toDataURL('image/png');
  }
  return {apply,restore,reapply:bind,screenshot3d,composite2d,ready:async()=>{await pending;if(lastError)throw Error(lastError);},snapshot:()=>current?structuredClone(current):null,summary,dispose:()=>{cached=null;cacheKey=null;}};
}
