export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',e1:'#47D7C8',e2:'#FFAC66',area:'#7EA8FF',grid:'#405875'};
  const xy=(x,y)=>[x-640,360-y], L=260, B=520, X=180, Z=700, K=.7;
  const p=(origin,x,y,k=0)=>xy(origin+L*(x+k*y),B-L*y);
  const start=[],moving=[];
  const add=(e,o=1)=>{start.push(e.animate({opacity:o}));return e;};
  const line=(id,points,c=C.ink,w=1.4,o=1)=>add(s.line(id,{points,stroke:c,strokeWidth:w,opacity:0}),o);
  const tex=(id,text,x,y,size=27,c=C.ink,o=1)=>add(s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:c,stroke:'none',opacity:0}),o);
  const path=(id,points,c,w,o,fill='none')=>add(s.path(id,{points,closed:true,fill,stroke:c,strokeWidth:w,opacity:0}),o);
  const dot=(id,position,c=C.ink,r=3.5,o=1)=>add(s.circle(id,{position,radius:r,fill:c,stroke:'none',opacity:0}),o);
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  s.wait(.1);
  for(let x=0;x<=1280;x+=65)line('grid-x-'+x,[xy(x,50),xy(x,630)],C.grid,.6,.14);
  for(let y=65;y<640;y+=65)line('grid-y-'+y,[xy(0,y),xy(1280,y)],C.grid,.6,.14);
  // Each filled tile is a material part of the same unit square.
  for(const [name,origin,alpha] of [['input',X,.10],['image',Z,.20]]){
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      const q=[[c/4,r/4],[(c+1)/4,r/4],[(c+1)/4,(r+1)/4],[c/4,(r+1)/4]];
      const e=path(name+'-tile-'+r+'-'+c,q.map(a=>p(origin,...a)), 'none',0,alpha*((r+c)%2?.65:1),C.area);
      if(name==='image')moving.push(e.morphTo({kind:'path',closed:true,points:q.map(a=>p(origin,...a,K))}));
    }
    const outline=path(name+'-unit-outline',corners.map(a=>p(origin,...a)),C.area,2, name==='input'?.55:1);
    if(name==='image')moving.push(outline.morphTo({kind:'path',closed:true,points:corners.map(a=>p(origin,...a,K))}));
    for(let j=1;j<8;j++){
      if(j===4)continue;
      const row=line(name+'-row-'+j,[p(origin,0,j/8),p(origin,1,j/8)],C.ink,1.2,name==='input'?.28:.40);
      if(name==='image')moving.push(row.morphTo({kind:'line',points:[p(origin,0,j/8,K),p(origin,1,j/8,K)]}));
    }
    const slice=line(name+'-slice',[p(origin,0,.5),p(origin,1,.5)],C.ink,3.2,1);
    if(name==='image')moving.push(slice.morphTo({kind:'line',points:[p(origin,0,.5,K),p(origin,1,.5,K)]}));
    for(let j=0;j<2;j++){
      const d=dot(name+'-slice-end-'+j,p(origin,j,.5),C.ink,4);
      if(name==='image')moving.push(d.moveTo(p(origin,j,.5,K)));
    }
    const length=tex(name+'-slice-length','1',origin+L/2,373,25);
    if(name==='image')moving.push(length.moveTo(xy(origin+L*(.5+K*.5),373)));
    for(let j=0;j<4;j++){
      const d=dot(name+'-vertex-'+j,p(origin,...corners[j]),C.area,3.8,name==='input'?.6:1);
      if(name==='image')moving.push(d.moveTo(p(origin,...corners[j],K)));
    }
    for(const [axis,c,end] of [['e1',C.e1,[1,0]],['e2',C.e2,[0,1]]]){
      const e=add(s.arrow(name+'-basis-'+axis,{points:[p(origin,0,0),p(origin,...end)],stroke:c,strokeWidth:3.8,opacity:0}),name==='input'?.8:1);
      if(name==='image')moving.push(e.morphTo({kind:'arrow',points:[p(origin,0,0,K),p(origin,...end,K)]}));
    }
  }
  tex('input-basis-label-e1','e_1',310,551,27,C.e1);
  tex('input-basis-label-e2','e_2',147,455,27,C.e2);
  tex('image-basis-label-e1',String.raw`S_s e_1`,830,551,27,C.e1);
  const e2=tex('image-basis-label-e2',String.raw`S_s e_2`,646,455,27,C.e2);
  moving.push(e2.moveTo(xy(646+L*K*.25,455)));
  // Common vertical interval: its caps are aligned to both complete figures.
  line('common-height',[xy(560,260),xy(560,520)],C.ink,1.2,.7);
  line('common-height-top',[xy(550,260),xy(570,260)],C.ink,1.2,.7);
  line('common-height-bottom',[xy(550,520),xy(570,520)],C.ink,1.2,.7);
  tex('height-name',String.raw`\text{height}`,560,225,24,C.ink,.8);
  tex('height-one','1',535,445,27);
  tex('input-unit-name',String.raw`\text{one area unit}`,310,192,28,C.ink,.9);
  tex('input-area',String.raw`\text{area}=1`,310,597,28);
  tex('shear-matrix',String.raw`S_s=\begin{pmatrix}1&s\\0&1\end{pmatrix}`,840,168,31);
  const currentS=add(s.latex('current-s',{tex:String.raw`s=\animnum{s}`,numbers:{s:0},numberFormat:{digits:1,decimals:2},position:xy(1075,168),fontSize:27,fill:C.ink,stroke:'none',opacity:0}));
  moving.push(currentS.countTo({s:K}));
  s.play(start,{duration:.5,ease:'smooth'});
  s.wait(.8);
  s.play(moving,{duration:3.2,ease:'smooth'});
  s.wait(.4);
  const result=s.latex('image-area',{tex:String.raw`\text{area}=1\times1=1`,position:xy(921,597),fontSize:28,fill:C.ink,stroke:'none'});
  s.play(result.fadeIn(),{duration:.4});
  s.wait(2.6);
});
