// WORK IN PROGRESS: construction helpers only; not a review candidate or frozen source.
// Resume by adding the 82-second schedule in full-plan.md and verifying all geometry.
export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',A:'#47D7C8',a:'#FFAC66',quiet:'#A8B2C7'};
  const label=(id,tex,position,color=C.ink,size=.31,opacity=0)=>s.latex(id,{tex,position,fontSize:size,fill:color,stroke:'none',opacity});
  const line=(id,points,color=C.ink,width=.016,opacity=0)=>s.line(id,{points,stroke:color,strokeWidth:width,opacity});
  const bracket=(id,left,right,y,color=C.ink)=>line(id,[[left,y+.1],[left,y],[right,y],[right,y+.1]],color);
  s.play(s.camera.to2D({height:8,target:[0,0,0]}),{duration:0});
  // Replacements deliberately separate old and new operand glyph layers.
  // Common multiplication/equality/plus/fraction-bar objects remain independently anchored.
  function replaceOperands(changes,duration=.8){
    s.play(changes.map(({object})=>object.fadeOut()),{duration:duration/2});
    s.play(changes.map(({object,tex,size=.31})=>object.morphTo({kind:'latex',tex,fontSize:size})),{duration:0});
    s.play(changes.map(({object})=>object.fadeIn()),{duration:duration/2});
  }
  function contributionExpression(prefix,center,color){
    return {
      factor:label(prefix+'-factor','4',[center-.72,-1.43],color,.30),
      multiplication:label(prefix+'-multiply',String.raw`\cdot`,[center-.13,-1.43],color,.30),
      weight:label(prefix+'-weight','2',[center+.32,-1.43],color,.30),
      equals:label(prefix+'-equals','=',[center+.79,-1.43],color,.30),
      result:label(prefix+'-result','8',[center+1.23,-1.43],color,.30)
    };
  }
  const originalModel=label('model',String.raw`\text{Haploid, asexual; no mutation or migration}`,[0,3.18],C.quiet,.25);
  const originalFrequency=label('initial-frequency',String.raw`p=\frac{4}{4+8}=\frac13`,[0,2.59],C.ink,.36);
  const parents=[];
  for(let i=0;i<12;i++){
    const allele=i<4?'A':'a',index=i<4?i+1:i-3,id=allele+index,x=-5.5+i;
    const mark=s.circle('parent-'+id,{position:[x,1.25],radius:.27,fill:'#080D18',stroke:C[allele],strokeWidth:.024,opacity:0});
    const glyph=label('parent-label-'+id,allele+'_{'+index+'}',[x,1.25],C[allele],.28);
    parents.push({id,allele,x,mark,glyph});
  }
  // Intentionally no published lesson schedule in this draft yet.
});
