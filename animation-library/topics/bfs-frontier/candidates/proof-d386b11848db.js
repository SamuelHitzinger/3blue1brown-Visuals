export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',quiet:'#536278',parent:'#7EA8FF',offer:'#FFAC66',front:'#C7A0FF',route:'#47D7C8'};
  const P={S:[-5,0],a:[-2.3,1.55],b:[-2.3,-1.3],c:[1.1,1.55],t:[1.1,-1.3],d:[4.4,.2]};
  const E=[['S','a'],['S','b'],['a','c'],['b','c'],['c','d'],['b','t'],['d','t']];
  const ln=(id,points,color,width=.025,opacity=1)=>s.line(id,{points,stroke:color,strokeWidth:width,opacity});
  const lab=(id,tex,position,color=C.ink,fontSize=.3)=>s.latex(id,{tex,position,fill:color,stroke:'none',fontSize});
  const trim=(u,v,r=.34)=>{const a=P[u],b=P[v],n=Math.hypot(b[0]-a[0],b[1]-a[1]),d=[(b[0]-a[0])/n,(b[1]-a[1])/n];return [[a[0]+r*d[0],a[1]+r*d[1]],[b[0]-r*d[0],b[1]-r*d[1]]];};
  const ring=(id,v,color,r=.29)=>s.circle(id,{position:P[v],radius:r,fill:'none',stroke:color,strokeWidth:.027});
  const parent=(v,u)=>s.arrow('parent-'+v,{points:trim(v,u),stroke:C.parent,strokeWidth:.028});
  const offer=(id,u,v)=>{const q=trim(u,v);return {dot:s.circle(id,{position:q[0],radius:.065,fill:C.offer,stroke:'none'}),end:q[1]};};
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});s.wait(.2);
  const initial=[];
  for(const [u,v] of E)initial.push(ln('edge-'+u+'-'+v,trim(u,v),C.quiet,.022));
  for(const v of Object.keys(P)){
    initial.push(s.circle('node-'+v,{position:P[v],radius:.25,fill:'#080D18',stroke:C.quiet,strokeWidth:.022}));
    initial.push(lab('vertex-'+v,v,P[v],C.ink,.34));
  }
  initial.push(lab('layer-0',String.raw`0\ \text{edges}`,[-5,.85],C.ink,.27));
  initial.push(lab('unweighted',String.raw`\text{unweighted graph}`,[-4.7,-2.5],C.quiet,.24));
  initial.push(ring('seen-S','S',C.parent));
  s.play(initial.map(x=>x.fadeIn()),{duration:.45}); // .65: graph established
  const oa=offer('offer-S-a','S','a'),ob=offer('offer-S-b','S','b');
  s.play([oa.dot.moveTo(oa.end),ob.dot.moveTo(ob.end)],{duration:.65,ease:'linear'});s.remove(oa.dot);s.remove(ob.dot);
  parent('a','S');parent('b','S');ring('seen-a','a',C.parent);ring('seen-b','b',C.parent);
  const fa=ring('frontier-a','a',C.front,.36),fb=ring('frontier-b','b',C.front,.36);
  lab('layer-1',String.raw`1\ \text{edge}`,[-2.3,3.05],C.front,.3);
  const frontier=ln('frontier-bracket',[[-2.87,1.95],[-3.04,1.95],[-3.04,-1.7],[-2.87,-1.7]],C.front,.016);
  s.wait(.35); // 1.65: same current frontier {a,b}
  const oc=offer('offer-a-c','a','c');s.play(oc.dot.moveTo(oc.end),{duration:.7,ease:'linear'});s.remove(oc.dot);
  parent('c','a');ring('seen-c','c',C.parent);
  lab('parent-c-text',String.raw`\operatorname{parent}(c)=a`,[1.1,2.3],C.parent,.28);
  lab('layer-2',String.raw`2\ \text{edges}`,[1.1,3.05],C.ink,.3);
  s.wait(.25); // 2.6
  const duplicate=offer('offer-b-c','b','c');s.play(duplicate.dot.moveTo(duplicate.end),{duration:.7,ease:'linear'});s.remove(duplicate.dot);
  const q=duplicate.end;
  const cross1=ln('reject-1',[[q[0]-.065,q[1]-.065],[q[0]+.065,q[1]+.065]],C.offer,.025);
  const cross2=ln('reject-2',[[q[0]-.065,q[1]+.065],[q[0]+.065,q[1]-.065]],C.offer,.025);
  const rejected=lab('reject-text',String.raw`\text{seen: keep parent}`,[4.2,2.15],C.offer,.28);
  const leader=ln('reject-leader',[[2.67,2.02],[2.25,1.91],[1.43,1.65]],C.offer,.014);
  s.wait(.6); // 3.9: c has one original parent
  for(const e of [cross1,cross2,rejected,leader])s.remove(e);
  const ot=offer('offer-b-t','b','t');s.play(ot.dot.moveTo(ot.end),{duration:.7,ease:'linear'});s.remove(ot.dot);
  parent('t','b');ring('seen-t','t',C.parent);
  lab('parent-t-text',String.raw`\operatorname{parent}(t)=b`,[1.1,-2.12],C.parent,.28);
  for(const e of [fa,fb,frontier])s.remove(e);
  s.wait(.4); // 5.0
  const trace=(id,u,v)=>{const q=trim(u,v),r=ln(id,[q[0],[q[0][0]+.0001,q[0][1]]],C.route,.055);s.play(r.morphTo({kind:'line',points:q}),{duration:.7,ease:'linear'});return r;};
  ring('route-t','t',C.route,.37);trace('route-t-b','t','b');ring('route-b','b',C.route,.37);
  trace('route-b-S','b','S');ring('route-S','S',C.route,.37);
  lab('route-result',String.raw`S\to b\to t:\quad 2\ \text{edges}`,[-1.6,-2.75],C.route,.31);
  s.wait(1.6); // 8.0
});
