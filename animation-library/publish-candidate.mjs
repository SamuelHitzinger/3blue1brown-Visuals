import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
const [id,kind='proof']=process.argv.slice(2);
if(!/^[a-z0-9-]+$/.test(id??'')||!['proof','scene'].includes(kind))throw new Error('Usage: node animation-library/publish-candidate.mjs TOPIC proof|scene');
const root=resolve('animation-library');
const catalog=JSON.parse(await readFile(resolve(root,'catalogue.json'),'utf8'));
const topic=catalog.find(t=>t.id===id);if(!topic)throw new Error('Unknown topic');
const report=JSON.parse(await readFile(resolve(root,'topics',id,kind+'-native-verification.json'),'utf8'));
const source=await readFile(resolve(root,'topics',id,kind+'.js'));
if(createHash('sha256').update(source).digest('hex')!==report.sourceSha256)throw new Error('Stale native verification');
// Publish an immutable candidate, so an author's next edit cannot silently change
// the source currently being inspected by the independent live reviewer.
topic[kind]=`topics/${id}/candidates/${kind}-${report.sourceSha256.slice(0,12)}.js`;
topic[kind+'Sha256']=report.sourceSha256;
topic.editableSource=`topics/${id}/${kind}.js`;
topic.sourceSha256=report.sourceSha256;
topic.duration=report.nativeDuration;
topic.status=`${kind==='proof'?'proof':'full lesson'} awaiting independent live review`;
topic.review=`topics/${id}/${kind}-review-request.json`;
topic[kind+'Review']=topic.review;
await writeFile(resolve(root,'catalogue.json'),JSON.stringify(catalog,null,2));
const requestPath=resolve(root,'topics',id,kind+'-review-request.json');
let request={};try{request=JSON.parse(await readFile(requestPath,'utf8'))}catch{}
Object.assign(request,{topic:id,candidate:kind,skillVersion:topic.skillVersion,sourceSha256:report.sourceSha256,url:`http://127.0.0.1:5175/?topic=${id}${kind==='proof'?'&mode=proof':''}`,duration:report.nativeDuration,independentReviewer:'/root',status:'awaiting live review'});
await writeFile(requestPath,JSON.stringify(request,null,2));
console.log(JSON.stringify({topic:id,kind,url:request.url,sourceSha256:report.sourceSha256,duration:report.nativeDuration}));
