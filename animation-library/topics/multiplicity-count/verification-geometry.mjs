// Focused glyph/stroke distance helpers shared by full verifier only.
const position=e=>e.position;
export function segmentDistance(a,b,p){const dx=b[0]-a[0],dy=b[1]-a[1],u=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-u*dx,p[1]-a[1]-u*dy);}
export function segmentBoxDistance(a,b,q){
 let lo=0,hi=1;for(let j=0;j<2;j++){const d=b[j]-a[j];if(Math.abs(d)<1e-12){if(a[j]<q[j]||a[j]>q[j+2]){lo=1;hi=0;break;}}else{let l=(q[j]-a[j])/d,h=(q[j+2]-a[j])/d;if(l>h)[l,h]=[h,l];lo=Math.max(lo,l);hi=Math.min(hi,h);}}
 if(lo<=hi)return 0;
 const corners=[[q[0],q[1]],[q[0],q[3]],[q[2],q[1]],[q[2],q[3]]];
 const pd=p=>Math.hypot(Math.max(q[0]-p[0],0,p[0]-q[2]),Math.max(q[1]-p[1],0,p[1]-q[3]));
 return Math.min(pd(a),pd(b),...corners.map(p=>segmentDistance(a,b,p)));
}
export function circleBoxClearance(e,b){const p=position(e),r=e.geometry.radius*e.scale;const far=Math.max(...[[b[0],b[1]],[b[0],b[3]],[b[2],b[1]],[b[2],b[3]]].map(q=>Math.hypot(q[0]-p[0],q[1]-p[1]))),close=Math.hypot(Math.max(b[0]-p[0],0,p[0]-b[2]),Math.max(b[1]-p[1],0,p[1]-b[3]));return far<r?r-far-e.strokeWidth*e.scale/2:close-r-e.strokeWidth*e.scale/2;}
