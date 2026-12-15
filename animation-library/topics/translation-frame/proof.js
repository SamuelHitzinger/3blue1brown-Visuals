export default scene({mode:'2d',end:'hold',background:'#080D18'},s=>{
  const C={ink:'#F0F2F8',quiet:'#52627B',gly:'#47D7C8',lys:'#C7A0FF',peptide:'#FFAC66'};
  const xy=(x,y)=>[x-640,360-y], introduced=[], mobile=[], chain=[];
  const register=(e,pos,owner)=>{introduced.push(e.animate({opacity:1}));if(owner)owner.push({e,pos});return e;};
  const line=(id,p,c=C.ink,w=1.4,owner)=>register(s.line(id,{points:p.map(q=>xy(...q)),stroke:c,strokeWidth:w,opacity:0}),[0,0],owner);
  const tex=(id,t,x,y,size=25,c=C.ink,owner)=>register(s.latex(id,{tex:t,position:xy(x,y),fontSize:size,fill:c,stroke:'none',opacity:0}),xy(x,y),owner);
  const dot=(id,x,y,r,c,owner)=>register(s.circle(id,{position:xy(x,y),radius:r,fill:c,stroke:'none',opacity:0}),xy(x,y),owner);
  const shift=(items,dx)=>items.map(o=>o.e.moveTo([o.pos[0]+dx,o.pos[1]]));
  const trna=(x,tip=x)=>[[tip,320],[tip,345],[x-34,386],[x,426],[x,443]];
  s.play(s.camera.to2D({height:720,target:[0,0,0]}),{duration:0});s.wait(.15);
  tex('schematic',String.raw`\text{schematic}`,183,100,22,C.quiet);
  const transfer=tex('transfer-operation',String.raw`\text{peptide transfer}`,733,113,29,C.peptide);
  line('ribosome-outline',[[409,449],[392,410],[405,240],[455,180],[934,180],[980,240],[997,410],[981,449]],C.quiet,2);
  line('ribosome-small-subunit',[[409,552],[430,609],[959,609],[981,552]],C.quiet,2);
  tex('ribosome-name',String.raw`\text{ribosome}`,1110,370,26,C.quiet);
  line('ribosome-leader',[[1051,370],[995,370]],C.quiet,1.3);
  for(const [name,x] of [['E',510],['P',700],['A',890]])tex('site-'+name,String.raw`\mathrm{${name}}`,x,588,29);
  line('mrna-backbone',[[217,537],[1170,537]],C.ink,2,mobile);
  tex('mrna-five',String.raw`5'`,218,516,25,C.ink,mobile);
  tex('mrna-three',String.raw`3'`,1200,516,25,C.ink,mobile);
  tex('mrna-name',String.raw`\mathrm{mRNA}`,275,594,25,C.ink,mobile);
  const codons=['GCU','UUU','GGU','AAA','UCU'];
  codons.forEach((codon,k)=>{const x=320+190*k;[...codon].forEach((base,j)=>tex('codon-'+k+'-'+j,String.raw`\mathrm{${base}}`,x+(j-1)*32,514,28,C.ink,mobile));line('codon-frame-'+k,[[x-63,543],[x-63,551],[x+63,551],[x+63,543]],C.quiet,1.5,mobile);});
  const gly=line('trna-gly',trna(700),C.gly,4,mobile);
  line('trna-lys',trna(890),C.lys,4,mobile);
  tex('gly-identity',String.raw`\mathrm{Gly}`,749,403,23,C.gly,mobile);
  tex('lys-identity',String.raw`\mathrm{Lys}`,939,403,23,C.lys,mobile);
  for(const [x,name,seq,c] of [[700,'gly','CCA',C.gly],[890,'lys','UUU',C.lys]]){
    line('anticodon-arm-'+name,[[x-45,450],[x+45,450]],c,2.6,mobile);
    tex('anticodon-3-'+name,String.raw`3'`,x-67,470,19,c,mobile);
    tex('anticodon-5-'+name,String.raw`5'`,x+67,470,19,c,mobile);
    [...seq].forEach((base,j)=>{tex('anticodon-'+name+'-'+j,String.raw`\mathrm{${base}}`,x+(j-1)*32,470,26,c,mobile);line('pair-'+name+'-'+j,[[x+(j-1)*32,488],[x+(j-1)*32,496]],c,1.5,mobile);});
  }
  const beads=[[592,230],[646,210],[700,250]];
  line('peptide-bond-01',[[605,225],[633,215]],C.peptide,3,chain);
  line('peptide-bond-12',[[657,219],[689,242]],C.peptide,3,chain);
  beads.forEach((p,i)=>dot('peptide-residue-'+i,...p,14,C.peptide,chain));
  tex('n-terminus',String.raw`\mathrm{N}`,557,230,23,C.peptide,chain);
  const oldAttachment=line('attachment-gly',[[700,264],[700,320]],C.gly,3,chain);
  dot('incoming-lys-residue',890,280,14,C.peptide,mobile);
  line('attachment-lys',[[890,294],[890,320]],C.lys,3,mobile);
  s.play(introduced,{duration:.55,ease:'smooth'});s.wait(.8);
  // The donor acceptor arm approaches; its anticodon remains paired to GGU.
  s.play([...shift(chain,140),gly.morphTo({kind:'line',points:trna(700,840).map(q=>xy(...q))})],{duration:1.4,ease:'smooth'});
  // A discrete connectivity change, never a free peptide or two tRNA owners.
  s.remove(oldAttachment);
  const newBond=s.line('peptide-bond-23',{points:[[852,257],[878,273]].map(q=>xy(...q)),stroke:C.peptide,strokeWidth:3});
  mobile.push({e:newBond,pos:[0,0]});
  for(const o of chain)if(o.e!==oldAttachment)mobile.push({e:o.e,pos:[o.pos[0]+140,o.pos[1]]});
  s.play(gly.morphTo({kind:'line',points:trna(700).map(q=>xy(...q))}),{duration:.5,ease:'smooth'});s.wait(.8);
  s.remove(transfer);
  s.latex('one-codon',{tex:String.raw`\text{one codon}`,position:xy(795,109),fontSize:28,fill:C.ink,stroke:'none'});
  s.arrow('one-codon-distance',{points:[xy(890,145),xy(700,145)],stroke:C.ink,strokeWidth:2});
  s.play(shift(mobile,-190),{duration:1.6,ease:'smooth'});
  // Hold intact transcript, empty A site and extended chain in P.
  s.wait(2.2);
});
