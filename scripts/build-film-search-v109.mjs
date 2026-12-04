// 2.17.109: busca da Biblioteca de artes no filme (04/12, dono: "pesquiso 9 e não filtra"). Número procura no nome da
// arte (o nome da biblioteca ZERO19 deixava "9" achar todas); resultado em ordem: nome igual primeiro.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const read=n=>fs.readFileSync(path.join(dist,n),'utf8');
if(!read('index.html').includes('content="2.17.108"'))throw new Error('v109 exige a base 2.17.108.');
if(!read('film-picker.js').includes('filmArtSearchRank'))throw new Error('v109: film-picker.js sem a busca nova.');
for(const entry of fs.readdirSync(dist,{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!/\.(html|js|css)$/.test(entry.name))continue;
  const file=path.join(entry.parentPath,entry.name),source=fs.readFileSync(file,'utf8'),updated=source.replace(/\b2\.17\.108\b/g,'2.17.109');
  if(updated!==source)fs.writeFileSync(file,updated);
}
if(!read('index.html').includes('content="2.17.109"'))throw new Error('v109: versão não foi renovada.');
for(const n of ['film-picker.js','production-v217.js','film-kits.js'])execFileSync(process.execPath,['--check',path.join(dist,n)],{stdio:'inherit'});
console.log('019 2.17.109 · Biblioteca de artes no filme: busca por número filtra pelo nome da arte.');
