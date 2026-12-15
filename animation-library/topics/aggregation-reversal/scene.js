export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',easy:'#47D7C8',hard:'#FFAC66'},x0=-4.25,dx=.145;
  let clock=0;
  const play=(a,d=.5)=>{s.play(a,{duration:d,ease:'smooth'});clock+=d;};
  const until=t=>{s.wait(t-clock);clock=t;};
  const label=(id,tex,p,c=C.ink,size=.28)=>s.latex(id,{tex,position:p,fontSize:size,fill:c,stroke:'none'});
  const line=(id,p,c=C.ink)=>s.line(id,{points:p,stroke:c,strokeWidth:.012});
  const bracket=(id,lo,hi,y,c=C.ink)=>line(id,[[lo,y+.06],[lo,y],[hi,y],[hi,y+.06]],c);
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  const title=label('synthetic',String.raw`\text{Synthetic counts}`,[-4.7,3.18],C.ink,.25);
  const legend=label('legend',String.raw`\text{filled = success; outline = failure}`,[2.4,3.18],C.ink,.23);
  play([title.fadeIn(),legend.fadeIn()],.6);
  const units=[],pop={},local=[];
  // Same unit IDs and outcome membership as proof. Long rows arrange equal batches of ten.
  const initialRank=(g,cond,i,k,n)=>{
    if(n===10)return i;
    const q=k/5,r=10-q;
    return i<k?Math.floor(i/q)*10+i%q:Math.floor((i-k)/r)*10+q+(i-k)%r;
  };
  const population=(g,cond,n,k,y)=>{
    const id=g+'-'+cond,col=C[cond],gl=label(id+'-group',g,[-6.15,y],C.ink,.36),name=label(id+'-condition',String.raw`\text{${cond==='easy'?'easier':'harder'}}`,[-5.37,y],col,.22),arr=[];
    for(let i=0;i<n;i++){
      const pos=initialRank(g,cond,i,k,n),obj=s.rectangle('unit-'+id+'-'+i,{position:[x0+pos*dx,y],width:.111,height:.245,fill:i<k?col:'none',stroke:col,strokeWidth:.014});
      units.push({obj,g,cond,n,k,i,y,success:i<k,initialRank:pos});arr.push(obj);
    }
    pop[id]={g,cond,n,k,y,gl,name,arr};local.push(name);if(cond==='hard')local.push(gl);
    play([gl.fadeIn(),name.fadeIn(),...arr.map(o=>o.fadeIn())],.8);
  };
  const fraction=id=>{const p=pop[id],f=label(id+'-fraction',String.raw`\frac{${p.k}}{${p.n}}=${Math.round(100*p.k/p.n)}\%`,[4.85,p.y],C[p.cond],.32);local.push(f);play(f.fadeIn(),.5);};
  population('A','easy',10,9,2.1);until(3.8);fraction('A-easy');until(7.5);
  population('B','easy',50,40,-.4);fraction('B-easy');until(11.5);
  const batchBrackets=(id)=>{const p=pop[id],out=[];for(let j=0;j<p.n/10;j++)out.push(bracket(id+'-batch-'+j,x0+j*10*dx-.065,x0+(j*10+9)*dx+.065,p.y-.30,C[p.cond]));return out;};
  const easyBatch=[...batchBrackets('A-easy'),...batchBrackets('B-easy'),label('easy-each-ten',String.raw`\text{each ten: }\frac{8}{10}`,[-.6,-1.1],C.easy,.28),label('easy-local-comparison',String.raw`\frac{9}{10}>\frac{8}{10}`,[-.6,.85],C.easy,.4)];
  play(easyBatch.map(o=>o.fadeIn()),.5);until(17.5);play(easyBatch.map(o=>o.fadeOut()),.5);
  population('A','hard',50,20,1.25);fraction('A-hard');until(22.5);
  population('B','hard',10,3,-1.25);fraction('B-hard');until(26);
  const hardBatch=[...batchBrackets('A-hard'),...batchBrackets('B-hard'),label('hard-each-ten',String.raw`\text{each ten: }\frac{4}{10}`,[-.6,.62],C.hard,.28),label('hard-local-comparison',String.raw`\frac{4}{10}>\frac{3}{10}`,[-.6,-2.15],C.hard,.4)];
  play(hardBatch.map(o=>o.fadeIn()),.5);until(31);play(hardBatch.map(o=>o.fadeOut()),.5);
  const comparisons=[label('easier-comparison',String.raw`\text{A vs B, easier: }90\%>80\%`,[-2.8,2.65],C.easy,.25),label('harder-comparison',String.raw`\text{harder: }40\%>30\%`,[2.85,2.65],C.hard,.25)];
  play(comparisons.map(o=>o.fadeIn()),.5);
  const mixture=[];
  for(const [id,p] of Object.entries(pop)){
    mixture.push(bracket(id+'-sample-span',x0-.065,x0+(p.n-1)*dx+.065,p.y-.28,C[p.cond]));
    mixture.push(label(id+'-sample-n',String.raw`n=${p.n}`,[x0+(p.n-1)*dx/2,p.y-.54],C[p.cond],.22));
  }
  play(mixture.map(o=>o.fadeIn()),.6);until(39);
  play([...local,...mixture].map(o=>o.fadeOut()),.6);
  play(units.filter(u=>u.cond==='hard').map(u=>u.obj.moveTo([x0+((u.g==='A'?10:50)+u.initialRank)*dx,u.y])),2.2);
  play([...units.map(u=>u.obj.moveTo([x0+((u.cond==='hard'?(u.g==='A'?10:50):0)+u.initialRank)*dx,u.g==='A'?1.25:-1.1])),pop['A-easy'].gl.moveTo([-5.2,1.25]),pop['B-easy'].gl.moveTo([-5.2,-1.1])],1.8);
  const totalBrackets=[],sums=[];
  for(const [g,y] of [['A',1.25],['B',-1.1]]){
    totalBrackets.push(bracket(g+'-denominator',x0-.065,x0+59*dx+.065,y-.64));
    sums.push(label(g+'-population',g==='A'?'10+50=60':'50+10=60',[.1,y-1.0],C.ink,.28));
  }
  play([...totalBrackets,...sums].map(o=>o.fadeIn()),.6);until(47);
  const lane=u=>(u.g==='A'?1.25:-1.1)+(u.success?.33:-.33);
  play(units.map(u=>u.obj.moveTo([x0+((u.cond==='hard'?(u.g==='A'?10:50):0)+u.initialRank)*dx,lane(u)])),.8);
  const finalRank=u=>u.success?(u.cond==='easy'?u.i:(u.g==='A'?9:40)+u.i):(u.g==='A'?29:43)+(u.cond==='easy'?u.i-u.k:(u.g==='A'?1:10)+u.i-u.k);
  play(units.map(u=>u.obj.moveTo([x0+finalRank(u)*dx,lane(u)])),2.6);
  play(units.map(u=>u.obj.moveTo([x0+finalRank(u)*dx,u.g==='A'?1.25:-1.1])),.8);
  const results=[];
  for(const [g,y,k] of [['A',1.25,29],['B',-1.1,43]]){
    results.push(line(g+'-success-bracket',[[x0-.065,y+.25],[x0-.065,y+.34],[x0+(k-1)*dx+.065,y+.34],[x0+(k-1)*dx+.065,y+.25]]));
    results.push(label(g+'-success-count',String.raw`${k}\;\text{successes}`,[x0+(k-1)*dx/2,y+.65],C.ink,.24));
    results.push(label(g+'-aggregate',String.raw`\frac{${k}}{60}`,[5.2,y],C.ink,.48));
  }
  play(results.map(o=>o.fadeIn()),.6);until(56);play(sums.map(o=>o.fadeOut()),.3);
  const weights=[label('A-easy-weight',String.raw`\text{easier weight: }\frac{10}{60}`,[-.1,.25],C.easy,.29),label('B-easy-weight',String.raw`\text{easier weight: }\frac{50}{60}`,[-.1,-2.1],C.easy,.29)];
  play(weights.map(o=>o.fadeIn()),.5);until(61);play(weights.map(o=>o.fadeOut()),.3);
  const complete=[label('A-complete',String.raw`\frac{9+20}{10+50}=\frac{29}{60}`,[.1,.25],C.ink,.29),label('B-complete',String.raw`\frac{40+3}{50+10}=\frac{43}{60}`,[.1,-2.1],C.ink,.29)];
  play(complete.map(o=>o.fadeIn()),.6);until(67);
  play(title.fadeOut(),.3);
  const reversal=label('reversal-name',String.raw`\text{Simpson's reversal}`,[-4.7,3.18],C.ink,.25);
  const caution=label('causal-limit',String.raw`\text{These synthetic comparisons alone do not identify a causal effect.}`,[0,-2.87],C.ink,.23);
  play([reversal.fadeIn(),caution.fadeIn()],.6);until(76);
});
