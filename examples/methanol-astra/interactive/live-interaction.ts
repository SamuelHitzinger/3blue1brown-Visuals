import { rotate } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/geometry.js';
import type { Frame, Vec3, CameraState, ElementState } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/types.js';
import type { Player } from '../../../output/methanol-interactive/vendor/shared/animlib/dist/player.js';

export const add = (a: Vec3, b: Vec3): Vec3 => a.map((v,i)=>v+b[i]) as Vec3;
export const sub = (a: Vec3, b: Vec3): Vec3 => a.map((v,i)=>v-b[i]) as Vec3;
export const mul = (a: Vec3, k: number): Vec3 => a.map(v=>v*k) as Vec3;
export const dot = (a: Vec3,b: Vec3) => a.reduce((sum,v,i)=>sum+v*b[i],0);
export const length = (a: Vec3) => Math.hypot(...a);
const unit = (a: Vec3): Vec3 => mul(a,1/(length(a)||1));
const cross = (a: Vec3,b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
type Spring = { offset: Vec3; velocity: Vec3; held?: Vec3 };
export function pointerRay(x: number,y: number,camera: CameraState,width: number,height: number) {
  const nx=(x-width/2)*camera.height/height, ny=(height/2-y)*camera.height/height;
  const p=camera.perspective;
  return { origin:add(camera.target,rotate([nx*(1-p),ny*(1-p),camera.distance],[camera.pitch,camera.yaw,0])),
    direction:unit(rotate([nx*p,ny*p,-camera.distance],[camera.pitch,camera.yaw,0])) };
}
export function sphereHit(origin: Vec3,direction: Vec3,center: Vec3,radius: number): number | null {
  const v=sub(origin,center), b=dot(v,direction), c=dot(v,v)-radius*radius, discriminant=b*b-c;
  if(discriminant<0)return null;
  const near=-b-Math.sqrt(discriminant), far=-b+Math.sqrt(discriminant);
  return near>=0?near:far>=0?far:null;
}
function currentPoints(e: ElementState): Vec3[] {
  if(e.morph?.from.points && e.morph.to.points) {
    return e.morph.from.points.map((p,i)=>p.map((v,j)=>v+(e.morph!.to.points![i][j]-v)*e.morph!.progress) as Vec3);
  }
  return (e.geometry.points ?? []).map(p => [p[0], p[1], p[2] ?? 0]);
}
export class MolecularInteraction {
  private springs=new Map<string,Spring>();
  private targets=new Map<string,Vec3>();
  private player?: Player;
  private canvas?: HTMLCanvasElement;
  private drag?: { pointer: number; kind:'atom'|'pan'; atom?:string; x:number;y:number; plane:Vec3; normal:Vec3; grab:Vec3 };
  private raf?:number;
  private previousTime=0;
  backgroundMode:'rotate'|'pan'='rotate';
  constructor(private changed: (message:string)=>void) {}
  attach(player:Player,canvas:HTMLCanvasElement) {
    this.player=player;
    if(this.canvas===canvas)return;
    if(this.canvas)this.unbind(this.canvas);
    this.canvas=canvas;
    canvas.addEventListener('pointerdown',this.down,true);
    canvas.addEventListener('pointermove',this.move,true);
    canvas.addEventListener('pointerup',this.up,true);
    canvas.addEventListener('pointercancel',this.up,true);
    canvas.addEventListener('lostpointercapture',this.up,true);
    canvas.addEventListener('contextmenu',this.context);
  }
  private unbind(canvas:HTMLCanvasElement) {
    canvas.removeEventListener('pointerdown',this.down,true);canvas.removeEventListener('pointermove',this.move,true);
    canvas.removeEventListener('pointerup',this.up,true);canvas.removeEventListener('pointercancel',this.up,true);
    canvas.removeEventListener('lostpointercapture',this.up,true);canvas.removeEventListener('contextmenu',this.context);
  }
  private context=(event:Event)=>event.preventDefault();
  private local(event:PointerEvent) {
    const rect=this.canvas!.getBoundingClientRect();
    const view=this.player!.getInteractionSnapshot()!;
    return {x:(event.clientX-rect.left)*view.viewport.width/rect.width,
      y:(event.clientY-rect.top)*view.viewport.height/rect.height,view};
  }
  private down=(event:PointerEvent)=> {
    if(this.drag||![0,1,2].includes(event.button)||!this.player?.getInteractionSnapshot())return;
    const {x,y,view}=this.local(event), ray=pointerRay(x,y,view.camera,view.viewport.width,view.viewport.height);
    let picked:ElementState|undefined, nearest=Infinity;
    if(event.button===0&&!event.shiftKey)for(const atom of view.frame.elements) {
      if(!atom.id.startsWith('atom-')||atom.geometry.kind!=='sphere'||atom.opacity<.15)continue;
      const distance=sphereHit(ray.origin,ray.direction,atom.position,(atom.geometry.radius??1)*atom.scale);
      if(distance!==null&&distance<nearest){nearest=distance;picked=atom;}
    }
    if(!picked&&this.backgroundMode==='rotate'&&!event.shiftKey&&event.button===0)return;
    event.preventDefault();event.stopImmediatePropagation();
    const plane=picked?.position??view.camera.target, normal=rotate([0,0,1],[view.camera.pitch,view.camera.yaw,0]);
    const t=dot(sub(plane,ray.origin),normal)/dot(ray.direction,normal);
    const hit=add(ray.origin,mul(ray.direction,t));
    this.drag={pointer:event.pointerId,kind:picked?'atom':'pan',atom:picked?.id,x:event.clientX,y:event.clientY,plane:[...plane],normal,grab:sub(plane,hit)};
    if(picked){
      const spring=this.springs.get(picked.id)??{offset:[0,0,0],velocity:[0,0,0]};
      spring.held=[...picked.position];spring.velocity=[0,0,0];this.springs.set(picked.id,spring);
      this.changed(`Holding ${picked.id.slice(5)} · timeline continues`);this.wake();
    }else this.changed('Panning view · timeline continues');
    this.canvas!.setPointerCapture(event.pointerId);
  };
  private move=(event:PointerEvent)=> {
    if(!this.drag||event.pointerId!==this.drag.pointer)return;
    event.preventDefault();event.stopImmediatePropagation();
    const {x,y,view}=this.local(event);
    if(this.drag.kind==='atom') {
      const ray=pointerRay(x,y,view.camera,view.viewport.width,view.viewport.height);
      const denominator=dot(ray.direction,this.drag.normal);
      if(Math.abs(denominator)>1e-6){
        const t=dot(sub(this.drag.plane,ray.origin),this.drag.normal)/denominator;
        const target=add(add(ray.origin,mul(ray.direction,t)),this.drag.grab);
        const spring=this.springs.get(this.drag.atom!)!;
        spring.held=target;spring.velocity=[0,0,0];
      }
      this.player!.invalidateFrame();
    }else{
      const rect=this.canvas!.getBoundingClientRect(), scale=view.camera.height/rect.height;
      const delta=rotate([(event.clientX-this.drag.x)*scale,-(event.clientY-this.drag.y)*scale,0],[view.camera.pitch,view.camera.yaw,0]);
      this.player!.setPan(sub(this.player!.getPan(),delta));
    }
    this.drag.x=event.clientX;this.drag.y=event.clientY;
  };
  private up=(event:PointerEvent)=> {
    if(!this.drag||event.pointerId!==this.drag.pointer)return;
    event.stopImmediatePropagation();
    const active=this.drag;this.drag=undefined;
    if(active.atom){const spring=this.springs.get(active.atom);if(spring)delete spring.held;this.wake();}
    if(this.canvas?.hasPointerCapture(active.pointer))this.canvas.releasePointerCapture(active.pointer);
    this.changed(active.atom?'Released · springing toward animated shape':'View moved');
  };
  private wake() {
    if(this.raf!==undefined)return;
    this.previousTime=performance.now();
    const tick=(now:number)=>{
      this.raf=undefined;
      const dt=Math.min(.04,Math.max(0,(now-this.previousTime)/1000));this.previousTime=now;
      for(const [id,spring] of this.springs)if(!spring.held){
        const steps=Math.max(1,Math.ceil(dt*120)), h=dt/steps;
        for(let step=0;step<steps;step++)for(let axis=0;axis<3;axis++){
          spring.velocity[axis]+=(-65*spring.offset[axis]-9*spring.velocity[axis])*h;
          spring.offset[axis]+=spring.velocity[axis]*h;
        }
        if(length(spring.offset)<.001&&length(spring.velocity)<.008)this.springs.delete(id);
      }
      if(this.player?.getState().status!=='playing')this.player?.invalidateFrame();
      if(this.springs.size)this.raf=requestAnimationFrame(tick);
      else this.changed('Drag atoms to stretch · release to spring back');
    };
    this.raf=requestAnimationFrame(tick);
  }
  transform=(frame:Frame):Frame=>{
    this.targets.clear();
    const atoms=new Map<string,ElementState>();
    for(const e of frame.elements)if(e.id.startsWith('atom-')&&e.geometry.kind==='sphere'){
      this.targets.set(e.id,[...e.position]);atoms.set(e.id.slice(5),e);
    }
    const offsets=new Map<string,Vec3>();
    for(const [id,spring] of this.springs){
      const target=this.targets.get(id);if(!target){this.springs.delete(id);continue;}
      if(spring.held)spring.offset=sub(spring.held,target);
      offsets.set(id.slice(5),spring.offset);
    }
    if(!offsets.size)return frame;
    return {...frame,elements:frame.elements.map(e=>{
      if(e.id.startsWith('atom-')||e.id.startsWith('label-')){
        const offset=offsets.get(e.id.slice(e.id.indexOf('-')+1));return offset?{...e,position:add(e.position,offset)}:e;
      }
      const parts=e.id.split('__');
      if(parts[0]!=='bond'||!atoms.has(parts[1])||!atoms.has(parts[2])||(!offsets.has(parts[1])&&!offsets.has(parts[2])))return e;
      const a=atoms.get(parts[1])!,b=atoms.get(parts[2])!,oldDirection=unit(sub(b.position,a.position));
      const aNew=add(a.position,offsets.get(parts[1])??[0,0,0]),bNew=add(b.position,offsets.get(parts[2])??[0,0,0]);
      const direction=unit(sub(bNew,aNew)), points=currentPoints(e);
      const mid=points.length>=2?mul(add(points[0],points[points.length-1]),.5):mul(add(a.position,b.position),.5);
      const local=sub(mid,mul(add(a.position,b.position),.5));
      const sideOld=sub(local,mul(oldDirection,dot(local,oldDirection))), spacing=length(sideOld);
      let side=sub(sideOld,mul(direction,dot(sideOld,direction)));
      if(length(side)<1e-8)side=cross(direction,Math.abs(direction[2])<.9?[0,0,1]:[0,1,0]);
      const shift=mul(unit(side),spacing), ra=(a.geometry.radius??1)*a.scale,rb=(b.geometry.radius??1)*b.scale;
      const from=add(add(aNew,shift),mul(direction,Math.sqrt(Math.max(0,ra*ra-spacing*spacing))));
      const to=add(add(bNew,shift),mul(direction,-Math.sqrt(Math.max(0,rb*rb-spacing*spacing))));
      return {...e,position:[0,0,0] as Vec3,rotation:[0,0,0] as Vec3,scale:1,morph:undefined,
        opacity:length(sub(bNew,aNew))<ra+rb?0:e.opacity,geometry:{...e.geometry,kind:'line' as const,points:[from,to]}};
    })};
  };
  clear() {
    if(this.drag&&this.canvas?.hasPointerCapture(this.drag.pointer))this.canvas.releasePointerCapture(this.drag.pointer);
    this.drag=undefined;this.springs.clear();
    if(this.raf!==undefined)cancelAnimationFrame(this.raf);this.raf=undefined;
    this.changed('Drag atoms to stretch · release to spring back');this.player?.invalidateFrame();
  }
  debug() {return {heldAtom:this.drag?.atom??null,pan:this.player?.getPan(),springs:[...this.springs].map(([id,s])=>({id,offset:[...s.offset],velocity:[...s.velocity],held:Boolean(s.held)}))};}
  dispose(){this.clear();if(this.canvas)this.unbind(this.canvas);}
}
