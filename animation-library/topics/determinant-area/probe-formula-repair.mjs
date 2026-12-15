import {layoutLatexGeometry} from '../../../output/methanol-astra/vendor/shared/animlib/dist/latex.js';
const forms={
old:String.raw`\animpart{area}{\text{area}}=\animnum{w}\times1=\animnum{A}`,
tagged:String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\animpart{product}{\animnum{w}\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`,
empty:String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\phantom{-0.00\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`,
final:String.raw`\animpart{area}{\text{area}}\animpart{eq1}{=}\rlap{\animpart{magnitude}{|\det M|}}\phantom{-0.00\times1}\animpart{eq2}{=}\animpart{result}{\animnum{A}}`
};
for(const [name,tex] of Object.entries(forms)){
 const g={kind:'latex',tex,anchor:'area',numbers:name==='old'||name==='tagged'?{w:1.5,A:1.5}:{A:1.5},numberFormat:{digits:1,decimals:2},fontSize:28};
 try{const l=layoutLatexGeometry(g),r={};for(const part of [undefined,...l.parts]){const p=l.paths.filter(p=>p.part===part).flatMap(p=>p.contours.flat());if(p.length)r[part??'unnamed']=[Math.min(...p.map(p=>p[0]*28)),Math.min(...p.map(p=>p[1]*28)),Math.max(...p.map(p=>p[0]*28)),Math.max(...p.map(p=>p[1]*28))];}console.log(JSON.stringify({name,bounds:r},null,2));}catch(e){console.log(name,e.message);}
}
