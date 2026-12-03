import {readFile,writeFile,readdir,mkdir,rm,cp} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
await rm('dist',{force:true,recursive:true});
await mkdir('dist/server',{recursive:true});
await mkdir('dist/.openai',{recursive:true});
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
const files={};
if (existsSync('.git')) {
  const source=execFileSync('git',['archive','--format=zip','--prefix=so-chi/','HEAD']);
  files['so-chi-source.zip']={base64:source.toString('base64')};
}
for (const name of (await readdir('public')).sort()) {
  const type=name.split('.').at(-1);
  if (['png','woff2'].includes(type)) files[name]={base64:(await readFile('public/'+name)).toString('base64')};
  else if (['html','css','js','webmanifest','txt'].includes(type)) files[name]=await readFile('public/'+name,'utf8');
}
const providers=(await readFile('public/providers.js','utf8')).replace(/^export /gm,'');
const service=(await readFile('service.mjs','utf8')).replace(/^import .* from '\.\/public\/providers\.js';\r?\n/,'');
const worker=(await readFile('worker.mjs','utf8')).split('\n').slice(2).join('\n');
await writeFile('dist/server/index.js',providers+'\n'+service+'\nconst files = '+JSON.stringify(files)+';\n'+worker);
