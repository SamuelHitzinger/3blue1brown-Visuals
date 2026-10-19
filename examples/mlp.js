// Three layers: 3 inputs -> 4 sigmoid hidden units -> 2 sigmoid outputs.
// All displayed activations come from these actual fixed weights and biases.
calculator.setBlank();
calculator.updateSettings({showGrid:false,showXAxis:false,showYAxis:false,expressionsCollapsed:true,settingsMenu:false,zoomButtons:false,fontSize:16});
calculator.setMathBounds({left:-9,right:10,bottom:-6.8,top:6.7});
const W=[[1.2,-0.8,0.6],[-0.7,1.4,0.3],[0.9,0.5,-1.1],[-1.0,0.8,1.3]];
const B=[-0.3,0.1,0.2,-0.5];
const V=[[1.1,-0.8,0.7,0.4],[-0.6,1.2,-0.5,1.0]];
const C=[-0.4,-0.3];
const E=[];
const expr=(id,latex,rest={})=>E.push({id,latex,secret:true,...rest});
const label=(id,x,y,text,color='#26364a',size='1')=>expr(id,`(${x},${y})`,{showLabel:true,label:text,pointSize:'0',pointOpacity:'1',labelSize:size,color});
const ref=(letter,i)=>`${letter}_{${i+1}}`;
const dyn=v=>'${'+v+'}';
expr('time','q=5.8',{secret:false,sliderBounds:{min:'0',max:'8'}});
expr('phase','p=\\operatorname{mod}(q,8)');
expr('sample','n=\\operatorname{floor}(q/8)');
expr('sigmoid','s(x)=1/(1+e^{-x})',{hidden:true});
expr('gate_hidden','g=\\min(1,\\max(0,(p-2.5)/0.65))');
expr('gate_output','j=\\min(1,\\max(0,(p-5)/0.65))');
expr('progress1','u=\\min(1,\\max(0,(p-0.65)/1.85))');
expr('progress2','v=\\min(1,\\max(0,(p-3.3)/1.7))');
['0.5+0.45\\sin(1.1n+0.3)','0.5+0.45\\cos(0.7n+0.6)','0.5+0.45\\sin(0.8n+1.2)'].forEach((formula,i)=>expr(`input${i}`,`${ref('a',i)}=${formula}`));
W.forEach((weights,i)=>{
  expr(`sum${i}`,`${ref('z',i)}=${weights.map((w,k)=>`(${w})${ref('a',k)}`).join('+')}+(${B[i]})`);
  expr(`hidden${i}`,`${ref('h',i)}=s(${ref('z',i)})`);
});
V.forEach((weights,i)=>{
  expr(`outsum${i}`,`${ref('b',i)}=${weights.map((w,k)=>`(${w})${ref('h',k)}`).join('+')}+(${C[i]})`);
  expr(`output${i}`,`${ref('o',i)}=s(${ref('b',i)})`);
});
const layers=[{x:-6,ys:[2.6,0,-2.6],letter:'a',gate:'1',prefix:'x'}, {x:0,ys:[3.9,1.3,-1.3,-3.9],letter:'h',gate:'g',prefix:'h'}, {x:6,ys:[1.7,-1.7],letter:'o',gate:'j',prefix:'y'}];
// Connections and moving packets are rendered before nodes, preserving occlusion.
[W,V].forEach((matrix,L)=>{
  const source=layers[L],target=layers[L+1],f=L===0?'u':'v';
  const active=L===0?'\\{0.65<p<2.5:1,0\\}':'\\{3.3<p<5:1,0\\}';
  matrix.forEach((row,i)=>row.forEach((w,k)=>{
    const x=source.x,y=source.ys[k],dx=target.x-x,dy=target.ys[i]-y;
    const color=w>=0?'#3b77b7':'#d38a43';
    expr(`edge${L}_${i}_${k}`,`(${x}+${dx}t,${y}+(${dy})t)`,{parametricDomain:{min:'0',max:'1'},color,lineWidth:String(0.6+Math.abs(w)*1.7),lineOpacity:'0.24'});
    expr(`packet${L}_${i}_${k}`,`(${x}+${dx}${f},${y}+(${dy})${f})`,{color,pointSize:`4+9${ref(source.letter,k)}`,pointOpacity:active});
  }));
});
layers.forEach((layer,L)=>layer.ys.forEach((y,i)=>{
  const val=ref(layer.letter,i),round=ref(['c','d','f'][L],i),gate=layer.gate;
  expr(`rounded${L}_${i}`,`${round}=\\operatorname{round}(100(${val}))/100`);
  expr(`white${L}_${i}`,`(x-(${layer.x}))^2+(y-(${y}))^2\\le0.59^2`,{color:'#ffffff',fillOpacity:'1',lineOpacity:'0'});
  expr(`rim${L}_${i}`,`(x-(${layer.x}))^2+(y-(${y}))^2=0.56^2`,{color:'#7c909f',lineWidth:'1.5',lineOpacity:'0.9'});
  expr(`fill${L}_${i}`,`(x-(${layer.x}))^2+(y-(${y}))^2\\le(0.1+0.43(${val})(${gate}))^2`,{color:'#159c91',fillOpacity:`0.15+0.8(${val})(${gate})`,lineOpacity:'0'});
  label(`value${L}_${i}`,layer.x,y,`${layer.prefix}${['₁','₂','₃','₄'][i]} = ${dyn(round)}`,'#133b46','0.95');
  if(L>0) E[E.length-1].latex+=`\\{p>=${L===1?2.5:5}\\}`;
}));
label('header_input',-6,5.5,'INPUT · 3','#365b73','1.2');
label('header_hidden',0,5.5,'HIDDEN · 4','#365b73','1.2');
label('header_output',6,5.5,'OUTPUT · 2','#365b73','1.2');
label('hidden_subtitle',0,4.9,'weighted sum → sigmoid','#647583','0.9');
label('output_subtitle',6,4.9,'weighted sum → sigmoid','#647583','0.9');
label('stage_input',-6,-4.3,'New inputs held for each pass','#647583','0.85');
label('output_live',6,-3.2,'Activation strength = fill size','#159c91','0.85');
label('weight_positive',-5,-5.35,'Blue connection: positive weight','#3b77b7','0.85');
label('weight_negative',-5,-5.9,'Orange connection: negative weight','#d38a43','0.85');
expr('zround','z_{r}=\\operatorname{round}(100z_{1})/100');
label('arithmetic',2,-5.35,`h₁: 1.2x₁ − 0.8x₂ + 0.6x₃ − 0.3 = ${dyn('z_{r}')}`,'#365b73','0.9');
label('sigmoid_label',2,-5.9,`sigmoid(${dyn('z_{r}')}) = ${dyn('d_{1}')}`,'#159c91','0.9');
// Separate stage labels share a fixed anchor; visibility follows causal phase.
[['stage1','1 · INPUT → HIDDEN','p<2.5'],['stage2','2 · HIDDEN ACTIVATIONS','2.5<=p<3.3'],['stage3','3 · HIDDEN → OUTPUT','3.3<=p<5'],['stage4','4 · OUTPUT ACTIVATIONS','p>=5']].forEach(([id,text,test])=>{
  expr(id,`(0,6.25)\\{${test}\\}`,{pointSize:'0',pointOpacity:'1',showLabel:true,label:text,labelSize:'1.05',color:'#26364a'});
});
expr('note','',{type:'text',text:'3-layer MLP: 3 inputs, 4 hidden sigmoid units, 2 sigmoid outputs. Fixed weights; inference only, not training. Inputs change once per 8-second pass. Blue/orange edges denote positive/negative weights. Fill grows as each layer activates. q controls time.',secret:false});
calculator.setExpressions(E);
await bridge.batch({experimental:true,ticker:{handlerLatex:'q\\to q+0.04',minStepLatex:'40',playing:false,open:false}});
return {architecture:[3,4,2],expressions:E.length,weights:W,hiddenBiases:B,outputWeights:V,outputBiases:C,cycleSeconds:8};
