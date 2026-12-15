export default function author(a) {
  const {C,I,R,S,SR,full,world,xy,mul,shear,lerp,pose,play,until,
    motion,transform,fade,remove,F,line,obj,get,matrix,meshGrid,finish}=a;
  const w=world('main',SR,full,{v:1});
  const result=matrix('result-SR',SR,1660,500,50,'SR =',C.SR);
  const definition=['def-open','def-S','def-R','def-close','map-v',
    'map-arrow','map-S','map-open','map-R','map-v2','map-close'].map(get);
  until(0.6);
  fade([...definition,w.v,w.lv],0,0.6);
  w.vectorOpacity=0;

  const inputS=matrix('s04-input-S',S,1440,260,43,'',C.S,0);
  const inputR=matrix('s04-input-R',R,1740,260,43,'',C.R,0);
  const labelS=F('s04-label-S','S',1440,155,46,C.S,0);
  const labelR=F('s04-label-R','R',1740,155,46,C.R,0);
  const inputDot=F('s04-input-dot','\\cdot',1590,260,43,C.text,0);
  fade([...inputS.h,...inputR.h,labelS,labelR,inputDot],1,0.8);
  until(3);

  // Brackets belong to the helper column; its two separate numeric glyphs
  // are actual traveling copies of R's matching cells.
  function brackets(id,x,y,color) {
    return [
      line(id+'-l',[x-34,y-58],[x-34,y+58],color,2.6,0),
      line(id+'-lt',[x-34,y-58],[x-24,y-58],color,2.6,0),
      line(id+'-lb',[x-34,y+58],[x-24,y+58],color,2.6,0),
      line(id+'-r',[x+34,y-58],[x+34,y+58],color,2.6,0),
      line(id+'-rt',[x+24,y-58],[x+34,y-58],color,2.6,0),
      line(id+'-rb',[x+24,y+58],[x+34,y+58],color,2.6,0)
    ];
  }
  function computeColumn(k,start,resetDuration,shearDuration) {
    const color=k===0?C.e1:C.e2;
    const values=k===0?[0,1]:[-1,0];
    const source=k===0?inputR.col1:inputR.col2;
    const target=k===0?result.col1:result.col2;
    const other=k===0?[w.e2,w.l2]:[w.e1,w.l1];
    const active=k===0?[w.e1,w.l1]:[w.e2,w.l2];
    transform(w,R,resetDuration,'linear',()=>[
      ...other.map(h=>h.animate({opacity:0.32})),
      ...active.map(h=>h.animate({opacity:1}))
    ]);
    const stem='s04-c'+k;
    const x0=1740+(k?43:-43),y0=[229.04,290.96];
    const input=values.map((v,j)=>F(stem+'-in'+j,String(v),x0,y0[j],43,color,1));
    const ib=brackets(stem+'-ib',1475,700,color);
    const hs=F(stem+'-S','S',1378,700,44,C.S,0);
    const eq=F(stem+'-eq','=',1568,700,43,C.text,0);
    play([
      ...input.map((h,j)=>h.moveTo(xy(1475,700+(j?31:-31)))),
      ...source.map(h=>h.animate({opacity:0.35})),
      ...[...ib,hs].map(h=>h.animate({opacity:1})),
      ...target.map(h=>h.animate({opacity:0.22}))
    ],1.1);
    until(start+resetDuration+1.9);
    // Keep the computed output hidden until the geometric operation finishes;
    // an equals sign must never assert an intermediate coordinate as a result.
    const computed=k===0?[1,1]:values;
    const output=computed.map((v,j)=>F(stem+'-out'+j,String(v),1680,700+(j?31:-31),43,color,0));
    const ob=brackets(stem+'-ob',1680,700,color);
    play(hs.animate({scale:1.13}),0.6);
    motion(shearDuration,(e,t)=>{
      const actions=pose(w,mul(shear(e),R));
      if(t===1){
        actions.push(...[eq,...ob,...output].map(h=>h.animate({opacity:1})),
          hs.animate({scale:1}));
      }
      return actions;
    });
    until(start+resetDuration+1.9+0.6+shearDuration+1.5);
    const destX=k?1710:1610;
    play([
      ...output.map((h,j)=>h.moveTo(xy(destX,j?536:464))),
      ...ob.map(h=>h.animate({opacity:0}))
    ],1);
    // Merge traveling values into the exact inherited product-cell objects.
    play([
      ...output.map(h=>h.animate({opacity:0})),
      ...target.map(h=>h.animate({opacity:1,scale:1.13})),
      ...source.map(h=>h.animate({opacity:1}))
    ],0.3);
    play(target.map(h=>h.animate({scale:1})),0.3);
    const helpers=[...input,...ib,hs,eq,...output,...ob];
    fade(helpers,0,0.4);
    remove(helpers);
  }

  computeColumn(0,3,1.5,2);
  // 12.5: first column has been physically placed in the product.
  computeColumn(1,12.5,1.2,1.8);
  // 21.5: the second column is unchanged by the same shear.
  fade([w.e1,w.l1,w.e2,w.l2],1,0.4);
  until(22);

  // A small local world tests the entrywise candidate independently of
  // the healthy composite. Its 2D grid visibly loses its second direction.
  const wrong=matrix('s04-wrong',[0,-1,0,0],1720,700,38,'',C.muted,0);
  const wrongName=F('s04-wrong-name','S\\odot R =',1455,700,40,C.muted,0);
  const insetBox=obj('s04-inset-box','rectangle',{
    position:xy(320,840),width:400/135,height:280/135,
    fill:C.bg,stroke:C.muted,strokeWidth:1.5/135,opacity:0
  });
  const inset={layout:{o:[320,840],unit:40,bounds:[130,710,510,970]}};
  const insetGrid=obj('s04-inset-grid','mesh',{
    ...meshGrid(inset,I,1.6),fill:C.muted,stroke:'none',opacity:0
  });
  const wrongHelpers=[...wrong.h,wrongName,insetBox,insetGrid];
  const inputCells=[...inputS.cells,...inputR.cells];
  // Wrong entries are muted, including both columns.
  play([
    ...wrong.cells.map(h=>h.animate({fill:C.muted})),
    ...wrongHelpers.filter(h=>!wrong.cells.includes(h)).map(h=>h.animate({opacity:1})),
    ...inputCells.map(h=>h.animate({opacity:0.35}))
  ],0.7);
  // Matching entries, rather than columns, are paired in this rejected rule.
  // Each pair brightens together as exactly its corresponding cell appears.
  for(let j=0;j<4;j++){
    const pair=[inputS.cells[j],inputR.cells[j]];
    play([
      ...pair.map(h=>h.animate({opacity:1,scale:1.18})),
      wrong.cells[j].animate({opacity:1})
    ],0.2);
    play([
      ...pair.map(h=>h.animate({scale:1,opacity:j===3?1:0.35})),
      ...(j===3?inputCells.filter(h=>!pair.includes(h)).map(h=>h.animate({opacity:1})):[])
    ],0.25);
  }
  motion(2.2,e=>insetGrid.morphTo(meshGrid(inset,lerp(I,[0,-1,0,0],e),1.6)));
  until(27);
  const strike=line('s04-wrong-strike',[1609,770],[1828,630],C.muted,4,0);
  fade(strike,1,0.5);
  until(28.5);
  fade([...wrongHelpers,strike],0,0.7);
  remove([...wrongHelpers,strike]);

  const rule=F('s04-column-rule','\\operatorname{col}_i(BA)=B\\,\\operatorname{col}_i(A)',1580,860,40,C.text,0);
  fade(rule,1,0.8);
  finish(36);
}
