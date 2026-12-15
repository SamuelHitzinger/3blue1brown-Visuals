import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
for(const tex of ['y(x)=',String.raw`\text{area}`,String.raw`\int_{-\infty}^{\infty}f(\tau)h(x-\tau)\,d\tau`,String.raw`y(x)=\int_{-\infty}^{\infty}f(\tau)h(x-\tau)\,d\tau`]){
 const g={kind:'latex',tex,fontSize:28},a=layoutLatexGeometry(g),p=a.paths.flatMap(p=>p.contours.flat());
 console.log(JSON.stringify({tex,baseline:a.baseline,bbox:[Math.min(...p.map(p=>p[0])),Math.min(...p.map(p=>p[1])),Math.max(...p.map(p=>p[0])),Math.max(...p.map(p=>p[1]))]}));
}
