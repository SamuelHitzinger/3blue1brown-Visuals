// Desmos script function body. Four sequential visual explanations, one call.
await bridge.flow({operation:'start',scene:{parameters:{n:0},extent:4,objects:[]}});
return await bridge.flow({operation:'push',source:'example',sequence:1,cues:[
  {id:'introduce',durationMs:700,patch:{objects:[{id:'ball',type:'sphere',center:['n',0,0],radius:.6,color:'#298fbd'}]}},
  {id:'move-right',durationMs:1400,patch:{parameters:{n:2}}},
  {id:'connect',durationMs:700,patch:{objects:[{id:'rod',type:'segment',from:[0,0,0],to:['n',0,0],color:'#ed9b35',lineWidth:3}]}},
  {id:'move-back',durationMs:1800,patch:{parameters:{n:-1},objects:[{id:'ball',color:'#a671d1'}]}}
]});
