export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
 const C={ink:'#F0F2F8',f:'#47D7C8',h:'#FFAC66',area:'#F3D479',tag:'#C7A0FF',quiet:'#52627B'};
 const xy=(x,y)=>[x-640,360-y],T=t=>350+80*t,O=x=>810+68*x,A=x=>Math.max(0,Math.min(3,x)-Math.max(0,x-2));
 const line=(id,p,color=C.ink,w=1.3,o=1)=>s.line(id,{points:p.map(v=>xy(...v)),stroke:color,strokeWidth:w,opacity:o});
 const tex=(id,text,x,y,size=26,color=C.ink)=>s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});
 const path=(id,p,color,w=2.7,o=1)=>s.path(id,{points:p.map(v=>xy(...v)),stroke:color,strokeWidth:w,fill:'none',opacity:o});
 const pulse=(origin,left,right)=>[[origin+80*left,250],[origin+80*left,170],[origin+80*right,170],[origin+80*right,250]];
 const pg=(id,p)=>({kind:'path',points:p.map(v=>xy(...v))});
 const lg=p=>({kind:'line',points:p.map(v=>xy(...v))});
 const product=x=>{const l=Math.max(0,x-2),r=Math.max(l,Math.min(3,x));return [[T(l),390],[T(l),310],[T(r),310],[T(r),390]].map(v=>xy(...v));};
 const kernelRoute=x=>[[935,180],[870,180],[870,140],[T(x),140],[T(x),165]];
 const feedRoute=x=>{const l=Math.max(0,x-2),r=Math.min(3,x);return [[T((l+r)/2),393],[T((l+r)/2),430],[715,430],[735,400],[O(x),400],[O(x),590-80*A(x)]];};
 s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.2);
 tex('f-definition',String.raw`f(\tau)=\begin{cases}1&0\le\tau\le3\\0&\text{otherwise}\end{cases}`,340,90,25,C.f);
 tex('h-definition',String.raw`h(u)=\begin{cases}1&0\le u\le2\\0&\text{otherwise}\end{cases}`,925,90,25,C.h);
 line('integration-axis',[[145,250],[790,250]],C.ink,1.3,.6);
 for(let t=-2;t<=5;t++){line('tau-tick-'+t,[[T(t),246],[T(t),254]],C.ink,1,.55);tex('tau-value-'+t,String(t),T(t),275,21);}
 tex('tau-name',String.raw`\tau`,815,250,28);
 s.path('fixed-input-fill',{points:pulse(350,0,3).map(v=>xy(...v)),closed:true,fill:C.f,stroke:'none',opacity:.08});
 path('fixed-input',pulse(350,0,3),C.f,6);
 const original=path('original-kernel',pulse(900,0,2),C.h,2.7);
 const reference=[original,line('u-axis',[[865,250],[1110,250]],C.ink,1.3,.6),tex('u-axis-name','u',1130,250,28),tex('u-zero','0',900,275,21),tex('u-two','2',1060,275,21)];
 for(const u of [0,2])reference.push(line('u-tick-'+u,[[900+80*u,246],[900+80*u,254]],C.ink,1,.55));
 const originalTag=s.circle('original-tag',{position:xy(940,170),radius:5,fill:C.tag,stroke:'none'});
 reference.push(originalTag,tex('original-tag-name','u=0.5',980,305,26,C.tag));
 s.wait(5.8);
 //6–9: a retained original establishes the tagged identity before reflection.
 const kernel=path('moving-kernel',pulse(900,0,2),C.h,2.7);
 const tag=s.circle('kernel-tag',{position:xy(940,170),radius:5.5,fill:C.tag,stroke:'none'});
 s.play([original.animate({opacity:.25}),originalTag.animate({opacity:.4})],{duration:0});
 //Lift the coherent copy over the tau-axis label while crossing between plots.
 for(let i=1;i<=90;i++){const u=i/90,v=u*u*(3-2*u),origin=900-550*v,lift=40*Math.sin(Math.PI*v);s.play([kernel.morphTo(pg('',pulse(origin,0,2).map(p=>[p[0],p[1]-lift]))),tag.moveTo(xy(origin+40,170-lift))],{duration:3/90,ease:'linear'});}
 const tagGuide=line('tag-projection',[[T(.5),178],[T(.5),240]],C.tag,1.2,.55);
 const tagValue=s.latex('tag-tau-value',{tex:String.raw`\tau=\animnum{t}`,numbers:{t:.5},numberFormat:{digits:1,decimals:2},position:xy(T(.5),320),fontSize:25,fill:C.tag,stroke:'none'});
 const name=tex('kernel-name',String.raw`\animpart{h}{h}\animpart{arg}{(\tau)}`,1000,360,30,C.h);
 const mapping=tex('argument-mapping',String.raw`\tau=u`,1000,425,29,C.tag);
 s.wait(3);
 //12–16: the target operation is named; current tagged coordinate is measured.
 s.play([name.animate({opacity:0}),mapping.animate({opacity:0})],{duration:0});
 const reflect=tex('reflection-operation',String.raw`\text{reflect about }\tau=0`,1000,395,27);
 for(let i=1;i<=120;i++){
   const u=i/120,v=u*u*(3-2*u),factor=1-2*v,t=.5*factor;
   s.play([kernel.morphTo(pg('',pulse(350,0,2*factor))),tag.moveTo(xy(T(t),170)),tagGuide.morphTo(lg([[T(t),178],[T(t),240]])),tagValue.moveTo(xy(T(t),320)),tagValue.countTo({t})],{duration:4/120,ease:'linear'});
 }
 s.remove(reflect);
 s.play([name.morphTo({kind:'latex',tex:String.raw`\animpart{h}{h}\animpart{arg}{(-\tau)}`,fontSize:30},{map:{h:'h',arg:'arg'}}),name.animate({opacity:1}),mapping.morphTo({kind:'latex',tex:String.raw`\tau=-u=-0.5`,fontSize:29},{map:{}}),mapping.animate({opacity:1})],{duration:0});
 s.wait(4);
 //20–21: the old reference has served its comparison role; h's definition remains.
 for(const e of reference)s.remove(e);
 s.play([name.moveTo(xy(1010,180)),mapping.moveTo(xy(1000,322))],{duration:1,ease:'smooth'});
 s.play(mapping.morphTo({kind:'latex',tex:String.raw`\tau=x-u`,fontSize:29},{map:{}}),{duration:0});
 const xValue=s.latex('output-x-value',{tex:String.raw`x=\animnum{x}`,numbers:{x:0},numberFormat:{digits:1,decimals:2},position:xy(1090,380),fontSize:28,fill:C.h,stroke:'none'});
 //During translation h(-tau) is hidden: it no longer names the current geometry.
 s.play(name.animate({opacity:0}),{duration:0});
 const shift=tex('translation-operation',String.raw`\text{translate by }x`,1010,180,27,C.h);
 const moveTagged=(x,d)=>s.play([kernel.morphTo(pg('',pulse(350,x,x-2))),tag.moveTo(xy(T(x-.5),170)),tagGuide.morphTo(lg([[T(x-.5),178],[T(x-.5),240]])),tagValue.moveTo(xy(T(x-.5),320)),tagValue.countTo({t:x-.5}),xValue.countTo({x})],{duration:d,ease:'linear'});
 moveTagged(1,4);s.wait(3);
 //28: solve the marked-coordinate equation for the kernel argument.
 s.remove(shift);
 s.play([name.morphTo({kind:'latex',tex:String.raw`\animpart{h}{h}\animpart{arg}{(x-\tau)}`,fontSize:30},{map:{h:'h',arg:'arg'}}),name.animate({opacity:1}),mapping.morphTo({kind:'latex',tex:String.raw`u=x-\tau`,fontSize:29},{map:{}})],{duration:0});
 s.wait(3);moveTagged(0,2);
 //33: establish the zero product before growing any positive area.
 for(const e of [tag,tagGuide,tagValue,mapping])s.remove(e);
 //Reorder the identical open kernel outline into left-to-right support order.
 s.play(kernel.morphTo(pg('',pulse(350,-2,0))),{duration:0});
 const kernelLeader=line('kernel-leader',kernelRoute(0),C.h,1.2,.6);
 line('product-axis',[[145,390],[790,390]],C.ink,1.3,.45);
 tex('product-name',String.raw`f(\tau)h(x-\tau)`,185,330,27,C.area);
 tex('product-unit','1',322,310,23,C.area);
 const area=s.path('product-area',{points:product(0),closed:true,fill:C.area,stroke:C.area,strokeWidth:1.7,opacity:0});
 const width=line('overlap-width',[[T(0),410],[T(0),410]],C.area,4,0);
 const guides=[line('overlap-left-guide',[[T(0),290],[T(0),305]],C.area,1.1,0),line('overlap-right-guide',[[T(0),290],[T(0),305]],C.area,1.1,0)];
 const areaMeasure=s.latex('area-measure',{tex:String.raw`\text{area}=1\times\animnum{w}=\animnum{a}`,numbers:{w:0,a:0},numberFormat:{digits:1,decimals:2},position:xy(425,560),fontSize:27,fill:C.area,stroke:'none'});
 const productActions=x=>{const l=Math.max(0,x-2),r=Math.min(3,x),a=A(x);return [kernel.morphTo(pg('',pulse(350,x-2,x))),kernelLeader.morphTo(lg(kernelRoute(x))),area.morphTo({kind:'path',points:product(x),closed:true}),width.morphTo(lg([[T(l),410],[T(r),410]])),guides[0].morphTo(lg([[T(l),290],[T(l),305]])),guides[1].morphTo(lg([[T(r),290],[T(r),305]])),areaMeasure.countTo({w:a,a}),xValue.countTo({x})];};
 s.wait(3);
 s.play([area.animate({opacity:.32}),width.animate({opacity:1}),...guides.map(e=>e.animate({opacity:.65}))],{duration:0});
 s.play(productActions(.5),{duration:3,ease:'linear'});s.wait(3);
 //42: the previously established zero gets its own output reference.
 line('output-axis',[[790,590],[1195,590]],C.ink,1.3,.7);
 line('output-height-axis',[[810,598],[810,410]],C.ink,1.3,.7);
 for(let x=0;x<=5;x++){line('output-tick-'+x,[[O(x),586],[O(x),594]],C.ink,1,.6);tex('output-tick-value-'+x,String(x),O(x),614,21);}
 for(let y=1;y<=2;y++){line('height-tick-'+y,[[806,590-80*y],[814,590-80*y]],C.ink,1,.6);tex('height-value-'+y,String(y),788,590-80*y,21);}
 tex('output-x','x',1220,590,28);tex('output-name',String.raw`y(x)`,827,378,28,C.area);
 s.circle('zero-output-reference',{position:xy(O(0),590),radius:3.5,fill:C.area,stroke:'none'});
 const ordinate=s.line('output-ordinate',{points:[[0,0],[40,0]],position:xy(T(0),410),stroke:C.area,strokeWidth:4});
 for(let i=1;i<=120;i++){const u=i/120,v=u*u*(3-2*u);s.play([ordinate.moveTo(xy(T(0)+(O(.5)-T(0))*v,410+180*v)),ordinate.rotateTo([0,0,Math.PI*.5*v])],{duration:2/120,ease:'linear'});}
 const dot=s.circle('output-sample',{position:xy(O(.5),550),radius:5.2,fill:C.area,stroke:'none'});
 const feed=line('area-to-output',feedRoute(.5),C.area,1.2,.6);
 //Shared MathJax baseline328.2482px; unchanged lhs/equals never crossfade.
 tex('output-area-lhs','y(x)=',873.2286,321.2482,28);
 const areaFormula=tex('output-area-relation',String.raw`\text{area}`,947.8402,322.1302,28);
 const trail=s.path('output-trail',{points:Array.from({length:4},()=>xy(O(.5),550)),stroke:C.area,strokeWidth:2,opacity:.7});
 s.wait(3);
 const sampled=(x,trailPoints,duration)=>s.play([...productActions(x),ordinate.moveTo(xy(O(x),590)),ordinate.morphTo({kind:'line',points:[[0,0],[80*A(x),0]]}),dot.moveTo(xy(O(x),590-80*A(x))),feed.morphTo(lg(feedRoute(x))),trail.morphTo({kind:'path',points:trailPoints.map(q=>xy(O(q[0]),590-80*q[1]))})],{duration,ease:'linear'});
 sampled(0,[[.5,.5],[0,0],[0,0],[0,0]],2);
 s.play([area.animate({opacity:0}),width.animate({opacity:0}),feed.animate({opacity:0}),...guides.map(e=>e.animate({opacity:0}))],{duration:0});
 //49–50: retire the old operand before revealing the integral, avoiding double exposure.
 s.play(areaFormula.animate({opacity:0}),{duration:.4,ease:'smooth'});
 s.play([areaFormula.morphTo({kind:'latex',tex:String.raw`\int_{-\infty}^{\infty}f(\tau)h(x-\tau)\,d\tau`,fontSize:28},{map:{}}),areaFormula.moveTo(xy(1044.4304,322))],{duration:0});
 s.play(areaFormula.animate({opacity:1}),{duration:.6,ease:'smooth'});
 //Reverse the already drawn segment's path order, without changing its pixels.
 s.play(trail.morphTo({kind:'path',points:[[0,0],[.5,.5],[.5,.5],[.5,.5]].map(q=>xy(O(q[0]),590-80*q[1]))}),{duration:0});
 s.play([area.animate({opacity:.32}),width.animate({opacity:1}),feed.animate({opacity:.6}),...guides.map(e=>e.animate({opacity:.65}))],{duration:0});
 //The first half unit was already traced on the return; the current sample revisits it.
 sampled(.5,[[0,0],[.5,.5],[.5,.5],[.5,.5]],1.25);
 sampled(2,[[0,0],[2,2],[2,2],[2,2]],3.75);s.wait(4);
 sampled(3,[[0,0],[2,2],[3,2],[3,2]],4);
 sampled(5,[[0,0],[2,2],[3,2],[5,0]],6);
 for(const e of [feed,...guides,width,area])s.remove(e);
 s.wait(7);
});
