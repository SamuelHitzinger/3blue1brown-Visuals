const __narration=(()=>{const data=JSON.parse("{\"audioAssetId\":\"4637800f45015e67b8593f98123a2a8eec0b3a73d8f19126c40b4b1987909401.beat-1\",\"endMode\":\"advance\",\"durationSec\":25.263333333333332,\"words\":{\"beat-1.u1.w1\":[0.058,0.279],\"beat-1.u1.w2\":[0.325,0.406],\"beat-1.u1.w3\":[0.453,0.476],\"beat-1.u1.w4\":[0.546,0.766],\"beat-1.u1.w5\":[0.801,1.486],\"beat-1.u1.w6\":[1.927,2.136],\"beat-1.u1.w7\":[2.171,2.345],\"beat-1.u1.w8\":[2.426,3.1],\"beat-1.u1.w9\":[3.158,3.553],\"beat-1.u1.w10\":[3.704,3.889],\"beat-1.u1.w11\":[3.947,4.272],\"beat-1.u1.w12\":[4.354,4.528],\"beat-1.u1.w13\":[4.644,4.748],\"beat-1.u1.w14\":[4.818,5.143],\"beat-1.u1.w15\":[5.666,5.782],\"beat-1.u1.w16\":[5.84,6.2],\"beat-1.u1.w17\":[6.235,6.536],\"beat-1.u1.w18\":[6.571,6.687],\"beat-1.u1.w19\":[6.769,7.024],\"beat-1.u1.w20\":[7.07,7.314],\"beat-1.u1.w21\":[7.93,8.162],\"beat-1.u1.w22\":[8.208,8.464],\"beat-1.u1.w23\":[8.557,9.067],\"beat-1.u1.w24\":[9.137,9.543],\"beat-1.u1.w25\":[9.671,9.834],\"beat-1.u1.w26\":[9.892,10.147],\"beat-1.u1.w27\":[10.194,10.426],\"beat-1.u1.w28\":[10.461,10.519],\"beat-1.u1.w29\":[10.565,10.704],\"beat-1.u1.w30\":[10.762,11.053],\"beat-1.u1.w31\":[11.088,11.146],\"beat-1.u1.w32\":[11.18,11.32],\"beat-1.u1.w33\":[11.378,11.819],\"beat-1.u1.w34\":[12.307,12.539],\"beat-1.u1.w35\":[12.608,12.91],\"beat-1.u1.w36\":[12.992,13.235],\"beat-1.u1.w37\":[13.282,13.7],\"beat-1.u1.w38\":[13.746,13.816],\"beat-1.u1.w39\":[13.897,14.071],\"beat-1.u1.w40\":[14.153,14.257],\"beat-1.u1.w41\":[14.315,14.338],\"beat-1.u1.w42\":[14.408,14.733],\"beat-1.u1.w43\":[15.186,15.314],\"beat-1.u1.w44\":[15.372,15.441],\"beat-1.u1.w45\":[15.499,15.766],\"beat-1.u1.w46\":[15.801,15.871],\"beat-1.u1.w47\":[15.929,15.952],\"beat-1.u1.w48\":[16.01,16.509],\"beat-1.u2.w1\":[17.055458333333334,17.264458333333334],\"beat-1.u2.w2\":[17.310458333333333,17.380458333333333],\"beat-1.u2.w3\":[17.426458333333333,17.531458333333333],\"beat-1.u2.w4\":[17.589458333333333,18.076458333333335],\"beat-1.u2.w5\":[18.436458333333334,18.576458333333335],\"beat-1.u2.w6\":[18.634458333333335,18.715458333333334],\"beat-1.u2.w7\":[18.784458333333333,19.017458333333334],\"beat-1.u2.w8\":[19.052458333333334,19.121458333333333],\"beat-1.u2.w9\":[19.168458333333334,19.690458333333332],\"beat-1.u2.w10\":[19.748458333333332,20.050458333333335],\"beat-1.u2.w11\":[20.096458333333334,20.456458333333334],\"beat-1.u2.w12\":[20.514458333333334,20.665458333333333],\"beat-1.u2.w13\":[20.712458333333334,21.199458333333332],\"beat-1.u2.w14\":[21.536458333333336,21.745458333333332],\"beat-1.u2.w15\":[21.80345833333333,21.919458333333335],\"beat-1.u2.w16\":[21.966458333333335,22.035458333333334],\"beat-1.u2.w17\":[22.11745833333333,22.616458333333334],\"beat-1.u2.w18\":[22.651458333333334,22.987458333333333],\"beat-1.u2.w19\":[23.022458333333333,23.220458333333333],\"beat-1.u2.w20\":[23.278458333333333,23.359458333333333],\"beat-1.u2.w21\":[23.417458333333332,23.649458333333335],\"beat-1.u2.w22\":[23.696458333333332,23.916458333333335],\"beat-1.u2.w23\":[23.963458333333335,24.206458333333334],\"beat-1.u2.w24\":[24.264458333333334,24.671458333333334]}}");const get=(id,index)=>{if(!Object.hasOwn(data.words,id))throw new Error('Unknown narration word ID: '+id);return data.words[id][index];};return Object.freeze({audioAssetId:data.audioAssetId,endMode:data.endMode,durationSec:data.durationSec,start:id=>get(id,0),end:id=>get(id,1)});})();
export default scene({mode:'2d',orbit:false,background:Color.BLACK,audio:__narration.audioAssetId,end:__narration.endMode},s=>{
 const start=id=>__narration.start(id), end=id=>__narration.end(id);
 const w=(u,n)=>`beat-1.u${u}.w${n}`;
 let cursor=0;
 const waitTo=t=>{if(t>cursor){s.wait(t-cursor);cursor=t;}};
 const playTo=(t,actions)=>{s.play(actions,{duration:t-cursor,ease:'smooth'});cursor=t;};
 s.play(s.camera.to2D({target:[3.5,3.5,0],height:12.6}),{duration:0});
 const pieces=[],nums=[],marks=[];
 function piece(i){
  const body=s.path(`triangle-${i}-body`,{points:[[0,0],[3,0],[0,4]],closed:true,fill:Color.BLUE_E,stroke:Color.BLUE,strokeWidth:.045});
  const mark=s.path(`triangle-${i}-right`,{points:[[.28,0],[.28,.28],[0,.28]],stroke:Color.WHITE,strokeWidth:.025,opacity:i===1?0:1});
  const center=s.circle(`triangle-${i}-center`,{radius:.01,position:[.85,1.15],opacity:0});
  const g=s.group(`triangle-${i}`,[body,mark,center],{position:[2,1.5],opacity:0});
  const num=s.text(`triangle-${i}-number`,{text:String(i),fontSize:.55,fill:Color.BLUE_A,opacity:0});
  s.attach(num,center,{offset:[0,0,0]});
  pieces.push(g);nums.push(num);marks.push(mark);return g;
 }
 const t1=piece(1),t2=piece(2),t3=piece(3),t4=piece(4);
 const triangles=s.group('triangles',[...pieces,...nums]);
 function side(id,points,tex,pos,color){
  const edge=s.line(`${id}-edge`,{points,stroke:color,strokeWidth:.055});
  const label=s.latex(`${id}-label`,{tex,position:pos,fontSize:.78,fill:color});
  const g=s.group(id,[edge,label],{opacity:0});s.attach(g,t1,{offset:[0,0,0]});return g;
 }
 const a=side('side-a',[[0,0],[3,0]],'a',[1.5,-.45],Color.GREEN);
 const b=side('side-b',[[0,0],[0,4]],'b',[-.45,2],Color.GOLD);
 const c=side('side-c',[[3,0],[0,4]],'c',[1.9,2.3],Color.PURPLE);
 playTo(end(w(1,3)),t1.fadeIn());
 waitTo(start(w(1,4)));playTo(end(w(1,5)),marks[0].fadeIn());
 waitTo(start(w(1,12)));playTo(end(w(1,12)),a.fadeIn());
 waitTo(start(w(1,14)));playTo(end(w(1,14)),b.fadeIn());
 waitTo(start(w(1,20)));playTo(end(w(1,20)),c.fadeIn());
 playTo(start(w(1,21)),[a.fadeOut(),b.fadeOut(),c.fadeOut()]);
 // Rigid copies separate above the work surface; only the settled placement is a tiling.
 const outer=[[-.45,-.45],[7.45,-.45],[7.45,7.45],[-.45,7.45]];
 const corners=[[0,0],[7,0],[7,7],[0,7]];
 const angles=[0,Math.PI/2,Math.PI,-Math.PI/2];
 playTo(end(w(1,24)),[
  ...pieces.map((p,i)=>p.moveTo(outer[i])),
  ...pieces.slice(1).map((p,i)=>p.rotateTo(angles[i+1])),
  t2.fadeIn(),t3.fadeIn(),t4.fadeIn(),...nums.map(n=>n.fadeIn())
 ]);
 waitTo(start(w(1,26)));
 const frame=s.path('frame',{points:[[0,0],[7,0],[7,7],[0,7]],closed:true,fill:Color.NONE,stroke:Color.WHITE,strokeWidth:.045,opacity:0});
 // The neutral region is not yet classified, colored or labelled.
 const hole=s.path('central-square',{points:[[3,0],[7,3],[4,7],[0,4]],closed:true,fill:Color.NONE,stroke:Color.NONE});
 playTo(end(w(1,33)),[frame.fadeIn(),...pieces.map((p,i)=>p.moveTo(corners[i]))]);
 playTo(start(w(1,34)),[a.fadeIn(),b.fadeIn(),c.fadeIn()]);
 function segment(id,p,q,tex,pos,color){
  const edge=s.line(`${id}-line`,{points:[p,q],stroke:color,strokeWidth:.055});
  const label=s.latex(`${id}-label`,{tex,position:pos,fontSize:.72,fill:color});
  return s.group(id,[edge,label],{opacity:0});
 }
 const bottomB=segment('bottom-b',[3,0],[7,0],'b',[5,-.45],Color.GOLD);
 const rest=[
  segment('right-a',[7,0],[7,3],'a',[7.48,1.5],Color.GREEN),
  segment('right-b',[7,3],[7,7],'b',[7.48,5],Color.GOLD),
  segment('top-a',[7,7],[4,7],'a',[5.5,7.45],Color.GREEN),
  segment('top-b',[4,7],[0,7],'b',[2,7.45],Color.GOLD),
  segment('left-a',[0,7],[0,4],'a',[-.48,5.5],Color.GREEN)
 ];
 playTo(end(w(1,37)),rest.map(r=>r.fadeIn()));
 waitTo(start(w(1,42)));playTo(end(w(1,42)),bottomB.fadeIn());
 const sum=s.latex('edge-total',{tex:'a+b',fontSize:.5,position:[3.5,-1.02],fill:Color.WHITE,opacity:0});
 const bracket=s.path('edge-bracket',{points:[[0,-.72],[0,-.82],[7,-.82],[7,-.72]],stroke:Color.GREY_B,strokeWidth:.018,opacity:0});
 waitTo(start(w(1,43)));playTo(end(w(1,48)),[sum.fadeIn(),bracket.fadeIn(),...rest.map(r=>r.fadeOut())]);
 rest.forEach(r=>s.remove(r));
 waitTo(start(w(2,4)));
 const question=s.text('opening-question',{text:'What can the uncovered space tell us?',space:'screen',position:[0,0],viewportOffset:[0,.34],fontSize:25,fill:Color.WHITE,opacity:0});
 playTo(end(w(2,4)),question.fadeIn());
 // Hold the established ingredients through the question; no answer or area classification.
 [frame,triangles,a,b,c,hole,bottomB,sum,bracket].forEach(x=>s.keep(x));
 waitTo(__narration.durationSec);
});