export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',e1:'#47D7C8',e2:'#FFAC66',area:'#7EA8FF',grid:'#405875'};
  const L=220,B=520,X=120,Z=710,xy=(x,y)=>[x-640,360-y];
  const p=(o,x,y,a=1,k=0)=>xy(o+L*(a*x+k*y),B-L*y);
  const initial=[],sliceEntry=[],quietRows=[],withdraw=[],tiles=[],vertices=[],sliceDots=[],horizontal=[];
  let areaLabel=null,detLabel=null;
  const register=(e,alpha=1,bucket=initial)=>{bucket.push(e.animate({opacity:alpha}));return e;};
  const line=(id,points,color=C.ink,width=1.4,alpha=1,bucket=initial)=>register(s.line(id,{points,stroke:color,strokeWidth:width,opacity:0}),alpha,bucket);
  const label=(id,tex,x,y,size=27,color=C.ink,bucket=initial)=>register(s.latex(id,{tex,position:xy(x,y),fontSize:size,fill:color,stroke:'none',opacity:0}),1,bucket);
  const dot=(id,position,color=C.ink,radius=3.8,bucket=initial)=>register(s.circle(id,{position,radius,fill:color,stroke:'none',opacity:0}),1,bucket);
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});
  s.wait(.1);
  for(let x=0;x<=1280;x+=55)line('grid-x-'+x,[xy(x,50),xy(x,630)],C.grid,.6,.14);
  for(let y=80;y<640;y+=55)line('grid-y-'+y,[xy(0,y),xy(1280,y)],C.grid,.6,.14);
  for(const [name,o,alpha] of [['input',X,.10],['image',Z,.20]]){
    for(let r=0;r<4;r++)for(let c=0;c<4;c++){
      const q=[[c/4,r/4],[(c+1)/4,r/4],[(c+1)/4,(r+1)/4],[c/4,(r+1)/4]];
      const e=register(s.mesh(name+'-tile-'+r+'-'+c,{vertices:q.map(v=>p(o,...v)),triangles:[[0,1,2],[0,2,3]],fill:C.area,stroke:'none',opacity:0}),alpha*((r+c)%2?.65:1));
      if(name==='image')tiles.push({e,q});
    }
    if(name==='input')register(s.path('input-unit-outline',{points:corners.map(v=>p(o,...v)),closed:true,fill:'none',stroke:C.area,strokeWidth:2,opacity:0}),.55);
    for(let j=1;j<6;j++){
      if(j===3)continue;
      let e;
      if(name==='image'){
        e=register(s.line(name+'-row-'+j,{points:[[0,0],[L,0]],position:p(o,0,j/6),stroke:C.ink,strokeWidth:1.2,opacity:0}),.4,sliceEntry);
        horizontal.push({e,y:j/6});
      }else e=line(name+'-row-'+j,[p(o,0,j/6),p(o,1,j/6)],C.ink,1.2,.28,sliceEntry);
      quietRows.push(e);
    }
    let slice;
    if(name==='image'){
      slice=register(s.line(name+'-slice',{points:[[0,0],[L,0]],position:p(o,0,.5),stroke:C.ink,strokeWidth:3.2,opacity:0}),1,sliceEntry);
      horizontal.push({e:slice,y:.5});
    }else slice=line(name+'-slice',[p(o,0,.5),p(o,1,.5)],C.ink,3.2,1,sliceEntry);
    for(let j=0;j<2;j++){
      const e=dot(name+'-slice-end-'+j,p(o,j,.5),C.ink,4,sliceEntry);
      if(name==='image')sliceDots.push({e,x:j});
    }
    for(let j=0;j<4;j++){
      const e=dot(name+'-vertex-'+j,p(o,...corners[j]),C.area,3.8);
      if(name==='image')vertices.push({e,q:corners[j]});
    }
  }
  const left=register(s.line('image-edge-left',{points:[[0,0],[0,L]],position:p(Z,0,0),stroke:C.area,strokeWidth:2,opacity:0}));
  const right=register(s.line('image-edge-right',{points:[[0,0],[0,L]],position:p(Z,1,0),stroke:C.area,strokeWidth:2,opacity:0}));
  for(const [name,y] of [['bottom',0],['top',1]]){
    const e=register(s.line('image-edge-'+name,{points:[[0,0],[L,0]],position:p(Z,0,y),stroke:C.area,strokeWidth:2,opacity:0}));
    horizontal.push({e,y});
  }
  register(s.arrow('input-basis-e1',{points:[p(X,0,0),p(X,1,0)],stroke:C.e1,strokeWidth:3.8,opacity:0}),.8);
  register(s.arrow('input-basis-e2',{points:[p(X,0,0),p(X,0,1)],stroke:C.e2,strokeWidth:3.8,opacity:0}),.8);
  const e1=register(s.arrow('image-basis-e1',{points:[[0,0],[L,0]],position:p(Z,0,0),stroke:C.e1,strokeWidth:3.8,opacity:0}));
  horizontal.push({e:e1,y:0});
  const e2=register(s.arrow('image-basis-e2',{points:[[0,0],[0,L]],position:p(Z,0,0),stroke:C.e2,strokeWidth:3.8,opacity:0}));
  label('input-basis-label-e1','e_1',230,551,27,C.e1);
  label('input-basis-label-e2','e_2',88,455,27,C.e2);
  const e1label=label('image-basis-label-e1',String.raw`M e_1`,820,551,27,C.e1);
  const e2label=label('image-basis-label-e2',String.raw`M e_2`,710,269,27,C.e2);
  const inputLength=label('input-slice-length','1',230,393,25,C.ink,sliceEntry);
  const imageLength=register(s.latex('image-slice-length',{tex:String.raw`\animnum{w}`,numbers:{w:1},numberFormat:{digits:1,decimals:2},position:xy(820,393),fontSize:25,fill:C.ink,stroke:'none',opacity:0}),1,sliceEntry);
  withdraw.push(inputLength,imageLength);
  withdraw.push(line('common-height',[xy(530,300),xy(530,520)],C.ink,1.2,.7,sliceEntry));
  withdraw.push(line('common-height-top',[xy(520,300),xy(540,300)],C.ink,1.2,.7,sliceEntry));
  withdraw.push(line('common-height-bottom',[xy(520,520),xy(540,520)],C.ink,1.2,.7,sliceEntry));
  withdraw.push(label('height-name',String.raw`\text{height}`,530,265,24,C.ink,sliceEntry));
  withdraw.push(label('height-one','1',505,445,27,C.ink,sliceEntry));
  label('input-unit-name',String.raw`\text{one area unit}`,230,192,28);
  label('input-area',String.raw`\text{area}=1`,230,597,28);
  label('coordinate-map',String.raw`M(x,y)=(ax+sy,y)`,840,88,27);
  const matrix=register(s.latex('current-matrix',{tex:String.raw`M=\begin{pmatrix}\animnum{a}&\animnum{s}\\0&1\end{pmatrix}`,numbers:{a:1,s:0},numberFormat:{digits:1,decimals:2},position:xy(840,165),fontSize:30,fill:C.ink,stroke:'none',opacity:0}));
  const mapTo=(a,k,duration)=>{
    const actions=[];
    for(const {e,q} of tiles)actions.push(e.morphTo({kind:'mesh',vertices:q.map(v=>p(Z,...v,a,k)),triangles:[[0,1,2],[0,2,3]]}));
    for(const {e,y} of horizontal)actions.push(e.scaleTo(Math.abs(a)),e.moveTo(p(Z,0,y,a,k)));
    for(const e of [left,right,e2])actions.push(e.morphTo({kind:e===e2?'arrow':'line',points:[[0,0],[L*k,L]]}));
    actions.push(right.moveTo(p(Z,1,0,a,k)));
    for(const {e,q} of vertices)actions.push(e.moveTo(p(Z,...q,a,k)));
    for(const {e,x} of sliceDots)actions.push(e.moveTo(p(Z,x,.5,a,k)));
    actions.push(e1label.moveTo(xy(Z+L*a/2,551)),e2label.moveTo(xy(Z+L*k,269)));
    actions.push(imageLength.countTo({w:Math.abs(a)}),imageLength.moveTo(xy(Z+L*(a+k)/2,393)),matrix.countTo({a,s:k}));
    if(areaLabel)actions.push(areaLabel.countTo({w:Math.abs(a),A:Math.abs(a)}),areaLabel.moveTo(xy(Z+L*(a+k)/2-150,597)));
    if(detLabel)actions.push(detLabel.countTo({d:a}));
    s.play(actions,{duration,ease:'smooth'});
  };
  const orientation=(negative)=>{
    const theta=Math.atan2(1,.7),from=negative?Math.PI:0,R=50;
    const points=Array.from({length:41},(_,i)=>{const a=from+(theta-from)*i/40;return xy(Z+R*Math.cos(a),B-R*Math.sin(a));});
    const arc=s.arrow('orientation-'+(negative?'negative':'positive'),{points,stroke:C.ink,strokeWidth:2.1,opacity:0});
    const sign=s.latex('orientation-sign-'+(negative?'negative':'positive'),{tex:negative?'-':'+',position:xy(negative?646:780,487),fontSize:28,fill:C.ink,stroke:'none',opacity:0});
    return {arc,sign};
  };
  s.play(initial,{duration:.7,ease:'smooth'});s.wait(4);
  s.play(sliceEntry,{duration:.6});s.wait(4);
  mapTo(1,.7,6);s.wait(2);
  areaLabel=s.latex('image-area',{tex:String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\animpart{product}{\animnum{w}\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`,anchor:'area',numbers:{w:1,A:1},numberFormat:{digits:1,decimals:2},position:xy(Z+L*(1+.7)/2-150,597),fontSize:28,fill:C.ink,stroke:'none'});
  s.play(areaLabel.fadeIn(),{duration:.6});s.wait(4);
  mapTo(1.5,.7,6);s.wait(5);
  s.play([...quietRows,...withdraw].map(e=>e.fadeOut()),{duration:1});
  const positive=orientation(false);
  detLabel=s.latex('signed-determinant',{tex:String.raw`\det M=\animnum{d}`,numbers:{d:1.5},numberFormat:{digits:1,decimals:2},position:xy(880,225),fontSize:28,fill:C.ink,stroke:'none',opacity:0});
  s.play([positive.arc.fadeIn(),positive.sign.fadeIn(),detLabel.fadeIn()],{duration:1});s.wait(5);
  s.play([positive.arc.fadeOut(),positive.sign.fadeOut()],{duration:.6});
  mapTo(0,.7,8.4);s.wait(3);
  // At exactly zero all these horizontal primitives have zero length.
  // Their direction is undefined here; selecting pi makes subsequent growth leftward.
  s.play(horizontal.map(({e})=>e.rotateTo([0,0,Math.PI])),{duration:0});
  mapTo(-1.5,.7,8.4);
  const negative=orientation(true);
  s.play([negative.arc.fadeIn(),negative.sign.fadeIn()],{duration:.6});s.wait(6);
  // Preserve both equal signs and the unchanged result at exactly their glyph anchors.
  // The phantom reserves the existing product's width; only one operand is ever visible.
  const stableTerms={area:'area',eq1:'eq1',eq2:'eq2',result:'result'};
  s.play(areaLabel.morphTo({kind:'latex',tex:String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\phantom{-0.00\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`,anchor:'area',numbers:{A:1.5},numberFormat:{digits:1,decimals:2},fontSize:28},{map:stableTerms}),{duration:.5});
  s.play(areaLabel.morphTo({kind:'latex',tex:String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\rlap{\kern0.95em\animpart{magnitude}{|\det M|}}\phantom{-0.00\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`,anchor:'area',numbers:{A:1.5},numberFormat:{digits:1,decimals:2},fontSize:28},{map:stableTerms}),{duration:.5});
  s.wait(8);
});
