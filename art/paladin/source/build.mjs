import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';
import validator from 'gltf-validator';
const dir=path.resolve(process.argv[2]||'..');
const file=s=>path.join(dir,s);
const read=s=>fs.readFileSync(file(s));
const img=n=>'data:image/png;base64,'+read('art/'+n+'.png').toString('base64');
let html=read('source/studio.html').toString();
for(const n of ['grove','avatar','card','aegis'])html=html.replace('@@'+n+'@@',()=>img(n));
const result=await build({stdin:{contents:read('source/studio.mjs').toString().replace("import {effects} from '../fx/paladin-fx.mjs';",()=>read('fx/paladin-fx.mjs').toString().replace('export function effects','function effects')),resolveDir:process.cwd()},bundle:true,format:'esm',write:false,minify:true});
const events={Idle:[],Walk:[[.03,'step'],[.43,'step']],Slash:[[.30,'slash'],[.455,'hit']],Aegis:[[.54,'aegis']],Block:[[.29,'block']],Hit:[[.035,'hit']],Fall:[[.69,'block']],Victory:[[.64,'victory']]};
const kit={glb:[],audio:{},events,turnaround:img('turnaround')};
for(const f of fs.readdirSync(file('audio')).filter(n=>n.endsWith('.wav')))kit.audio[f.slice(0,-4)]='data:audio/wav;base64,'+read('audio/'+f).toString('base64');
for(const n of ['paladin-1','paladin-2','paladin-3','shield','sword']){
 const buf=read('model/'+n+'.glb');
 const r=await validator.validateBytes(new Uint8Array(buf));
 console.log(n,r.issues.numErrors,'errors',r.issues.numWarnings,'warnings',r.issues.numInfos,'info');
 if(r.issues.numErrors+r.issues.numWarnings)throw Error(n+': '+JSON.stringify(r.issues.messages[0]));
 if(n.startsWith('paladin'))kit.glb.push(buf.toString('base64'))
}
fs.writeFileSync(file('fx/events.json'),JSON.stringify(events,null,2));
html=html.replace('@@kit@@',()=>JSON.stringify(kit)).replace('<script>@@code@@</script>',()=>'<script type="module">'+result.outputFiles[0].text+'\n</script>');
fs.writeFileSync(file('Paladin.html'),html);
