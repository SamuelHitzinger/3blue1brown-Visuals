import { createPlayer } from '../../output/methanol-astra/vendor/shared/animlib/dist/index.js';
import './styles.css';

type Topic={id:string;title:string;discipline:string;summary:string;batch:number;skillVersion:string;status:string;proof?:string;scene?:string;review?:string;proofReview?:string;sceneReview?:string;duration?:number;sourceSha256?:string;proofSha256?:string;sceneSha256?:string;editableSource?:string};
const params=new URLSearchParams(location.search);
const topics:Topic[]=await fetch('/artifact/catalogue.json').then(r=>r.json());
const topic=topics.find(t=>t.id===params.get('topic'));
const el=(id:string)=>document.getElementById(id)!;
const artifact=(path:string)=>'/artifact/'+path;
if(!topic){
  const list=el('topics');
  for(const topic of topics){
    const article=document.createElement('article');
    const body=document.createElement('div');
    const small=document.createElement('small');small.textContent=`${topic.discipline} · Batch ${topic.batch} · ${topic.skillVersion} · ${topic.status}`;
    const heading=document.createElement('h2');heading.textContent=topic.title;
    const description=document.createElement('p');description.textContent=topic.summary;
    body.append(small,heading,description);
    const links=document.createElement('div');links.className='links';
    for(const [label,path] of [[topic.scene?'Open lesson':'Motion proof',topic.scene||topic.proof],["Source",topic.scene||topic.proof],["Review",(topic.scene?topic.sceneReview:topic.proofReview)||topic.review]] as const){
      if(!path)continue;const a=document.createElement('a');a.textContent=label;a.href=label==='Open lesson'||label==='Motion proof'?`/?topic=${topic.id}${topic.scene?'':'&mode=proof'}`:artifact(path);links.append(a);
    }
    if(!links.children.length)links.textContent='In production';
    article.append(body,links);list.append(article);
  }
}else if(params.get('embedded')!=='1'){
  el('catalogue').hidden=true;
  const viewer=el('viewer');viewer.hidden=false;
  document.title=topic.title+' · Animation library';
  const frame=document.createElement('iframe');
  frame.className='animation-stage';frame.title=topic.title+' animation player';
  frame.width='1280';frame.height='720';frame.allowFullscreen=true;
  const embeddedParams=new URLSearchParams(params);embeddedParams.set('embedded','1');
  frame.src='/?'+embeddedParams.toString();
  viewer.replaceChildren(frame);
  const fit=()=>{const {width,height}=viewer.getBoundingClientRect();frame.style.transform=`translate(-50%,-50%) scale(${Math.min(width/1280,height/720)})`};
  const observer=new ResizeObserver(fit);observer.observe(viewer);fit();
  window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
}else{
  el('catalogue').hidden=true;el('viewer').hidden=false;
  const proof=params.get('mode')==='proof'||!topic.scene;
  const path=proof?topic.proof:topic.scene;
  if(!path)throw new Error('This lesson has no review candidate yet.');
  document.title=topic.title+' · Animation library';
  el('lesson-name').textContent=topic.title+(proof?' · motion proof':'');
  (el('source-link') as HTMLAnchorElement).href=artifact(path);
  const review=(proof?topic.proofReview:topic.sceneReview)||topic.review;
  if(review){el('review-link').hidden=false;(el('review-link')as HTMLAnchorElement).href=artifact(review)}
  const canvas=el('canvas') as HTMLCanvasElement;canvas.setAttribute('aria-label',topic.title);
  const player=createPlayer({canvas,executionLimitMs:20000});
  const play=el('play')as HTMLButtonElement;
  const scrubber=el('scrubber')as HTMLInputElement;
  const clock=(v:number)=>{const seconds=Math.floor(v+1e-6);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`};
  const report=(error:unknown)=>{el('error').hidden=false;el('error').textContent=String(error)};
  let state=player.getState();
  player.subscribe(next=>{state=next;play.disabled=!next.scene;scrubber.disabled=!next.scene;play.textContent=next.status==='playing'?'Ⅱ':'▶';play.setAttribute('aria-label',next.status==='playing'?'Pause':'Play');scrubber.max=String(Math.max(.001,next.duration));scrubber.value=String(next.time);scrubber.setAttribute('aria-valuetext',`${next.time.toFixed(2)} seconds`);el('time').textContent=`${clock(next.time)} / ${clock(next.duration)}`;if(next.error)report(next.error)});
  play.onclick=()=>{if(state.status==='playing')player.pause();else void(async()=>{if(state.time>=state.duration&&state.scene)await player.seek({scene:state.scene,time:0});await player.play()})().catch(report)};
  scrubber.oninput=()=>{if(state.scene)void player.seek({scene:state.scene,time:Number(scrubber.value)}).catch(report)};
  canvas.onkeydown=e=>{if(e.code==='Space'){e.preventDefault();play.click()}};
  document.querySelectorAll<HTMLAnchorElement>('#viewer-nav a').forEach(link=>{link.target='_top'});
  el('fullscreen').onclick=()=>{const host=window.parent.document;void(host.fullscreenElement?host.exitFullscreen():host.getElementById('viewer')!.requestFullscreen()).catch(report)};
  const source=await fetch(artifact(path)).then(r=>{if(!r.ok)throw new Error(`Source ${r.status}`);return r.text()});
  const ready=player.submit({type:'load',scenes:[{id:topic.id,source}]}).then(async result=>{if(!result.ok)throw new Error(result.diagnostics.map(d=>d.message).join('\n'));const time=Number(params.get('t')??0);if(time)await player.seek({scene:topic.id,time});return result}).catch(report);
  const exposed={player,ready,topic,proof,source,canvas,candidateSha256:proof?topic.proofSha256:topic.sceneSha256,stageSize:{width:1280,height:720}};
  Object.assign(window,{animationLibrary:exposed});Object.assign(window.parent,{animationLibrary:exposed});
  window.addEventListener('pagehide',()=>player.dispose(),{once:true});
}
