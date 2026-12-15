export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',easy:'#47D7C8',hard:'#FFAC66'}, x0=-4.25, dx=.145;
  const label=(id,tex,p,c=C.ink,size=.28)=>s.latex(id,{tex,position:p,fontSize:size,fill:c,stroke:'none'});
  const line=(id,p)=>s.line(id,{points:p,stroke:C.ink,strokeWidth:.012});
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  const all=[],local=[],units=[];
  all.push(label('synthetic',String.raw`\text{Synthetic counts}`,[-4.7,3.18],C.ink,.25));
  all.push(label('legend',String.raw`\text{filled = success; outline = failure}`,[2.4,3.18],C.ink,.23));
  const specs=[['A','easy',10,9,2.1],['A','hard',50,20,1.25],['B','easy',50,40,-.4],['B','hard',10,3,-1.25]];
  const groupLabels={};
  for(const [g,cond,n,k,y] of specs){
    const col=C[cond], id=g+'-'+cond;
    const gl=label(id+'-group',g,[-6.15,y],C.ink,.36);
    const name=label(id+'-condition',String.raw`\text{${cond==='easy'?'easier':'harder'}}`,[-5.37,y],col,.22);
    const frac=label(id+'-fraction',String.raw`\frac{${k}}{${n}}=${Math.round(k/n*100)}\%`,[4.85,y],col,.32);
    all.push(gl,name,frac);local.push(name,frac);if(cond==='easy')groupLabels[g]=gl;else local.push(gl);
    for(let i=0;i<n;i++){
      const success=i<k;
      const obj=s.rectangle('unit-'+id+'-'+i,{position:[x0+i*dx,y],width:.111,height:.245,fill:success?col:'none',stroke:col,strokeWidth:.014});
      units.push({obj,g,cond,i,success,n,k,y});all.push(obj);
    }
  }
  s.play(all.map(o=>o.fadeIn()),{duration:.4});s.wait(1);
  s.play(local.map(o=>o.fadeOut()),{duration:.25});
  // First translate each harder-condition construction horizontally without overlap.
  s.play(units.filter(u=>u.cond==='hard').map(u=>u.obj.moveTo([x0+((u.g==='A'?10:50)+u.i)*dx,u.y])),{duration:.7,ease:'smooth'});
  s.play([...units.map(u=>u.obj.moveTo([x0+((u.cond==='hard'?(u.g==='A'?10:50):0)+u.i)*dx,u.g==='A'?1.25:-1.1])),groupLabels.A.moveTo([-5.2,1.25]),groupLabels.B.moveTo([-5.2,-1.1])],{duration:.7,ease:'smooth'});
  const totals=[];
  for(const [g,y] of [['A',1.25],['B',-1.1]]){
    totals.push(line(g+'-denominator',[[x0-.065,y-.57],[x0-.065,y-.64],[x0+59*dx+.065,y-.64],[x0+59*dx+.065,y-.57]]));
    totals.push(label(g+'-population',String.raw`\underbrace{${g==='A'?'10+50':'50+10'}}_{60\;\text{observations}}`,[.1,y-.98],C.ink,.26));
  }
  const easyCompare=label('easier-comparison',String.raw`\text{easier: }90\%>80\%`,[-2.75,2.42],C.easy,.28);
  const hardCompare=label('harder-comparison',String.raw`\text{harder: }40\%>30\%`,[2.7,2.42],C.hard,.28);
  totals.push(easyCompare,hardCompare);
  s.play(totals.map(o=>o.fadeIn()),{duration:.4});
  // Separate lanes allow success membership to be counted without unit crossings.
  const lane=u=>(u.g==='A'?1.25:-1.1)+(u.success?.33:-.33);
  s.play(units.map(u=>u.obj.moveTo([x0+((u.cond==='hard'?(u.g==='A'?10:50):0)+u.i)*dx,lane(u)])),{duration:.4,ease:'smooth'});
  const rank=u=>u.success?(u.cond==='easy'?u.i:(u.g==='A'?9:40)+u.i):(u.g==='A'?29:43)+(u.cond==='easy'?u.i-u.k:(u.g==='A'?1:10)+u.i-u.k);
  s.play(units.map(u=>u.obj.moveTo([x0+rank(u)*dx,lane(u)])),{duration:1,ease:'smooth'});
  s.play(units.map(u=>u.obj.moveTo([x0+rank(u)*dx,u.g==='A'?1.25:-1.1])),{duration:.4,ease:'smooth'});
  const result=[];
  for(const [g,y,k] of [['A',1.25,29],['B',-1.1,43]]){
    result.push(line(g+'-success-bracket',[[x0-.065,y+.25],[x0-.065,y+.34],[x0+(k-1)*dx+.065,y+.34],[x0+(k-1)*dx+.065,y+.25]]));
    result.push(label(g+'-success-count',String.raw`${k}\;\text{successes}`,[x0+(k-1)*dx/2,y+.65],C.ink,.24));
    result.push(label(g+'-aggregate',String.raw`\frac{${k}}{60}`,[5.2,y],C.ink,.48));
  }
  s.play(result.map(o=>o.fadeIn()),{duration:.4});s.wait(2.35);
});
