// 2.17.113 on top of 2.17.112 (10/12, dono: "quando eu adiciono a peça no filme por aqui… se eu adicionar no filme é para atualizar
// na mesma hora também; quando eu deletar, remover do filme, é para atualizar automaticamente… não adianta botar coisa para atualizar
// de tantos minutos; produção tem que ser em tempo real").
// (1) O Montar filme escuta o aviso "zero19-production" (o mesmo que a central escuta): a central mandou estampa para o filme, o
//     filme confere na hora (antes: a cada 8 s). Se estiver ocupado (janela aberta, gravando), tenta de novo em 2 s.
// (2) Só anota o pedido da central como feito depois de o filme estar GRAVADO no banco (sem alteração pendente): o cartão da central
//     passa de "mandada para o filme" para "no filme" sem piscar (a fila da central não segura mais 90 s: migração NovoVenduss
//     20261210030000). Tirar a estampa do filme grava o rascunho e o gatilho do banco avisa a central na hora (já era assim).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = n => fs.readFileSync(path.join(dist, n), 'utf8'), write = (n, s) => fs.writeFileSync(path.join(dist, n), s);
if (!read('index.html').includes('content="2.17.112"')) throw new Error('v113 exige a base 2.17.112.');
function patch(name, pairs) {
  let source = read(name);
  for (const [before, after] of pairs) {
    const count = source.split(before).length - 1;
    if (count !== 1) throw new Error('v113 ' + name + ': trecho alterado ou repetido (' + count + '×): ' + before.slice(0, 100));
    source = source.split(before).join(after);
  }
  write(name, source);
}
patch('production-v217.js', [
  ["{let centralBusy=false;const centralTick=async()=>{if(!pageCurrent()){clearInterval(centralTimer);return;}"
   + "if(centralBusy||document.hidden||filmDraftSaving||typeof supabase?.rpc!=='function'||document.querySelector('.modal-backdrop,.pb-panel,.film-pending-modal'))return;centralBusy=true;",
   "{let centralBusy=false,centralRetry=0,centralChannel=null;const centralLater=()=>{clearTimeout(centralRetry);centralRetry=setTimeout(()=>void centralTick(),2000);};"
   + "const centralTick=async()=>{if(!pageCurrent()){clearInterval(centralTimer);clearTimeout(centralRetry);if(centralChannel){try{supabase.removeChannel(centralChannel);}catch{}centralChannel=null;}return;}"
   + "if(typeof supabase?.rpc!=='function')return;"
   + "if(centralBusy||document.hidden||filmDraftSaving||document.querySelector('.modal-backdrop,.pb-panel,.film-pending-modal')){if(!document.hidden)centralLater();return;}centralBusy=true;"],
  ["for(let i=0;i<60;i+=1){await new Promise(resolve=>setTimeout(resolve,500));if(!document.querySelector('.film-pending-modal')&&!filmDraftSaving)break;}",
   "for(let i=0;i<80;i+=1){await new Promise(resolve=>setTimeout(resolve,400));if(!document.querySelector('.film-pending-modal')&&!filmDraftSaving&&!filmDraftDirty)break;}"],
  ["const centralTimer=setInterval(()=>void centralTick(),8000);setTimeout(()=>void centralTick(),2500);}",
   "const centralTimer=setInterval(()=>void centralTick(),8000);setTimeout(()=>void centralTick(),1500);"
   + "try{if(typeof supabase?.channel==='function')centralChannel=supabase.channel('zero19-production',{config:{private:false}})"
   + ".on('broadcast',{event:'changed'},()=>{if(!centralBusy)void centralTick();else centralLater();}).subscribe();}catch(error){console.warn('central → filme ao vivo',error?.message||error);}"
   + "}"],
]);
for (const entry of fs.readdirSync(dist, {recursive: true, withFileTypes: true})) {
  if (!entry.isFile() || !/\.(html|js|css)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name), source = fs.readFileSync(file, 'utf8'), updated = source.replace(/\b2\.17\.112\b/g, '2.17.113');
  if (updated !== source) fs.writeFileSync(file, updated);
}
if (!read('index.html').includes('content="2.17.113"')) throw new Error('v113: versão não foi renovada.');
execFileSync(process.execPath, ['--check', path.join(dist, 'production-v217.js')], {stdio: 'inherit'});
console.log('019 2.17.113 · Central → filme ao vivo (aviso na hora; "no filme" só depois de gravado).');
