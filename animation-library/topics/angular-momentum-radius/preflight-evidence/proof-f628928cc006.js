export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',r:'#47D7C8',p:'#FFAC66',mass:'#7EA8FF',area:'#C7A0FF',quiet:'#61738D'};
  const xy=(x,y)=>[x-640,360-y], O=[420,355], init=[];
  const g=u=>{const q=1-u/8,a=-.2+1.76*(1/q-1),R=205*q,P=105/q,e=[Math.cos(a),-Math.sin(a)],n=[-Math.sin(a),-Math.cos(a)],at=(r,p)=>xy(O[0]+r*e[0]+p*n[0],O[1]+r*e[1]+p*n[1]);return{q,a,R,P,at};};
  const add=(e,o=1)=>{init.push(e.animate({opacity:o}));return e;};
  const tex=(id,text,x,y,size=26,c=C.ink)=>add(s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:c,stroke:'none',opacity:0}));
  const shape=(kind,id,props,o=1)=>add(s[kind](id,{...props,opacity:0}),o);
  const line=(id,points,c,w=1.5,o=1)=>shape('line',id,{points,stroke:c,strokeWidth:w},o);
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.1);
  const z=g(0);
  shape('circle','initial-radius',{position:xy(...O),radius:205,fill:'none',stroke:C.quiet,strokeWidth:1.4},.5);
  const guide=line('opposite-guides',[z.at(-205,0),z.at(205,0)],C.quiet,2,.75);
  const area=shape('path','product-area',{points:[z.at(0,0),z.at(z.R,0),z.at(z.R,z.P),z.at(0,z.P)],closed:true,fill:C.area,stroke:'none',strokeWidth:0},.18);
  const farR=line('product-opposite-r',[z.at(0,z.P),z.at(z.R,z.P)],C.r,1.4,.6);
  const farP=line('product-opposite-p',[z.at(0,0),z.at(0,z.P)],C.p,1.4,.6);
  const radius=shape('arrow','radius-vector',{points:[z.at(0,0),z.at(z.R,0)],stroke:C.r,strokeWidth:3});
  const momentum=shape('arrow','tangent-momentum',{points:[z.at(z.R,0),z.at(z.R,z.P)],stroke:C.p,strokeWidth:3});
  const rightAngle=line('right-angle',[z.at(z.R-12,0),z.at(z.R-12,12),z.at(z.R,12)],C.ink,1.2,.6);
  const A=shape('circle','mass-A',{position:z.at(z.R,0),radius:8,fill:C.mass,stroke:C.ink,strokeWidth:1.2});
  const B=shape('circle','mass-B',{position:z.at(-z.R,0),radius:8,fill:C.ink,stroke:C.ink,strokeWidth:1.2});
  shape('circle','fixed-axis',{position:xy(...O),radius:4,fill:C.ink,stroke:'none'});
  const rName=tex('radius-name','r',0,0,28,C.r),pName=tex('momentum-name','p_t',0,0,28,C.p),areaName=tex('area-name',String.raw`r\,p_t`,0,0,26,C.area);
  s.play([rName.moveTo(z.at(z.R*.5,-29)),pName.moveTo(z.at(z.R+32,z.P*.5)),areaName.moveTo(z.at(z.R*.45,z.P*.54))],{duration:0});
  tex('initial-radius-name','r_0',197,331,24,C.quiet);
  tex('torque-condition',String.raw`\tau_{\rm ext}=0`,907,142,31);
  tex('equal-mass-condition',String.raw`m_A=m_B`,907,193,27);
  tex('one-mass-condition',String.raw`\text{each mass:}`,907,269,25);
  tex('invariant',String.raw`r\,p_t=\text{constant}`,907,312,31,C.area);
  tex('tangent-description',String.raw`p_t:\ \text{tangential component}`,934,376,23,C.p);
  const omega=add(s.latex('angular-rate',{tex:String.raw`\omega=\animnum{w}\ \mathrm{rad/s}`,numbers:{w:.22},numberFormat:{digits:1,decimals:2},position:xy(925,452),fontSize:29,fill:C.ink,stroke:'none',opacity:0}));
  tex('time-mark-description',String.raw`\text{bearing marks: every }1\,\mathrm{s}`,917,538,24,C.mass);
  const frozen=tex('frozen-cue',String.raw`\text{physical time frozen}`,432,599,24,C.ink);
  const clock=add(s.latex('physical-clock',{tex:String.raw`t=\animnum{t}\ \mathrm{s}`,numbers:{t:0},numberFormat:{digits:1,decimals:1},position:xy(432,86),fontSize:27,fill:C.ink,stroke:'none',opacity:0}));
  const mark=k=>{const q=g(k);s.line('bearing-'+k,{points:[q.at(216,0),q.at(228,0)],stroke:C.mass,strokeWidth:2.6});s.circle('trace-'+k,{position:q.at(q.R,0),radius:3.4,fill:C.mass,stroke:'none',opacity:.7});};
  s.play(init,{duration:.5,ease:'smooth'});s.wait(.6);
  s.play(frozen.animate({opacity:0}),{duration:0});mark(0);
  for(let i=1;i<=240;i++){
    const u=i/60,v=g(u);
    s.play([
      guide.morphTo({kind:'line',points:[v.at(-205,0),v.at(205,0)]}),
      area.morphTo({kind:'path',closed:true,points:[v.at(0,0),v.at(v.R,0),v.at(v.R,v.P),v.at(0,v.P)]}),
      farR.morphTo({kind:'line',points:[v.at(0,v.P),v.at(v.R,v.P)]}),farP.morphTo({kind:'line',points:[v.at(0,0),v.at(0,v.P)]}),
      radius.morphTo({kind:'arrow',points:[v.at(0,0),v.at(v.R,0)]}),momentum.morphTo({kind:'arrow',points:[v.at(v.R,0),v.at(v.R,v.P)]}),
      rightAngle.morphTo({kind:'line',points:[v.at(v.R-12,0),v.at(v.R-12,12),v.at(v.R,12)]}),
      A.moveTo(v.at(v.R,0)),B.moveTo(v.at(-v.R,0)),rName.moveTo(v.at(v.R*.5,-29)),pName.moveTo(v.at(v.R+32,v.P*.5)),areaName.moveTo(v.at(v.R*.45,v.P*.54)),
      omega.countTo({w:.22/v.q**2}),clock.countTo({t:u})
    ],{duration:1/60,ease:'linear'});
    if(i%60===0)mark(i/60);
  }
  s.play(frozen.animate({opacity:1}),{duration:0});s.wait(2.6);
});
