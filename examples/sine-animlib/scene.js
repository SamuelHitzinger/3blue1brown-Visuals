// Original sine transformation lesson using the unmodified animlib scene API.
const METRICS={"0":[-0.211,-0.344,0.21,0.344],"1":[-0.167,-0.333,0.177,0.333],"2":[-0.2,-0.333,0.199,0.333],"3":[-0.208,-0.3435,0.207,0.3435],"-\\pi":[-0.59,-0.2615,0.677,0.1805],"-\\frac{\\pi}{2}":[-0.81,-0.8965,0.774,0.8965],"\\frac{\\pi}{2}":[-0.385,-0.8965,0.385,0.8965],"\\pi":[-0.266,-0.221,0.288,0.221],"\\frac{3\\pi}{2}":[-0.635,-1.0135,0.635,1.0135],"2\\pi":[-0.485,-0.3385,0.538,0.3385],"\\frac{5\\pi}{2}":[-0.635,-1.014,0.635,1.014],"3\\pi":[-0.493,-0.3435,0.538,0.3435],"y=\\sin x":[-1.8740999999999999,-0.437,1.8451,0.437],"\\text{Follow one crest.}":[-3.611,-0.3525,3.557,0.3525],"\\text{Double every height.}":[-4.4405,-0.45,4.3885,0.45],"1\\longrightarrow2":[-1.5138,-0.3385,1.5458,0.3385],"y=2\\sin x":[-2.2074499999999997,-0.437,2.1784499999999998,0.437],"\\text{Twice the frequency. Half the period.}":[-7.94,-0.4545,7.897,0.4545],"2\\pi\\longrightarrow\\pi":[-1.8668,-0.3385,1.9198,0.3385],"y=2\\sin(2x)":[-2.7631,-0.5,2.6891,0.5],"\\text{Subtract inside: shift right.}":[-5.761,-0.4555,5.737,0.4555],"+\\frac{\\pi}{2}\\ \\text{in }x":[-1.791,-0.8965,1.797,0.8965],"y=2\\sin\\!\\left(2(x-\\tfrac{\\pi}{2})\\right)":[-4.2537,-0.5995,4.1217,0.5995],"\\text{Add outside: shift up.}":[-4.628,-0.455,4.581,0.455],"+1\\ \\text{in }y":[-1.495,-0.437,1.557,0.437],"y=2\\sin\\!\\left(2(x-\\tfrac{\\pi}{2})\\right)+1":[-5.1149,-0.5995,5.0629,0.5995],"\\text{Same sine wave. Four transformations.}":[-8.3125,-0.3635,8.2885,0.3635],"\\text{Amplitude }2":[-2.663,-0.455,2.644,0.455],"\\text{Period }\\pi":[-1.8085,-0.3525,1.8385,0.3525],"\\text{Right }\\pi/2":[-2.1125,-0.5,2.0885,0.5],"\\text{Up }1":[-1.003,-0.4385,0.955,0.4385],"y=1":[-1.1408,-0.4355,1.0888,0.4355],"-2":[-0.555,-0.292,0.588,0.374],"-1":[-0.555,-0.292,0.566,0.374],"x":[-0.251,-0.2265,0.236,0.2265],"y":[-0.224,-0.3235,0.251,0.3235]};
export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',wave:'#7EA8FF',amp:'#47D7C8',freq:'#FFAC66',phase:'#C7A0FF',shift:'#F2D479',grid:'#405875'};
  const xy=(x,y)=>[(x-640)/90,(360-y)/90];
  const P=(x,y)=>xy(365+85*x,425-60*y);
  const smooth=t=>t*t*t*(10-15*t+6*t*t);
  let cursor=0,serial=0;
  const id=name=>name+'-'+serial++;
  function hold(frame){s.wait((frame-cursor)/30);cursor=frame;}
  function play(frame,fn){let n=frame-cursor;for(let i=1;i<=n;i++)s.play(fn(smooth(i/n),i/n),{duration:1/30,ease:'linear'});cursor=frame;}
  function line(name,a,b,color=C.ink,width=1.5,opacity=1){return s.line(id(name),{points:[a,b],stroke:color,strokeWidth:width/90,opacity});}
  function label(tex,x,y,h,color=C.ink){const m=METRICS[tex],f=h/(m[3]-m[1])/90;return s.latex(id('label'),{tex,fontSize:f,position:xy(x-m[0]*f*90,y+m[3]*f*90),fill:color,stroke:'none'});}
  function center(tex,cx,y,h,color=C.ink){const m=METRICS[tex],w=(m[2]-m[0])*h/(m[3]-m[1]);return label(tex,cx-w/2,y,h,color);}
  function curve(A,B,h,k,width=4.2){
    // Shared mesh topology means vertex correspondence is exact, unlike outline morphs.
    const vertices=[],triangles=[];
    for(let i=0;i<=160;i++){
      const x=-Math.PI+i*(4*Math.PI)/160,y=A*Math.sin(B*(x-h))+k;
      const slope=60*A*B*Math.cos(B*(x-h))/85;
      const nx=-slope/Math.hypot(1,slope)*width/2,ny=width/2/Math.hypot(1,slope);
      const p=P(x,y);vertices.push([p[0]+nx/90,p[1]+ny/90],[p[0]-nx/90,p[1]-ny/90]);
      if(i<160){const j=i*2;triangles.push([j,j+1,j+2],[j+1,j+3,j+2]);}
    }
    // 0.000001 scene units = 0.00009 pixels; compact serialized scene below 8 MiB.
    return {kind:'mesh',vertices:vertices.map(p=>p.map(v=>Math.round(v*1e6)/1e6)),triangles};
  }
  function ghost(A,B,h,k){const {kind,...g}=curve(A,B,h,k,2);return s.mesh(id('before'),{...g,fill:C.ink,stroke:'none',opacity:.19});}
  function brace(name,x1,x2,y,color){return s.path(id(name),{points:[P(x1,y-.10),P(x1,y),P(x2,y),P(x2,y-.10)],stroke:color,strokeWidth:2/90,fill:'none'});}
  function arrow(name,a,b,color){return s.arrow(id(name),{points:[a,b],stroke:color,strokeWidth:3.2/90});}
  function dynamic(tex,value,color){return s.latex(id('live-equation'),{tex,numbers:{v:value},numberFormat:{digits:1,decimals:2},fontSize:.57,position:xy(640,85),fill:color,stroke:'none'});}
  function replaceEq(tex,color=C.ink){s.remove(eq);eq=center(tex,640,60,43,color);}
  function caption(tex,color){if(cap)s.remove(cap);cap=center(tex,640,617,28,color);}
  // Grid is created first to keep every annotation and curve in front.
  for(let j=-4;j<=12;j++){
    const x=j*Math.PI/4;line('grid-x',P(x,-2.6),P(x,3.6),C.grid,j%2? .75:1,j%2?.25:.65);
  }
  for(let j=-5;j<=7;j++)line('grid-y',P(-Math.PI,j/2),P(3*Math.PI,j/2),C.grid,j%2?.75:1,j%2?.25:.65);
  line('x-axis',P(-Math.PI,0),P(3*Math.PI,0),C.ink,1.5,.85);
  line('y-axis',P(0,-2.6),P(0,3.6),C.ink,1.5,.85);
  const ticks=[[-1,String.raw`-\pi`],[-.5,String.raw`-\frac{\pi}{2}`],[.5,String.raw`\frac{\pi}{2}`],[1,String.raw`\pi`],[1.5,String.raw`\frac{3\pi}{2}`],[2,String.raw`2\pi`],[2.5,String.raw`\frac{5\pi}{2}`],[3,String.raw`3\pi`]];
  for(const [v,tex]of ticks){const x=365+85*v*Math.PI;center(tex,x,441,tex.includes('frac')?28:21);}
  for(const v of [-2,-1,1,2,3])label(String(v),338,425-60*v-9,18);
  label('0',343,438,19);label('x',1191,416,24);label('y',354,180,24);
  let eq=center(String.raw`y=\sin x`,640,60,43),cap=null;
  caption(String.raw`\text{Follow one crest.}`,C.ink);
  const {kind,...initial}=curve(1,1,0,0);
  const wave=s.mesh('sine-wave',{...initial,fill:C.wave,stroke:'none'});
  const dot=s.circle('tracked-crest',{radius:5.4/90,position:P(Math.PI/2,1),fill:C.amp,stroke:C.ink,strokeWidth:1.2/90});
  s.play([wave.animate({opacity:0}),dot.animate({opacity:0})],{duration:0});
  play(30,e=>[wave.animate({opacity:e}),dot.animate({opacity:e})]);hold(90);

  // Amplitude: each x stays fixed and each y doubles.
  let before=ghost(1,1,0,0);
  caption(String.raw`\text{Double every height.}`,C.amp);
  s.remove(eq);eq=dynamic(String.raw`y=\animnum{v}\sin x`,1,C.amp);
  const ampGuide=line('height',P(Math.PI/2,0),P(Math.PI/2,1),C.amp,2.3);
  let note=center(String.raw`1\longrightarrow2`,985,151,29,C.amp);
  hold(102);
  play(174,e=>{const A=1+e;return [wave.morphTo(curve(A,1,0,0)),dot.moveTo(P(Math.PI/2,A)),ampGuide.morphTo({kind:'line',points:[P(Math.PI/2,0),P(Math.PI/2,A)]}),eq.countTo({v:A})];});
  replaceEq(String.raw`y=2\sin x`,C.amp);hold(255);
  s.remove(ampGuide);s.remove(before);s.remove(note);

  // Horizontal compression: a crest moves from pi/2 to pi/4, period 2pi to pi.
  before=ghost(2,1,0,0);
  caption(String.raw`\text{Twice the frequency. Half the period.}`,C.freq);
  s.remove(eq);eq=dynamic(String.raw`y=2\sin(\animnum{v}x)`,1,C.freq);
  const period=brace('period',0,2*Math.PI,-2.05,C.freq);
  note=center(String.raw`2\pi\longrightarrow\pi`,975,151,29,C.freq);
  const compress=arrow('compress',P(Math.PI/2,2.7),P(Math.PI/4,2.7),C.freq);
  hold(270);
  play(345,e=>{const B=1+e;return [wave.morphTo(curve(2,B,0,0)),dot.moveTo(P(Math.PI/(2*B),2)),period.morphTo({kind:'path',points:[P(0,-2.15),P(0,-2.05),P(2*Math.PI/B,-2.05),P(2*Math.PI/B,-2.15)]}),eq.countTo({v:B})];});
  replaceEq(String.raw`y=2\sin(2x)`,C.freq);hold(450);
  s.remove(period);s.remove(before);s.remove(note);s.remove(compress);

  // Phase: preserve shape, translate all x-coordinates to the right by pi/2.
  before=ghost(2,2,0,0);
  caption(String.raw`\text{Subtract inside: shift right.}`,C.phase);
  s.remove(eq);eq=dynamic(String.raw`y=2\sin\!\left(2(x-\animnum{v}\pi)\right)`,0,C.phase);
  note=center(String.raw`+\frac{\pi}{2}\ \text{in }x`,985,142,37,C.phase);
  const phaseArrow=arrow('phase-shift',P(Math.PI/4,2.7),P(3*Math.PI/4,2.7),C.phase);
  const phaseStart=line('phase-start',P(Math.PI/4,2.05),P(Math.PI/4,2.6),C.phase,1.2,.6);
  hold(462);
  play(534,e=>{const h=e*Math.PI/2;return [wave.morphTo(curve(2,2,h,0)),dot.moveTo(P(Math.PI/4+h,2)),eq.countTo({v:e/2})];});
  replaceEq(String.raw`y=2\sin\!\left(2(x-\tfrac{\pi}{2})\right)`,C.phase);hold(630);
  s.remove(phaseArrow);s.remove(phaseStart);s.remove(before);s.remove(note);

  // Vertical translation: whole wave and its midline move up together.
  before=ghost(2,2,Math.PI/2,0);
  caption(String.raw`\text{Add outside: shift up.}`,C.shift);
  s.remove(eq);eq=dynamic(String.raw`y=2\sin\!\left(2(x-\tfrac{\pi}{2})\right)+\animnum{v}`,0,C.shift);
  note=center(String.raw`+1\ \text{in }y`,985,151,29,C.shift);
  const midline=line('midline',P(-Math.PI,0),P(3*Math.PI,0),C.shift,1.6,.55);
  const upArrow=arrow('vertical-shift',P(3*Math.PI/4+.28,2),P(3*Math.PI/4+.28,3),C.shift);
  hold(642);
  play(714,e=>[wave.morphTo(curve(2,2,Math.PI/2,e)),dot.moveTo(P(3*Math.PI/4,2+e)),midline.moveTo([0,60*e/90]),eq.countTo({v:e})]);
  replaceEq(String.raw`y=2\sin\!\left(2(x-\tfrac{\pi}{2})\right)+1`,C.ink);hold(780);
  s.remove(upArrow);s.remove(before);s.remove(note);s.remove(cap);

  // Retain the same wave and crest; summarize measured quantities, not a new slide.
  cap=center(String.raw`\text{Same sine wave. Four transformations.}`,640,611,26);
  label(String.raw`\text{Amplitude }2`,145,665,24,C.amp);
  label(String.raw`\text{Period }\pi`,440,665,24,C.freq);
  label(String.raw`\text{Right }\pi/2`,700,665,24,C.phase);
  label(String.raw`\text{Up }1`,1030,665,24,C.shift);
  label(String.raw`y=1`,1176,354,21,C.shift);
  hold(900);
});
