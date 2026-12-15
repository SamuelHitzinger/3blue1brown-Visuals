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
  const {C,I,R,SR,V,full,world,xy,pt,mv,mul,lerp,rot,shear,pose,play,
    until,motion,fade,remove,F,dot,obj,get,finish} = a;
  // Native inheritance from the accepted s02 endpoint; no initial-frame edits.
  const w=world('main',SR,full,{v:0.18});
  const lhsV=get('map-v'), equals=get('map-arrow');
  const rhsS=get('map-S'), rhsR=get('map-R');
  const glyph=tex=>({kind:'latex',tex,fontSize:56/135});
  until(0.8);

  // The right side stays anchored. Only the input and mapping sign move;
  // the new product syntax grows around the same input v.
  const lhsOpen=F('def-open','(',1348,250,56,C.text,0);
  const lhsS=F('def-S','S',1386,250,56,C.S,0);
  const lhsR=F('def-R','R',1430,250,56,C.R,0);
  const lhsClose=F('def-close',')',1462,250,56,C.text,0);
  play([
    lhsV.moveTo(xy(1490,250)),
    equals.moveTo(xy(1530,250)),equals.morphTo(glyph('='),{map:{}}),
    ...[lhsOpen,lhsS,lhsR,lhsClose].map(h=>h.animate({opacity:1}))
  ],1.4);
  until(3.2);

  // A visible rewind restores the common input. Every arrow and grid line
  // shares the same instantaneous matrix, including during this reset.
  motion(2.2,e=>[
    ...pose(w,lerp(SR,I,e)),
    w.v.animate({opacity:0.18+0.82*e}),
    w.lv.animate({opacity:0.18+0.82*e}),
    w.grid.animate({opacity:0.43+0.25*e})
  ]);
  w.vectorOpacity=1;
  fade([w.l1,w.l2],0,0.5);
  until(6.5);

  const smooth=t=>t*t*t*(10-15*t+6*t*t);
  // The small moving dot is the temporary copy: it has no arrowhead that
  // could be mistaken for a second head on the actual vector.
  const route=t=>{
    if(t<=0.425)return mv(rot(smooth(t/0.425)*Math.PI/2),V);
    if(t<=0.575)return mv(R,V);
    return mv(mul(shear(smooth((t-0.575)/0.425)),R),V);
  };
  const copy=dot('s03-copy',pt(w,V),C.v,6,0.95);
  // Trail dots sample geometric progress, so the Rv pause does not stack
  // many identical dots. They stay on the exact rotation/shear trajectory.
  const samples=[];
  for(let j=1;j<=25;j++){
    const q=j/25;
    samples.push({phase:0.425*q,p:mv(rot(q*Math.PI/2),V),stage:'R',q});
  }
  for(let j=1;j<=15;j++){
    const q=j/15;
    samples.push({phase:0.575+0.425*q,p:mv(mul(shear(q),R),V),stage:'S',q});
  }
  const trail=samples.map((p,j)=>dot('s03-trail-'+j,pt(w,p.p),C.v,2.6,0));
  const rv=pt(w,mv(R,V));
  const rvLabel=F('s03-rv','Rv',rv[0]-37,rv[1]-38,42,C.v,0);
  const helpers=[copy,...trail,rvLabel];
  const revealed=new Set();
  let rvVisible=false;
  motion(8,(e,t)=>{
    const rotationProgress=smooth(Math.min(1,t/0.425));
    const shearProgress=smooth(Math.max(0,(t-0.575)/0.425));
    const reveals=[];
    for(let j=0;j<samples.length;j++){
      const reached=samples[j].stage==='R'?rotationProgress>=samples[j].q:
        t>0.575&&shearProgress>=samples[j].q;
      if(reached&&!revealed.has(j)){
        reveals.push(trail[j].animate({opacity:0.64}));
        revealed.add(j);
      }
    }
    const showRv=t>=0.425&&t<=0.575;
    if(showRv!==rvVisible){
      reveals.push(rvLabel.animate({opacity:showRv?1:0}));
      rvVisible=showRv;
    }
    return [
      ...pose(w,lerp(I,SR,e)),
      w.grid.animate({opacity:0.68-0.25*e}),
      copy.moveTo(xy(...pt(w,route(t)))),...reveals,
      rhsR.animate({scale:1+0.10*Math.sin(Math.PI*Math.min(1,t/0.425))}),
      rhsS.animate({scale:1+0.10*Math.sin(Math.PI*Math.max(0,(t-0.575)/0.425))})
    ];
  });

  // Both routes end at SRv=(.75,1.5). A single ring marks that agreement.
  const ring=obj('s03-agreement','circle',{
    position:xy(...pt(w,mv(SR,V))),radius:10/135,
    fill:'none',stroke:C.v,strokeWidth:3/135,opacity:1
  });
  helpers.push(ring);
  play([ring.animate({scale:2.8,opacity:0}),copy.animate({opacity:0})],0.9);
  until(16.7);
  fade(helpers,0,0.7);
  remove(helpers);
  fade([w.l1,w.l2],1,0.6);
  until(19);

  // Four individual letter correspondences, with all syntax, v glyphs,
  // and the concrete SR matrix retaining their exact anchors and colors.
  play([
    lhsS.morphTo(glyph('B'),{map:{}}),rhsS.morphTo(glyph('B'),{map:{}}),
    lhsR.morphTo(glyph('A'),{map:{}}),rhsR.morphTo(glyph('A'),{map:{}})
  ],1.4);
  finish(26);
}

export default scene({mode:"2d",end:"advance",background:"#0F1117"},s=>author(makeAPI(s,["panel","main-grid","main-ghost","main-axes","main-origin","main-e1","main-e2","main-v","main-l1","main-l2","main-lv","map-R","map-S","map-v","map-arrow","map-open","map-v2","map-close","result-SR-lb1","result-SR-lb2","result-SR-lb3","result-SR-rb1","result-SR-rb2","result-SR-rb3","result-SR-00","result-SR-01","result-SR-10","result-SR-11","result-SR-name"])));
