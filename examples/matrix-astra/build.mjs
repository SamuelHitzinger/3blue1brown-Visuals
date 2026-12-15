import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {compileSource} from '../../output/matrix-astra/vendor/frontend/animlib/dist/compiler.js';
import {evaluateScene} from '../../output/matrix-astra/vendor/frontend/animlib/dist/timeline.js';
const root=new URL('./',import.meta.url),out=new URL('../../output/matrix-astra/',import.meta.url);
await mkdir(new URL('generated/',root),{recursive:true});await mkdir(out,{recursive:true});
const runtime=await readFile(new URL('runtime.js',root),'utf8');
const files=(await readdir(new URL('authors/',root))).filter(x=>/^s\d\d\.js$/.test(x)).sort();
const manifest=[];let previous;
for(const file of files){
 const id=file.slice(0,-3),body=await readFile(new URL('authors/'+file,root),'utf8');
 const inherited=previous?previous.elements.filter(e=>e.persistent).map(e=>e.id):[];
 const source=runtime+'\n'+body.replace('export default function author','function author')+'\nexport default scene({mode:"2d",end:"advance",background:"#0F1117"},s=>author(makeAPI(s,'+JSON.stringify(inherited)+')));\n';
 const compiled=await compileSource(source,{previous,seed:1},{executionLimitMs:20000});
 previous=evaluateScene(compiled,compiled.duration);
 await writeFile(new URL('generated/'+file,root),source);
 await writeFile(new URL(id+'-executed-endpoint.json',out),JSON.stringify(previous,null,2));
 const info={id,file,duration:compiled.duration,tracks:compiled.tracks.length,objects:previous.elements.length,source_sha256:createHash('sha256').update(source).digest('hex')};
 manifest.push(info);console.log(JSON.stringify(info));
}
await writeFile(new URL('generated/manifest.json',root),JSON.stringify(manifest,null,2));
