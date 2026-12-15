// Shared authored domain helpers. Geometry/timeline/glyph rendering remain native animlib.
function makeAPI(s, inherited) {
 const C={bg:'#0F1117',text:'#ECEFF4',muted:'#6B7280',grid:'#2A3A55',R:'#58C4DD',v:'#FFFF00',e1:'#83C167',e2:'#FC6255',SR:'#5CD0B3',S:'#F0AC5F',RS:'#9A72AC'};
 const I=[1,0,0,1],R=[0,-1,1,0],S=[1,1,0,1],SR=[1,-1,1,0],RS=[0,-1,1,1],V=[1.5,.75];
 const ids=new Set(inherited), handles={}, records={}, xy=(x,y)=>[(x-960)/135,(540-y)/135], round=x=>Math.round(x*10000)/10000;
 const mul=(A,B)=>[A[0]*B[0]+A[1]*B[2],A[0]*B[1]+A[1]*B[3],A[2]*B[0]+A[3]*B[2],A[2]*B[1]+A[3]*B[3]];
 const mv=(A,v)=>[A[0]*v[0]+A[1]*v[1],A[2]*v[0]+A[3]*v[1]], lerp=(A,B,t)=>A.map((x,i)=>x+(B[i]-x)*t), rot=t=>[Math.cos(t),-Math.sin(t),Math.sin(t),Math.cos(t)], shear=k=>[1,k,0,1];
 let time=0;
 function get(id){if(!handles[id])handles[id]=s.previous.get(id);return handles[id];}
 function obj(id,kind,props){if(handles[id])return handles[id];if(ids.has(id))return get(id);const h=s[kind](id,props);handles[id]=h;ids.add(id);return h;}
 function F(id,tex,x,y,size=48,color=C.text,opacity=1){const h=obj(id,'latex',{tex,position:xy(x,y),fontSize:size/135,fill:color,stroke:'none',opacity});records[id]={x,y,tex,size};return h;}
 function line(id,a,b,color=C.text,width=2,opacity=1){return obj(id,'line',{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width/135,opacity});}
 function dot(id,p,color=C.text,r=6,opacity=1){return obj(id,'circle',{position:xy(...p),radius:r/135,fill:color,stroke:'none',opacity});}
 function path(id,points,color=C.text,width=2,opacity=1,closed=false,fill='none'){return obj(id,'path',{points:points.map(p=>xy(...p)),stroke:color,strokeWidth:width/135,opacity,closed,fill});}
 function arrow(id,a,b,color,width=6,opacity=1){return obj(id,'arrow',{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width/135,opacity});}
 const full={o:[630,560],unit:145,bounds:[60,90,1220,990]};
 const left={o:[335,570],unit:105,bounds:[65,180,600,940]};
 const right={o:[940,570],unit:105,bounds:[670,180,1205,940]};
 function pt(w,v){return[w.layout.o[0]+w.layout.unit*v[0],w.layout.o[1]-w.layout.unit*v[1]];}
 function clip(a,b,box){let t0=0,t1=1;const dx=b[0]-a[0],dy=b[1]-a[1];for(const[p,q]of[[-dx,a[0]-box[0]],[dx,box[2]-a[0]],[-dy,a[1]-box[1]],[dy,box[3]-a[1]]]){if(Math.abs(p)<1e-9){if(q<0)return null;}else{const r=q/p;if(p<0){if(r>t1)return null;t0=Math.max(t0,r);}else{if(r<t0)return null;t1=Math.min(t1,r);}}}return[[a[0]+dx*t0,a[1]+dy*t0],[a[0]+dx*t1,a[1]+dy*t1]];}
 function meshGrid(w,M,width=1.6,axes=false){const vertices=[],triangles=[];const ks=axes?[0]:[-5,-4,-3,-2,-1,0,1,2,3,4,5];for(const k of ks)for(const pair of[[[k,-9],[k,9]],[[-9,k],[9,k]]]){const ends=clip(pt(w,mv(M,pair[0])),pt(w,mv(M,pair[1])),w.layout.bounds);let ps;if(!ends){const p=w.layout.o;ps=[p,p,p,p];}else{const[a,b]=ends,d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,n=[-(b[1]-a[1])/d*width/2,(b[0]-a[0])/d*width/2];ps=[[a[0]+n[0],a[1]+n[1]],[b[0]+n[0],b[1]+n[1]],[b[0]-n[0],b[1]-n[1]],[a[0]-n[0],a[1]-n[1]]];}const i=vertices.length;vertices.push(...ps.map(p=>xy(...p).map(round)));triangles.push([i,i+1,i+2],[i,i+2,i+3]);}return{kind:'mesh',vertices,triangles};}
 function world(id,M=I,layout=full,opts={}){const w={id,M:[...M],layout:JSON.parse(JSON.stringify(layout)),vectorOpacity:opts.v===undefined?1:opts.v};w.grid=obj(id+'-grid','mesh',{...meshGrid(w,M),fill:opts.tint||C.grid,stroke:'none',opacity:opts.opacity===undefined?1:opts.opacity});w.ghost=obj(id+'-ghost','mesh',{...meshGrid(w,I,1),fill:C.muted,stroke:'none',opacity:.18});w.axes=obj(id+'-axes','mesh',{...meshGrid(w,M,2.3,true),fill:C.text,stroke:'none',opacity:.4});w.origin=dot(id+'-origin',layout.o,C.text,4.5);w.e1=arrow(id+'-e1',layout.o,pt(w,mv(M,[1,0])),C.e1);w.e2=arrow(id+'-e2',layout.o,pt(w,mv(M,[0,1])),C.e2);w.v=arrow(id+'-v',layout.o,pt(w,mv(M,V)),C.v,6,w.vectorOpacity);w.l1=F(id+'-l1','e_1',...labelPos(w,[1,0],M,1),40,C.e1);w.l2=F(id+'-l2','e_2',...labelPos(w,[0,1],M,2),40,C.e2);w.lv=F(id+'-lv','v',...labelPos(w,V,M,3),42,C.v,w.vectorOpacity);return w;}
 function labelPos(w,v,M,k){const p=pt(w,mv(M,v)),o=w.layout.o,d=[p[0]-o[0],p[1]-o[1]],len=Math.hypot(...d)||1;return[p[0]+d[0]/len*26+(k===2?-14:14),p[1]+d[1]/len*26+(k===1?15:-10)];}
 function pose(w,M,layout){if(layout)w.layout=JSON.parse(JSON.stringify(layout));const a=[w.grid.morphTo(meshGrid(w,M)),w.axes.morphTo(meshGrid(w,M,2.3,true))];for(const[h,v,l,k]of[[w.e1,[1,0],w.l1,1],[w.e2,[0,1],w.l2,2],[w.v,V,w.lv,3]]){a.push(h.morphTo({kind:'arrow',points:[xy(...w.layout.o),xy(...pt(w,mv(M,v)))]}),l.moveTo(xy(...labelPos(w,v,M,k))));}if(layout)a.push(w.ghost.morphTo(meshGrid(w,I,1)),w.origin.moveTo(xy(...w.layout.o)));w.M=[...M];return a;}
 function play(actions,duration=1,ease='smooth'){s.play(Array.isArray(actions)?actions.flat():actions,{duration,ease});time+=duration;}
 function until(t){if(t<time-1e-7)throw Error('Timeline backwards '+time+' -> '+t);s.wait(Math.max(0,t-time));time=t;}
 function motion(duration,fn,fps=30){const n=Math.round(duration*fps);for(let j=1;j<=n;j++){const t=j/n,e=t*t*t*(10-15*t+6*t*t);play(fn(e,t),duration/n,'linear');}}
 function transform(w,target,duration=2,kind='linear',extra){const from=[...w.M];motion(duration,(e,t)=>{let M=lerp(from,target,e);if(kind==='rotate')M=mul(rot(e*Math.PI/2),from);if(kind==='shear')M=mul(shear(e),from);return[...pose(w,M),...(extra?extra(e,t):[])];});}
 function fade(h,to,d=0.6){play(h.map? h.map(x=>x.animate({opacity:to})):h.animate({opacity:to}),d);}
 function all(w,includeGhost=true){return[w.grid,w.axes,w.e1,w.e2,w.v,w.l1,w.l2,w.lv,w.origin,...(includeGhost?[w.ghost]:[])];}
 function vfade(w,value,d=.6){fade([w.v,w.lv],value,d);w.vectorOpacity=value;}
 function remove(h){for(const x of(Array.isArray(h)?h:[h])){s.remove(x);ids.delete(x.id);delete handles[x.id];}}
 function pulse(h,color,d=.6){play(h.animate({stroke:color,scale:1.13}),d/2);play(h.animate({scale:1}),d/2);}
 function matrix(id,values,x,y,size=47,name='',nameColor=C.text,opacity=1){const dx=size,dy=size*.72;const h=[];h.push(line(id+'-lb1',[x-dx-45,y-dy-24],[x-dx-45,y+dy+24],nameColor,3,opacity),line(id+'-lb2',[x-dx-45,y-dy-24],[x-dx-33,y-dy-24],nameColor,3,opacity),line(id+'-lb3',[x-dx-45,y+dy+24],[x-dx-33,y+dy+24],nameColor,3,opacity),line(id+'-rb1',[x+dx+45,y-dy-24],[x+dx+45,y+dy+24],nameColor,3,opacity),line(id+'-rb2',[x+dx+33,y-dy-24],[x+dx+45,y-dy-24],nameColor,3,opacity),line(id+'-rb3',[x+dx+33,y+dy+24],[x+dx+45,y+dy+24],nameColor,3,opacity));const cells=[];for(let r=0;r<2;r++)for(let c=0;c<2;c++){const f=F(id+'-'+r+c,String(values[r*2+c]),x+(c?dx:-dx),y+(r?dy:-dy),size,c?C.e2:C.e1,opacity);h.push(f);cells.push(f);}if(name)h.push(F(id+'-name',name,x-dx-140,y,size,nameColor,opacity));return{h,cells,col1:[cells[0],cells[2]],col2:[cells[1],cells[3]],positions:[[x-dx,y-dy],[x+dx,y-dy],[x-dx,y+dy],[x+dx,y+dy]]};}
 function column(id,values,x,y,color=C.text,size=43,opacity=1){return F(id,'\\begin{pmatrix}'+values[0]+'\\\\'+values[1]+'\\end{pmatrix}',x,y,size,color,opacity);}
 function finish(duration){until(duration);for(const id of ids)s.keep(get(id));}
 return {s,C,I,R,S,SR,RS,V,mul,mv,lerp,rot,shear,xy,full,left,right,pt,meshGrid,obj,get,F,line,dot,path,arrow,world,pose,play,until,motion,transform,fade,all,vfade,remove,pulse,matrix,column,finish,records,now:()=>time};
}

