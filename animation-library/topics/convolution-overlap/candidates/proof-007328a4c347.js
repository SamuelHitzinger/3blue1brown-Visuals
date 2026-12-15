export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',f:'#47D7C8',h:'#FFAC66',area:'#F3D479',quiet:'#52627B'};
  const xy=(x,y)=>[x-640,360-y],T=t=>350+80*t,O=x=>810+68*x,A=x=>Math.max(0,Math.min(3,x)-Math.max(0,x-2));
  const line=(id,p,color=C.ink,w=1.3,o=1)=>s.line(id,{points:p.map(v=>xy(...v)),stroke:color,strokeWidth:w,opacity:o});
  const tex=(id,text,x,y,size=26,color=C.ink)=>s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});
  const rect=(id,l,r,top,bottom,color,opacity)=>s.path(id,{points:[[l,bottom],[l,top],[r,top],[r,bottom]].map(v=>xy(...v)),closed:true,fill:color,stroke:'none',opacity});
  const pulse=(l,r)=>[[T(l),250],[T(l),170],[T(r),170],[T(r),250]].map(v=>xy(...v));
  const product=x=>{const l=Math.max(0,x-2),r=Math.max(l,Math.min(3,x));return [[T(l),390],[T(l),310],[T(r),310],[T(r),390]].map(v=>xy(...v));};
  const ends=x=>[Math.max(0,x-2),Math.min(3,x)];
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  s.wait(.2);
  // All initial objects are established before any transform.
  tex('f-definition',String.raw`f(\tau)=\begin{cases}1&0\le\tau\le3\\0&\text{otherwise}\end{cases}`,340,90,25,C.f);
  tex('h-definition',String.raw`h(u)=\begin{cases}1&0\le u\le2\\0&\text{otherwise}\end{cases}`,925,90,25,C.h);
  line('integration-axis',[[145,250],[790,250]],C.ink,1.3,.6);
  line('product-axis',[[145,390],[790,390]],C.ink,1.3,.45);
  for(let t=-2;t<=5;t++){
    line('tau-tick-'+t,[[T(t),246],[T(t),254]],C.ink,1,.55);
    tex('tau-value-'+t,String(t),T(t),275,21,C.ink);
  }
  tex('tau-name',String.raw`\tau`,815,250,28);
  rect('fixed-input-fill',T(0),T(3),170,250,C.f,.08);
  const fixed=s.path('fixed-input',{points:pulse(0,3),stroke:C.f,strokeWidth:6,fill:'none'});
  const kernel=s.path('moving-kernel',{points:pulse(-1.5,.5),stroke:C.h,strokeWidth:2.7,fill:'none'});
  tex('kernel-name',String.raw`h(x-\tau)`,1010,180,30,C.h);
  const kernelLeader=line('kernel-leader',[[935,180],[870,180],[870,140],[T(.5),140],[T(.5),165]],C.h,1.2,.6);
  const guides=[line('overlap-left-guide',[[T(0),290],[T(0),305]],C.area,1.1,.65),line('overlap-right-guide',[[T(.5),290],[T(.5),305]],C.area,1.1,.65)];
  tex('product-name',String.raw`f(\tau)h(x-\tau)`,185,330,27,C.area);
  tex('product-unit','1',322,310,23,C.area);
  const area=s.path('product-area',{points:product(.5),closed:true,fill:C.area,stroke:C.area,strokeWidth:1.7,opacity:.32});
  const width=line('overlap-width',[[T(0),410],[T(.5),410]],C.area,4);
  const areaMeasure=s.latex('area-measure',{tex:String.raw`\text{area}=1\times\animnum{w}=\animnum{a}`,numbers:{w:.5,a:.5},numberFormat:{digits:1,decimals:2},position:xy(425,560),fontSize:27,fill:C.area,stroke:'none'});
  // The output scaffold has its own x coordinate; tau never moves.
  line('output-axis',[[790,590],[1195,590]],C.ink,1.3,.7);
  line('output-height-axis',[[810,598],[810,410]],C.ink,1.3,.7);
  for(let x=0;x<=5;x++){
    line('output-tick-'+x,[[O(x),586],[O(x),594]],C.ink,1,.6);
    tex('output-tick-value-'+x,String(x),O(x),614,21);
  }
  for(let y=1;y<=2;y++){
    line('height-tick-'+y,[[806,590-80*y],[814,590-80*y]],C.ink,1,.6);
    tex('height-value-'+y,String(y),788,590-80*y,21);
  }
  tex('output-x','x',1220,590,28);
  tex('output-name',String.raw`y(x)`,827,378,28,C.area);
  tex('output-area-relation',String.raw`y(x)=\int_{-\infty}^{\infty} f(\tau)h(x-\tau)\,d\tau`,1000,322,28);
  const xValue=s.latex('output-x-value',{tex:String.raw`x=\animnum{x}`,numbers:{x:.5},numberFormat:{digits:1,decimals:2},position:xy(1090,380),fontSize:28,fill:C.h,stroke:'none'});
  s.wait(.8);
  // Copy the actual width; rotate rigidly (equal 80px units) into an ordinate.
  const ordinate=s.line('output-ordinate',{points:[[0,0],[40,0]],position:xy(T(0),410),stroke:C.area,strokeWidth:4});
  for(let i=1;i<=42;i++){
    const u=i/42,v=u*u*(3-2*u),px=T(0)+(O(.5)-T(0))*v,py=410+(590-410)*v;
    s.play([ordinate.moveTo(xy(px,py)),ordinate.rotateTo([0,0,Math.PI*.5*v])],{duration:.7/42,ease:'linear'});
  }
  const dot=s.circle('output-sample',{position:xy(O(.5),550),radius:5.2,fill:C.area,stroke:'none'});
  const trail=s.path('output-trail',{points:[xy(O(.5),550),xy(O(.5),550)],stroke:C.area,strokeWidth:2,opacity:.7});
  // The short route starts at the measured area and ends at this exact sample.
  const feed=line('area-to-output',[[T(.25),393],[T(.25),430],[715,430],[735,400],[O(.5),400],[O(.5),550]],C.area,1.2,.6);
  s.wait(.3);
  let traced=[[.5,.5]];
  const sweep=(from,to,duration)=>{
    const n=Math.round(duration*60);
    for(let i=1;i<=n;i++){
      const x=from+(to-from)*i/n,a=A(x),[l,r]=ends(x),m=(l+r)/2;
      const p=xy(O(x),590-80*a),points=traced.concat([[x,a]]).map(q=>xy(O(q[0]),590-80*q[1]));
      s.play([
        kernel.morphTo({kind:'path',points:pulse(x-2,x)}),
        kernelLeader.morphTo({kind:'line',points:[[935,180],[870,180],[870,140],[T(x),140],[T(x),165]].map(q=>xy(...q))}),
        area.morphTo({kind:'path',points:product(x),closed:true}),
        width.morphTo({kind:'line',points:[[T(l),410],[T(r),410]].map(q=>xy(...q))}),
        guides[0].morphTo({kind:'line',points:[[T(l),290],[T(l),305]].map(q=>xy(...q))}),
        guides[1].morphTo({kind:'line',points:[[T(r),290],[T(r),305]].map(q=>xy(...q))}),
        ordinate.moveTo(xy(O(x),590)),ordinate.morphTo({kind:'line',points:[[0,0],[80*a,0]]}),dot.moveTo(p),
        feed.morphTo({kind:'line',points:[[T(m),393],[T(m),430],[715,430],[735,400],[O(x),400],[O(x),590-80*a]].map(q=>xy(...q))}),
        trail.morphTo({kind:'path',points}),areaMeasure.countTo({w:a,a}),xValue.countTo({x})
      ],{duration:duration/n,ease:'linear'});
    }
    traced.push([to,A(to)]);
  };
  sweep(.5,2,1.3);s.wait(.6);sweep(2,3,.7);sweep(3,5,1.7);
  // No false area connector or width survives the empty overlap.
  s.remove(feed);s.remove(guides[0]);s.remove(guides[1]);s.remove(width);s.remove(area);
  s.wait(1.5);
});
