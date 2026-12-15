export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',left:'#47D7C8',right:'#FFAC66',quiet:'#52627B'};
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  const xy=(x,y)=>[x-640,360-y];
  const line=(id,a,b,color=C.ink,width=1.6,opacity=1)=>s.line(id,{points:[xy(...a),xy(...b)],stroke:color,strokeWidth:width,opacity});
  const tex=(id,text,x,y,size=28,color=C.ink,opacity=1)=>s.latex(id,{tex:text,position:xy(x,y),fontSize:size,fill:color,stroke:'none',opacity});
  const values=[2,5,8,1,5,7],xs=[280,400,520,760,880,1000],originalX=[340,460,580,700,820,940],tokens=[];
  let splitLabel=tex('split-label',String.raw`\text{split the input into two halves}`,640,175,28);
  const seam=line('split-seam',[640,55],[640,125],C.ink,1.2,.6);
  tex('identity-key',String.raw`p_i:\ \text{original position}`,1090,590,22,C.quiet);
  for(let i=0;i<6;i++){
    const id='p'+(i+1),color=i<3?C.left:C.right;
    // Immutable input evidence is drawn behind the original moving token.
    s.circle('original-slot-'+id,{position:xy(originalX[i],90),radius:33,fill:'none',stroke:color,strokeWidth:1.2,opacity:.24});
    tex('original-value-'+id,String(values[i]),originalX[i],84,40,color,.24);
    tex('original-identity-'+id,'p_{'+(i+1)+'}',originalX[i],110,21,color,.24);
    const body=s.circle('token-'+id,{position:xy(originalX[i],90),radius:33,fill:'#080D18',stroke:color,strokeWidth:2.4});
    const value=tex('value-'+id,String(values[i]),originalX[i],84,40,color);
    const badge=tex('identity-'+id,'p_{'+(i+1)+'}',originalX[i],110,21,color);
    tokens.push({body,value,badge});
  }
  s.wait(3);
  s.remove(splitLabel);
  s.play(tokens.flatMap((p,i)=>[p.body.moveTo(xy(xs[i],220)),p.value.moveTo(xy(xs[i],214)),p.badge.moveTo(xy(xs[i],240))]),{duration:3,ease:'smooth'});
  s.remove(seam);
  splitLabel=tex('split-label-after',String.raw`\text{each half is already sorted}`,640,310,28);
  const branches=[line('split-left-branch',[460,132],[400,176],C.quiet,1.5),line('split-right-branch',[820,132],[880,176],C.quiet,1.5)];
  tex('original-label',String.raw`\text{original order}`,150,90,24,C.quiet);
  s.wait(3);
  for(const e of [...branches,splitLabel])s.remove(e);
  tex('left-label',String.raw`\text{sorted left run}`,400,145,27,C.left);
  tex('right-label',String.raw`\text{sorted right run}`,880,145,27,C.right);
  for(let i=0;i<6;i++){
    s.circle('slot-p'+(i+1),{position:xy(xs[i],220),radius:35,fill:'none',stroke:C.quiet,strokeWidth:1.2,opacity:.4});
    line('out-slot-'+i,[280+120*i,510],[360+120*i,510],C.quiet,1.3,.55);
  }
  tex('output-label',String.raw`\text{output}`,195,477,26);
  const inequalities=[tex('left-order-a',String.raw`\le`,340,220,27),tex('left-order-b',String.raw`\le`,460,220,27),tex('right-order-a',String.raw`\le`,820,220,27),tex('right-order-b',String.raw`\le`,940,220,27)];
  const boundEvidence=[tex('head-left-bound',String.raw`2\le 5,\ 8`,400,300,28,C.left),tex('head-right-bound',String.raw`1\le 5,\ 7`,880,300,28,C.right)];
  const why=tex('buried-reason',String.raw`\text{Nothing behind a head can be smaller.}`,640,365,29);
  s.wait(6);
  const whyHeads=tex('head-suffices',String.raw`\text{So compare only the two heads.}`,640,410,27);
  const reasoningRings=[s.circle('reason-head-left',{position:xy(280,220),radius:41,stroke:C.ink,strokeWidth:1.5,fill:'none'}),s.circle('reason-head-right',{position:xy(760,220),radius:41,stroke:C.ink,strokeWidth:1.5,fill:'none'})];
  s.wait(3);
  for(const e of [...inequalities,...boundEvidence,why,whyHeads,...reasoningRings])s.remove(e);
  const order=[3,0,1,4,5,2],pairs=[[0,3],[0,4],[1,4],[2,4],[2,5],[2]];
  const compare=[String.raw`2>1`,String.raw`2<5`,String.raw`5=5`,String.raw`8>5`,String.raw`8>7`,String.raw`\text{right run empty}`];
  const prefixes=[String.raw`1\le 2,\ 5`,String.raw`2\le 5,\ 5`,String.raw`5\le 8,\ 5`,String.raw`5\le 8,\ 7`,String.raw`7\le 8`,String.raw`\text{none remain}`];
  const sorted=[String.raw`1`,String.raw`1\le2`,String.raw`1\le2\le5`,String.raw`1\le2\le5\le5`,String.raw`1\le2\le5\le5\le7`,String.raw`1\le2\le5\le5\le7\le8`];
  let bracket=null,inv=null,sortedLabel=null;
  for(let k=0;k<6;k++){
    const pair=pairs[k],choice=order[k],p=tokens[choice];
    const marks=pair.map((i,j)=>s.circle('head-'+k+'-'+j,{position:xy(xs[i],220),radius:41,stroke:C.ink,strokeWidth:1.5,fill:'none'}));
    const comp=tex('compare-'+k,compare[k],640,170,k===5?26:34);
    const links=k===5?[]:pair.map((i,j)=>line('compare-link-'+k+'-'+j,[xs[i],175],[j?686:594,170],C.ink,1.1,.6));
    let tie=null;
    if(k===2)tie=tex('tie-rule',String.raw`\text{equal keys: take left }p_2\text{ first}`,640,310,29);
    let remaining=null;
    if(k===5)remaining=tex('remaining-rule',String.raw`\text{Only }8\text{ remains; append it.}`,760,310,28);
    s.wait(k===2?4:3);
    for(const e of [...marks,...links,comp])s.remove(e);
    if(tie)s.remove(tie);if(remaining)s.remove(remaining);
    if(inv){s.remove(inv);inv=null;}
    const from=[xs[choice],220],to=[320+120*k,475],control=k===0?[xs[choice],420]:[to[0],320];
    for(let f=1;f<=64;f++){
      const u=f/64,v=u*u*(3-2*u),x=(1-v)*(1-v)*from[0]+2*(1-v)*v*control[0]+v*v*to[0],y=(1-v)*(1-v)*from[1]+2*(1-v)*v*control[1]+v*v*to[1];
      s.play([p.body.moveTo(xy(x,y)),p.value.moveTo(xy(x,y-6)),p.badge.moveTo(xy(x,y+20))],{duration:2/64,ease:'linear'});
    }
    if(bracket)s.remove(bracket);
    bracket=line('prefix-bracket-'+k,[285,530],[355+120*k,530],C.ink,1.8);
    inv=tex('prefix-bound-'+k,prefixes[k],155,420,k===5?24:27);
    if(sortedLabel)s.remove(sortedLabel);
    sortedLabel=tex('sorted-prefix-'+k,sorted[k],320+60*k,425,27);
    if(k===0){tex('bound-label',String.raw`\text{last output}`,155,340,23);tex('bound-heads',String.raw`\le\text{each head}`,155,375,23);}
    if(k===3){
      tex('stable-order',String.raw`p_2\ \text{before}\ p_5`,620,575,25);
      line('stable-link-left',[560,551],[560,532],C.left,1.2);
      line('stable-link-right',[680,551],[680,532],C.right,1.2);
    }
    s.wait(3);
  }
  // A small split/merge tree now uses the actual input evidence and merged tokens.
  const mergeEdges=[line('merge-left-edge',[400,278],[600,363],C.left,1.5,.55),line('merge-right-edge',[880,278],[660,363],C.right,1.5,.55)];
  const mergeName=tex('merge-node',String.raw`\text{merge}`,630,375,27);
  line('merge-to-output',[630,397],[630,409],C.ink,1.4,.6);
  s.wait(7);
});