function author(a) {
  const { C, I, R, SR, V, full, xy, mv, mul, rot, shear, pt, world,
    pose, play, until, motion, transform, fade, all, remove, F, line, dot, obj } = a;

  obj('panel', 'rectangle', {position:xy(1577.5,540),width:585/135,
    height:970/135,fill:'#11141C',stroke:C.muted,strokeWidth:1/135});
  const w = world('main', I, full, {opacity:0});
  play(all(w).map(h => h.animate({opacity:0})), 0);
  until(0.6);
  play([
    ...[w.grid,w.e1,w.e2,w.v,w.l1,w.l2,w.lv,w.origin].map(h=>h.animate({opacity:1})),
    w.axes.animate({opacity:0.4}), w.ghost.animate({opacity:0.18})
  ], 1.2);
  until(4);

  // These operator glyphs keep their anchors when the complete map is named.
  const Rlabel = F('map-R','R',1654,250,56,C.R,0);
  fade(Rlabel,1,0.5);
  until(5);
  const helpers = [];
  helpers.push(dot('s01-start',pt(w,V),C.v,5,0.8));
  let tracedR=0;
  transform(w,R,3,'rotate',(e,t)=>{
    while (tracedR < 27 && (tracedR+1)/28 <= e) {
      tracedR++;
      helpers.push(dot('s01-r-trace-'+tracedR,
        pt(w,mv(rot(tracedR/28*Math.PI/2),V)),C.v,2.25,0.78));
    }
    return [Rlabel.animate({scale:1+0.15*Math.sin(Math.PI*t)})];
  });
  const middle = pt(w,mv(R,V));
  const Rdot = dot('s01-rv-dot',middle,C.v,5,0);
  const Rvlabel = F('s01-rv-label','Rv',middle[0]-43,middle[1]-30,42,C.v,0);
  helpers.push(Rdot,Rvlabel);
  play([w.lv.animate({opacity:0}),Rdot.animate({opacity:1}),Rvlabel.animate({opacity:1})],0.6);
  until(10.2);

  const Slabel = F('map-S','S',1580,250,56,C.S,0);
  fade(Slabel,1,0.5);
  until(11);
  let tracedS=0;
  motion(3,(e,t)=>{
    const actions = pose(w,mul(shear(e),R));
    // Keep e1's label clear of the earlier example-vector arc.
    const tip=pt(w,mv(mul(shear(e),R),[1,0]));
    const dx=tip[0]-full.o[0],dy=tip[1]-full.o[1],length=Math.hypot(dx,dy);
    actions[3]=w.l1.moveTo(xy(tip[0]+26*dx/length+14,tip[1]+26*dy/length+15+50*e));
    while (tracedS < 18 && (tracedS+1)/19 <= e) {
      tracedS++;
      helpers.push(dot('s01-s-trace-'+tracedS,
        pt(w,mv(mul(shear(tracedS/19),R),V)),C.v,2.25,0.78));
    }
    return [...actions,Slabel.animate({scale:1+0.15*Math.sin(Math.PI*t)})];
  });
  const end = pt(w,mv(SR,V));
  const endLabel = F('s01-srv-label','S(Rv)',end[0]+66,end[1]-35,42,C.v,0);
  helpers.push(endLabel);
  play([endLabel.animate({opacity:1}),w.grid.animate({fill:C.SR,opacity:0.43})],0.5);
  until(17);

  // Two equal members of the horizontal family survive the composite unchanged
  // in straightness and parallelism; the stationary origin supplies the other cue.
  const parallel1 = line('s01-parallel-1',[75,705],[1205,705],C.SR,3,0);
  const parallel2 = line('s01-parallel-2',[75,850],[1205,850],C.SR,3,0);
  helpers.push(parallel1,parallel2);
  fade([parallel1,parallel2],0.9,0.5);
  until(18.5);
  const ring = obj('s01-origin-ring','circle',{position:xy(...full.o),
    radius:14/135,fill:'none',stroke:C.text,strokeWidth:2/135,opacity:0});
  helpers.push(ring);
  play([ring.animate({opacity:0.9,scale:1.7}),w.origin.animate({scale:1.65})],0.4);
  play([ring.animate({opacity:0,scale:2.3}),w.origin.animate({scale:1})],0.4);
  until(21);

  const formula = [
    F('map-v','v',1450,250,56,C.v,0),
    F('map-arrow','\\mapsto',1505,250,56,C.text,0),
    F('map-open','(',1619,250,56,C.text,0),
    F('map-v2','v',1698,250,56,C.v,0),
    F('map-close',')',1737,250,56,C.text,0)
  ];
  fade(formula,1,0.8);
  until(26);
  fade(helpers,0,0.7);
  remove(helpers);
  play(w.l1.moveTo(xy(775+26/Math.sqrt(2)+14,415-26/Math.sqrt(2)+15)),0.3);
  until(27);
  // Undo the two actions in reverse order, using genuine inverse shear/rotation.
  motion(0.9,(e)=>pose(w,mul(shear(1-e),R)));
  motion(1.2,(e)=>pose(w,rot((1-e)*Math.PI/2)));
  play([w.grid.animate({fill:C.grid,opacity:1}),w.lv.animate({opacity:1})],0.5);
  a.finish(32);
}

export default scene({mode:"2d",end:"advance",background:"#0F1117"},s=>author(makeAPI(s,[])));
