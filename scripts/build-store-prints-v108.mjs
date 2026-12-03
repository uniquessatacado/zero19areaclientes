// 2.17.108: renovar o cache da prévia de posições com borda fixa.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const read=n=>fs.readFileSync(path.join(dist,n),'utf8');
if(!read('index.html').includes('content="2.17.107"'))throw new Error('v108 exige a base 2.17.107.');
const page=read('loja-estampas/page.js');
for(const needle of ['vertical_anchor', 'yCm: centerY(p)', 'printRect(photo, p.x_cm, centerY(p)'])if(!page.includes(needle))throw new Error('v108: loja-estampas/page.js sem '+needle);
for(const entry of fs.readdirSync(dist,{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!/\.(html|js|css)$/.test(entry.name))continue;
  const file=path.join(entry.parentPath,entry.name),source=fs.readFileSync(file,'utf8'),updated=source.replace(/\b2\.17\.107\b/g,'2.17.108');
  if(updated!==source)fs.writeFileSync(file,updated);
}
if(!read('index.html').includes('content="2.17.108"'))throw new Error('v108: versão não foi renovada.');
for(const n of ['app.js','loja-estampas/page.js','loja-estampas/studio-core.js'])execFileSync(process.execPath,['--check',path.join(dist,n)],{stdio:'inherit'});
console.log('019 2.17.108 · Estampas da loja: prévia alinhada pela borda das mangas e das costas.');
