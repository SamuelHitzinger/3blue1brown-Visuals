import fs from 'node:fs/promises';
const f=(x,y)=>y;
function euler(h,end){let x=0,y=1;const states=[{x,y}];for(let n=0;n<Math.round(end/h);n++){const slope=f(x,y);y+=h*slope;x+=h;states.push({x,y,slopeUsed:slope});}return states;}
const coarse=euler(1/2,1),fine=euler(1/4,1),restart={x:coarse[1].x,y:coarse[1].y,incomingStepSlope:coarse[1].slopeUsed,derivativeAtAnchor:f(coarse[1].x,coarse[1].y)};
const localExactEnd=restart.y*Math.exp(1-restart.x),originalExactEnd=Math.exp(1);
const data={status:'independently derived expectations, not executed scene evidence',definition:'delta y = h*f(x,y), f(x,y)=y; step count=(end-start)/h',coarse,fine,originalExactEnd,localRestart:{anchor:restart,formula:'1.5*exp(x-0.5)',endpoint:localExactEnd,localOneStepError:localExactEnd-coarse.at(-1).y},accumulatedErrors:{coarse:originalExactEnd-coarse.at(-1).y,fine:originalExactEnd-fine.at(-1).y},initial:{time:0,elements:[],cameraHeight:720},final:{plannedTime:76,xInterval:[0,1],coarse:coarse.at(-1),fine:fine.at(-1),exact:{x:1,y:originalExactEnd},localRestartAnnotationHidden:true,originalExactAndBothEulerPathsVisible:true}};
await fs.writeFile(new URL('scene-expected-states.json',import.meta.url),JSON.stringify(data,null,2));
console.log(JSON.stringify(data,null,2));
