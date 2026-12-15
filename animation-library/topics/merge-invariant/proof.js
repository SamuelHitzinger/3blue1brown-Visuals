export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',left:'#47D7C8',right:'#FFAC66',quiet:'#52627B'};
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const xy=(x,y)=>[x-640,360-y];
  const line=(id,a,b,color=C.ink,width=1.6,opacity=1)=>s.line(id,{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width,opacity});
  const tex=(id,text,x,y,size=28,color=C.ink)=>s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:color,stroke:'none'});
  tex('left-label',String.raw`\text{sorted left run}`,400,105,28,C.left);
  tex('right-label',String.raw`\text{sorted right run}`,880,105,28,C.right);
  tex('identity-key',String.raw`p_i:\ \text{original position}`,1090,590,22,C.quiet);
  const values=[2,5,8,1,5,7],xs=[280,400,520,760,880,1000],tokens=[];
  for(let i=0;i<6;i++){
    const id='p'+(i+1),color=i<3?C.left:C.right;
    s.circle('slot-'+id,{position:xy(xs[i],220),radius:35,fill:'none',stroke:C.quiet,strokeWidth:1.2,opacity:.5});
    const body=s.circle('token-'+id,{position:xy(xs[i],220),radius:33,fill:'#080D18',stroke:color,strokeWidth:2.4});
    const value=tex('value-'+id,String(values[i]),xs[i],214,40,color);
    const badge=tex('identity-'+id,'p_{'+(i+1)+'}',xs[i],240,21,color);
    tokens.push({body,value,badge});
    line('out-slot-'+i,[280+120*i,510],[360+120*i,510],C.quiet,1.3,.55);
  }
  const runRails=[line('run-left-order',[245,278],[555,278],C.left,1,.35),line('run-right-order',[725,278],[1035,278],C.right,1,.35)];
  tex('output-label',String.raw`\text{output}`,195,477,26);
  const order=[3,0,1,4],pairs=[[0,3],[0,4],[1,4],[2,4]];
  const compare=[String.raw`2>1`,String.raw`2<5`,String.raw`5=5`,String.raw`8>5`];
  const prefixes=[String.raw`1\le 2,\ 5`,String.raw`2\le 5,\ 5`,String.raw`5\le 8,\ 5`,String.raw`5\le 8,\ 7`];
  let bracket=null,inv=null;
  s.wait(.3);
  for(let k=0;k<4;k++){
    const pair=pairs[k],choice=order[k],p=tokens[choice];
    const marks=pair.map((i,j)=>s.circle('head-'+k+'-'+j,{position:xy(xs[i],220),radius:41,stroke:C.ink,strokeWidth:1.5,fill:'none'}));
    const comp=tex('compare-'+k,compare[k],640,170,34);
    const links=pair.map((i,j)=>line('compare-link-'+k+'-'+j,[xs[i],175],[j?686:594,170],C.ink,1.1,.6));
    let tie=null;
    if(k===2)tie=tex('tie-rule',String.raw`\text{equal: left first}`,640,112,27);
    s.wait(k===2?.95:.4);
    for(const e of [...marks,...links,comp])s.remove(e);
    if(tie)s.remove(tie);
    if(k===0)for(const rail of runRails)s.remove(rail);
    // Deliberate curved transport: all three identity-bearing pieces share offsets.
    const from=[xs[choice],220],to=[320+120*k,475],control=k===0?[xs[choice],420]:[to[0],320];
    for(let f=1;f<=24;f++){
      const u=f/24,v=u*u*(3-2*u),x=(1-v)*(1-v)*from[0]+2*(1-v)*v*control[0]+v*v*to[0],y=(1-v)*(1-v)*from[1]+2*(1-v)*v*control[1]+v*v*to[1];
      s.play([p.body.moveTo(xy(x,y)),p.value.moveTo(xy(x,y-6)),p.badge.moveTo(xy(x,y+20))],{duration:.75/24,ease:'linear'});
    }
    if(bracket)s.remove(bracket);
    bracket=line('prefix-bracket-'+k,[285,530],[355+120*k,530],C.ink,1.8);
    if(inv)s.remove(inv);
    inv=tex('prefix-bound-'+k,prefixes[k],155,420,27);
    if(k===0){tex('bound-label',String.raw`\text{last output}`,155,340,23);tex('bound-heads',String.raw`\le\text{each head}`,155,375,23);}
    s.wait(.2);
  }
  tex('stable-order',String.raw`p_2\ \text{before}\ p_5`,620,575,25);
  line('stable-link-left',[560,551],[560,532],C.left,1.2);
  line('stable-link-right',[680,551],[680,532],C.right,1.2);
  tex('sorted-prefix',String.raw`1\le2\le5\le5`,500,425,27);
  s.wait(1.75);
});
