// 2.17.112 on top of 2.17.111 (09/12, dono, na central de produção da TV: "se já tiver arte e não tiver impressa, dali mesmo
// permita jogar no filme, com a configuração que está no filme, só adicionando; depois que eu abrir lá o computador ele já aparece
// lá no filme; aqui no card destaca estampa no filme, aguardando impressão; se eu remover do filme, volta a ficar pendente").
// A central grava o pedido em public.z19p_film_requests (zero19_tv_production, ação "film"). No Montar filme, a cada 8 s (e logo
// ao abrir) o 019 confere os pedidos da central e põe as estampas pelo MESMO caminho de "Aguardando produção" (autoAdd), sem mexer
// nas configurações do filme. Depois anota o pedido como feito (z19p_film_requests_done), e a central fica sabendo na hora.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = n => fs.readFileSync(path.join(dist, n), 'utf8'), write = (n, s) => fs.writeFileSync(path.join(dist, n), s);
if (!read('index.html').includes('content="2.17.111"')) throw new Error('v112 exige a base 2.17.111.');
function patch(name, pairs) {
  let source = read(name);
  for (const [before, after] of pairs) {
    const count = source.split(before).length - 1;
    if (count !== 1) throw new Error('v112 ' + name + ': trecho alterado ou repetido (' + count + '×): ' + before.slice(0, 100));
    source = source.split(before).join(after);
  }
  write(name, source);
}
patch('production-v217.js', [
  ["window.__z19FilmPending=options=>openUnifiedPendingPicker(options||{});",
   "window.__z19FilmPending=options=>openUnifiedPendingPicker(options||{});"
   + "{let centralBusy=false;const centralTick=async()=>{if(!pageCurrent()){clearInterval(centralTimer);return;}"
   + "if(centralBusy||document.hidden||filmDraftSaving||typeof supabase?.rpc!=='function'||document.querySelector('.modal-backdrop,.pb-panel,.film-pending-modal'))return;centralBusy=true;"
   + "try{const {data,error}=await supabase.rpc('z19p_film_requests_pending');if(error||!Array.isArray(data)||!data.length)return;"
   + "const request=data[0],ids=new Set((request.work_items||[]).map(String)),sales=new Set((request.sales||[]).map(String));"
   + "const inFilm=()=>filmItems.filter(item=>ids.has(String(item.zero19WorkItemId||''))||sales.has(String(item.externalOrderItemRef||''))).length;"
   + "const done=result=>supabase.rpc('z19p_film_requests_done',{p_ids:[request.id],p_result:result});"
   + "if(inFilm()>=ids.size){await done('adicionado');return;}"
   + "ctx.toast('Central da produção: '+ids.size+' estampa(s) do pedido #'+(request.order_number||'')+' entrando no filme…','ok');"
   + "await openUnifiedPendingPicker({preselectItems:{workItems:[...ids],sales:[...sales]},autoAdd:true});"
   + "for(let i=0;i<60;i+=1){await new Promise(resolve=>setTimeout(resolve,500));if(!document.querySelector('.film-pending-modal')&&!filmDraftSaving)break;}"
   + "await done(inFilm()?'adicionado':'não entrou no filme');"
   + "}catch(error){console.warn('central → filme',error?.message||error);}finally{centralBusy=false;}};"
   + "const centralTimer=setInterval(()=>void centralTick(),8000);setTimeout(()=>void centralTick(),2500);}"],
]);
for (const entry of fs.readdirSync(dist, {recursive: true, withFileTypes: true})) {
  if (!entry.isFile() || !/\.(html|js|css)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name), source = fs.readFileSync(file, 'utf8'), updated = source.replace(/\b2\.17\.111\b/g, '2.17.112');
  if (updated !== source) fs.writeFileSync(file, updated);
}
if (!read('index.html').includes('content="2.17.112"')) throw new Error('v112: versão não foi renovada.');
execFileSync(process.execPath, ['--check', path.join(dist, 'production-v217.js')], {stdio: 'inherit'});
console.log('019 2.17.112 · Central da produção manda estampas para o filme (entram sozinhas ao abrir o filme).');
