// Retains the independently accepted native geometry and layout from proof.js.
import fs from 'node:fs/promises';
const dir=new URL('./',import.meta.url);
let source=await fs.readFile(new URL('proof.js',dir),'utf8');
const swap=(from,to)=>{if(!source.includes(from))throw Error('Missing source anchor: '+from);source=source.replace(from,to);};
swap('// Original idealized SN2 geometry. Native animlib spheres, round bonds and camera.','// Full continuous lesson: accepted native SN2 geometry with deliberate instructional holds.\n// A frozen transition-state inspection is explicitly marked; animation time is not molecular time.');
swap("col.muted,.17);","col.muted,0);");
swap("col.muted,.24,.038);","col.muted,0,.038);");
swap("const nu=sphere('nucleophile',[-5.25,0,0],.37,col.nu);","const nu=sphere('nucleophile',[-5.25,0,0],.37,col.nu,0);");
swap(".42,col.nu,[0,-.75,.45]);",".42,col.nu,[0,-.75,.45],0);");
swap("260,235,27,col.nu);","260,235,27,col.nu,0);");
swap("340,577,21,col.muted);","340,577,21,col.muted,0);");
swap("points:[[282,115],[205,67],[130,25]]","points:[[282,78],[205,45],[130,25]]");
const start=source.indexOf('  s.wait(.8);');
source=source.slice(0,start)+String.raw`
  const opposite=screen('opposite-side-note','\\text{opposite the leaving group}',260,274,21,col.muted,0);
  const frozen=screen('frozen-instant-note','\\text{frozen instant for inspection}',989,249,20,col.muted,0);
  const ghosts=names.map(id=>s.previous); // Handles resolved below from stable creation IDs.
  // Previously created elements remain addressable through this scene's handles.
  s.wait(4);
  s.play([nu.fadeIn(),nuLabel.fadeIn()],{duration:2,ease:'smooth'});
  s.play([backside.fadeIn(),opposite.fadeIn()],{duration:2,ease:'smooth'});
  s.play([nu.moveTo([-3.55,0,0]),nuLabel.moveTo([-3.55,0,0])],{duration:8,ease:'smooth'});
  s.wait(4);
  s.play([...initialHandles.map((h,i)=>h.animate({opacity:i%2===0?.17:.24})),initialNote.fadeIn()],{duration:2,ease:'smooth'});
  s.wait(4);
  function exchange(q,duration){
    const np=[-3.55+q,0,0],lp=[2.55+2.7*q,0,0];
    const a=[nu.moveTo(np),nuLabel.moveTo(np),lg.moveTo(lp),lgLabel.moveTo(lp)];
    for(let i=0;i<3;i++){const p=retained(q,i);a.push(groups[i].moveTo(p),labels[i].moveTo(p),bonds[i].morphTo({kind:'line',points:bondPoints(p,radii[i])}));}
    for(const [handles,x,order] of [[nuSeg,np[0],q],[lgSeg,lp[0],1-q]]){
      const points=segments(x,order);
      handles.forEach((h,i)=>a.push(h.morphTo({kind:'line',points:points[i]}),h.animate({opacity:order})));
    }
    const tsOpacity=Math.min(1,Math.max(0,(q-.2)/.2),Math.max(0,(.8-q)/.2));
    const activeSegment=segments(lp[0],1-q)[2];
    const leaderTarget=projectedScreen(mul(add(activeSegment[0],activeSegment[1]),.5));
    a.push(tsLeader.morphTo({kind:'line',points:[[282,78],[205,45],leaderTarget]}));
    a.push(backside.animate({opacity:Math.max(0,1-q*5)}),opposite.animate({opacity:Math.max(0,1-q*5)}));
    a.push(ts.animate({opacity:tsOpacity}),tsDetail.animate({opacity:tsOpacity}),tsLeader.animate({opacity:tsOpacity}));
    a.push(inversion.animate({opacity:Math.min(1,Math.max(0,(q-.85)/.15))}),same.animate({opacity:Math.min(1,Math.max(0,(q-.85)/.15))}));
    s.play(a,{duration,ease:'linear'});
  }
  for(let k=1;k<=40;k++){const u=k/40;exchange(.5*u*u*(3-2*u),.25);}
  // 36–42 s explicitly freezes the transition state for reading, not a stable intermediate.
  s.play(frozen.fadeIn(),{duration:.4,ease:'smooth'});
  s.wait(5.2);
  s.play(frozen.fadeOut(),{duration:.4,ease:'smooth'});
  for(let k=1;k<=40;k++){const u=k/40;exchange(.5+.5*u*u*(3-2*u),.25);}
  s.wait(4);
  s.play([...initialHandles.map((h,i)=>h.animate({opacity:i%2===0?.3:.42})),initialNote.animate({fill:col.ink})],{duration:2,ease:'smooth'});
  s.wait(2);
  s.play([...initialHandles.map((h,i)=>h.animate({opacity:i%2===0?.17:.24})),initialNote.animate({fill:col.muted})],{duration:2,ease:'smooth'});
  s.wait(6);
});
`;
source=source.replace('  const groups=[],labels=[],bonds=[];','  const groups=[],labels=[],bonds=[],initialHandles=[];');
source=source.replace("    sphere('initial-'+names[i],p,radii[i]*.72,col.muted,0);","    initialHandles.push(sphere('initial-'+names[i],p,radii[i]*.72,col.muted,0));");
source=source.replace("    bond('initial-bond-'+i,p,radii[i],col.muted,0,.038);","    initialHandles.push(bond('initial-bond-'+i,p,radii[i],col.muted,0,.038));");
source=source.replace("  const ghosts=names.map(id=>s.previous); // Handles resolved below from stable creation IDs.\n  // Previously created elements remain addressable through this scene's handles.\n",'');
await fs.writeFile(new URL('scene.js',dir),source);
