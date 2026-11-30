// 2.17.107 on top of 2.17.106 (30/11 (2), dono: "no 019 coloco as estampas disponíveis e crio as posições padrões já vendo como fica
// na camisa, e escolho em quais posições aquela estampa pode ficar"; regra no AGENTS.md, Monte sua peça). Estampas da loja com as abas
// "Estampas" e "Peças e posições" (cada peça = um produto liberado em Meus produtos; posições arrastando no mockup; a estampa escolhe
// em quais posições de cada peça pode ficar). Só a tela loja-estampas muda; esta camada renova a versão para o navegador buscar os
// arquivos novos.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const read=n=>fs.readFileSync(path.join(dist,n),'utf8');
if(!read('index.html').includes('content="2.17.106"'))throw new Error('v107 exige a base 2.17.106.');
const page=read('loja-estampas/page.js');
for(const needle of ['data-ls-tab="positions"','zero19_studio_save_positions','Peças e posições','data-ls-catpick','data-ls-pseed'])if(!page.includes(needle))throw new Error('v107: loja-estampas/page.js sem '+needle);
for(const entry of fs.readdirSync(dist,{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!/\.(html|js|css)$/.test(entry.name))continue;
  const file=path.join(entry.parentPath,entry.name),source=fs.readFileSync(file,'utf8'),updated=source.replace(/\b2\.17\.106\b/g,'2.17.107');
  if(updated!==source)fs.writeFileSync(file,updated);
}
if(!read('index.html').includes('content="2.17.107"'))throw new Error('v107: versão não foi renovada.');
for(const n of ['app.js','loja-estampas/page.js','loja-estampas/studio-core.js'])execFileSync(process.execPath,['--check',path.join(dist,n)],{stdio:'inherit'});
console.log('019 2.17.107 · Estampas da loja: peças e posições no 019 e estampa liberada em várias posições.');
