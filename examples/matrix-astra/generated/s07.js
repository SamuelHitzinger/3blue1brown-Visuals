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
  const {C,I,R,S,SR,RS,left,right,world,mul,mv,rot,shear,xy,pt,pose,
    play,until,motion,fade,remove,F,obj,get,matrix,finish}=a;
  const w=world('main',SR,left,{v:0});
  const other=world('other',RS,right,{v:0});
  const resultSR=matrix('result-SR',SR,1660,330,50,'SR =',C.SR);
  const resultRS=matrix('result-RS',RS,1660,600,50,'RS =',C.RS);
  const names=[get('s06-name-SR'),get('s06-name-RS')];
  const neqL=get('s06-neq-SR'),neq=get('s06-neq'),neqR=get('s06-neq-RS');
  const resultObjects=[...resultSR.h,...resultRS.h];
  const scale=k=>[k,0,0,k];

  // Every inherited native handle is untouched at t=0.
  until(.6);
  play([
    ...resultObjects.map(h=>h.animate({opacity:.16})),
    ...[...names,neqL,neq,neqR].map(h=>h.animate({opacity:0})),
    w.grid.animate({fill:C.grid,opacity:.7}),
    other.grid.animate({fill:C.grid,opacity:.7})
  ],.6);
  // Undo each actual composition in reverse order, avoiding singular resets.
  motion(.5,e=>[
    ...pose(w,mul(shear(1-e),R)),
    ...pose(other,mul(rot((1-e)*Math.PI/2),S))
  ]);
  motion(.5,e=>[
    ...pose(w,rot((1-e)*Math.PI/2)),...pose(other,shear(1-e))
  ]);
  const uniform=matrix('s07-uniform',[2,0,0,2],1660,140,38,'2I =',C.text,0);
  const lScale=F('s07-left-scale','2I',302,108,44,C.text,0);
  const lR=F('s07-left-R','R',377,108,44,C.R,0);
  const rR=F('s07-right-R','R',898,108,44,C.R,0);
  const rScale=F('s07-right-scale','2I',973,108,44,C.text,0);
  const ops=[lScale,lR,rR,rScale];
  fade([...uniform.h,...ops],1,.6);
  until(3);
  // Left first rotates; right first doubles. Both clocks share exact maps.
  motion(2,(e,t)=>[
    ...pose(w,rot(e*Math.PI/2)),...pose(other,scale(1+e)),
    lR.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rScale.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  until(6.5);
  motion(2,(e,t)=>[
    ...pose(w,mul(scale(1+e),R)),...pose(other,mul(rot(e*Math.PI/2),scale(2))),
    lScale.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rR.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  const commute=F('s07-commute','(2I)R = R(2I)',1580,850,45,C.text,0);
  play([
    commute.animate({opacity:1}),
    ...[w.grid,other.grid].map(h=>h.animate({fill:C.text,opacity:.65})),
    ...[w.e1,w.e2,other.e1,other.e2].map(h=>h.animate({strokeWidth:8/135}))
  ],.7);
  until(10.7);
  play([
    ...[w.grid,other.grid].map(h=>h.animate({opacity:.42})),
    ...[w.e1,w.e2,other.e1,other.e2].map(h=>h.animate({strokeWidth:6/135}))
  ],.5);
  until(13.5);

  // Return to the running pair after holding the commuting counterexample.
  fade([...uniform.h,...ops,commute],0,.5);
  remove([...uniform.h,...ops,commute]);
  motion(.8,e=>{
    const M=mul(rot((1-e)*Math.PI/2),scale(2-e));
    return [...pose(w,M),...pose(other,M)];
  });
  const lS=F('s07-replay-left-S','S',305,157,36,C.S,0);
  const lRotation=F('s07-replay-left-R','R',360,157,36,C.R,0);
  const rRotation=F('s07-replay-right-R','R',910,157,36,C.R,0);
  const rS=F('s07-replay-right-S','S',965,157,36,C.S,0);
  const replayOps=[lS,lRotation,rRotation,rS];
  play([
    ...[...names,...replayOps].map(h=>h.animate({opacity:1})),
    w.grid.animate({fill:C.grid,opacity:.7}),
    other.grid.animate({fill:C.grid,opacity:.7})
  ],.5);
  until(15.5);
  motion(1.5,(e,t)=>[
    ...pose(w,rot(e*Math.PI/2)),...pose(other,shear(e)),
    lRotation.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rS.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  until(17.5);
  motion(1.5,(e,t)=>[
    ...pose(w,mul(shear(e),R)),...pose(other,mul(rot(e*Math.PI/2),S)),
    lS.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rRotation.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  play([
    w.grid.animate({fill:C.SR,opacity:.43}),
    other.grid.animate({fill:C.RS,opacity:.48}),
    ...resultObjects.map(h=>h.animate({opacity:1})),
    ...replayOps.map(h=>h.animate({opacity:0}))
  ],.6);
  until(21.1);
  // The general statement replaces only the two operands; inequality stays put.
  play([
    neqL.morphTo({kind:'latex',tex:'AB',fontSize:57/135},{map:{}}),
    neqR.morphTo({kind:'latex',tex:'BA',fontSize:57/135},{map:{}}),
    neqL.animate({fill:C.text,opacity:1}),neq.animate({opacity:1}),
    neqR.animate({fill:C.text,opacity:1})
  ],.6);
  const general=F('s07-in-general','\\text{(in general)}',1580,925,32,C.text,0);
  fade(general,1,.5);
  until(23.8);

  // Make room for a material shape without abandoning the mathematical world.
  play([
    w.grid.animate({opacity:.22}),other.grid.animate({opacity:.25}),
    w.axes.animate({opacity:.25}),other.axes.animate({opacity:.25}),
    w.ghost.animate({opacity:.1}),other.ghost.animate({opacity:.1})
  ],.4);
  motion(.4,e=>[
    ...pose(w,mul(shear(1-e),R)),
    ...pose(other,mul(rot((1-e)*Math.PI/2),S))
  ]);
  motion(.4,e=>[
    ...pose(w,rot((1-e)*Math.PI/2)),...pose(other,shear(1-e))
  ]);
  // Offset belongs to the input vector, so it is transformed with every vertex.
  const base=[[-.65,-.16],[.2,-.16],[.2,-.35],[.8,0],[.2,.35],[.2,.16],[-.65,.16]]
    .map(p=>[p[0]-.6,p[1]-1.3]);
  const triangles=[[0,1,5],[0,5,6],[2,3,4]];
  const shapeGeometry=(plane,M)=>({kind:'mesh',vertices:base.map(p=>xy(...pt(plane,mv(M,p)))),triangles});
  const shapeL=obj('s07-figure-SR','mesh',{...shapeGeometry(w,I),fill:C.SR,stroke:'none',opacity:0});
  const shapeR=obj('s07-figure-RS','mesh',{...shapeGeometry(other,I),fill:C.RS,stroke:'none',opacity:0});
  fade([shapeL,shapeR,...replayOps],1,.6);
  until(26.5);
  function shapes(M,N) {
    return [...pose(w,M),...pose(other,N),
      shapeL.morphTo(shapeGeometry(w,M)),shapeR.morphTo(shapeGeometry(other,N))];
  }
  motion(1.4,(e,t)=>[
    ...shapes(rot(e*Math.PI/2),shear(e)),
    lRotation.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rS.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  until(28.5);
  motion(1.4,(e,t)=>[
    ...shapes(mul(shear(e),R),mul(rot(e*Math.PI/2),S)),
    lS.animate({scale:1+.2*Math.sin(Math.PI*t)}),
    rRotation.animate({scale:1+.2*Math.sin(Math.PI*t)})
  ]);
  fade(replayOps,0,.5);
  remove(replayOps);
  // Final unchanged hold is 5.6 seconds; only core worlds, figures and results.
  finish(36);
}

export default scene({mode:"2d",end:"advance",background:"#0F1117"},s=>author(makeAPI(s,["panel","main-grid","main-ghost","main-axes","main-origin","main-e1","main-e2","main-v","main-l1","main-l2","main-lv","map-R","map-S","map-v","map-arrow","map-open","map-v2","map-close","result-SR-lb1","result-SR-lb2","result-SR-lb3","result-SR-rb1","result-SR-rb2","result-SR-rb3","result-SR-00","result-SR-01","result-SR-10","result-SR-11","result-SR-name","def-open","def-S","def-R","def-close","other-grid","other-ghost","other-axes","other-origin","other-e1","other-e2","other-v","other-l1","other-l2","other-lv","s06-name-SR","s06-name-RS","result-RS-lb1","result-RS-lb2","result-RS-lb3","result-RS-rb1","result-RS-rb2","result-RS-rb3","result-RS-00","result-RS-01","result-RS-10","result-RS-11","result-RS-name","s06-neq-SR","s06-neq","s06-neq-RS"])));
