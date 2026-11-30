// 2.17.106 on top of 2.17.105 (30/11 (2), dono: "a estampa posso subir como subimos no 019 e escolher tamanho, preço da estampa,
// e posicionar na camisa: escolher posição já salva ou mover ela e salvar"; regra no AGENTS.md, Monte sua peça).
// Tela "🛍 Estampas da loja" (loja-estampas/page.js + loja-estampas.css; desenho da peça em loja-estampas/studio-core.js, gerado
// por scripts/sync-studio-core.mjs a partir do NovoVenduss): menu lateral, ao lado de Vetorizar arte; rota /estampas-loja.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const read=n=>fs.readFileSync(path.join(dist,n),'utf8'),write=(n,s)=>fs.writeFileSync(path.join(dist,n),s);
if(!read('index.html').includes('content="2.17.105"'))throw new Error('v106 exige a base 2.17.105.');
for(const n of ['loja-estampas/page.js','loja-estampas/studio-core.js','loja-estampas/loja-estampas.css'])if(!fs.existsSync(path.join(dist,n)))throw new Error('v106: falta '+n+' no dist.');
function patch(name,pairs){let source=read(name);for(const [before,after,times=1] of pairs){const count=source.split(before).length-1;if(count!==times)throw new Error('v106 '+name+': trecho alterado ou repetido ('+count+'×): '+before.slice(0,120));source=source.split(before).join(after);}write(name,source);}
patch('app.js',[
  ["import { createVectorizerPage } from './vetor/page.js?v=2.17.105';",
   "import { createVectorizerPage } from './vetor/page.js?v=2.17.105';\nimport { createStorePrintsPage } from './loja-estampas/page.js?v=2.17.105';"],
  ["async function renderCurrentRoute(){",
   "// 2.17.106: Estampas da loja (Monte sua peça).\nconst storePrintsPage=createStorePrintsPage({supabase,app,shell:(content,options)=>shell(content,options),bindCommon:()=>bindCommon(),toast:(message,kind)=>toast(message,kind)});\nasync function renderCurrentRoute(){"],
  ["if(session&&current.split('?')[0]==='/vetorizar')return vectorizerPage.render();",
   "if(session&&current.split('?')[0]==='/vetorizar')return vectorizerPage.render();\n  if(session&&current.split('?')[0]==='/estampas-loja')return storePrintsPage.render();"],
  ['data-nav="/vetorizar">✨ Vetorizar arte</button>',
   'data-nav="/vetorizar">✨ Vetorizar arte</button><button class="${active(\'/estampas-loja\')}" data-nav="/estampas-loja">🛍 Estampas da loja</button>'],
]);
for(const entry of fs.readdirSync(dist,{recursive:true,withFileTypes:true})){
  if(!entry.isFile()||!/\.(html|js|css)$/.test(entry.name))continue;
  const file=path.join(entry.parentPath,entry.name),source=fs.readFileSync(file,'utf8'),updated=source.replace(/\b2\.17\.105\b/g,'2.17.106');
  if(updated!==source)fs.writeFileSync(file,updated);
}
if(!read('index.html').includes('content="2.17.106"'))throw new Error('v106: versão não foi renovada.');
for(const n of ['app.js','loja-estampas/page.js','loja-estampas/studio-core.js'])execFileSync(process.execPath,['--check',path.join(dist,n)],{stdio:'inherit'});
console.log('019 2.17.106 · Estampas da loja (Monte sua peça): subir, medida, preço e posição em cada peça.');
