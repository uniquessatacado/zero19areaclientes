// 2.17.110 on top of 2.17.109 (09/12, dono): "Pedidos a produzir" (página nova e painel no Montar filme), barra fixa com os números
// da produção em todas as telas, modo foco (liga/desliga para a loja toda, configurável) e uma rolagem só em "Artes adicionadas".
// Arquivos novos: production-board.js/.css, production-bar.js, focus-mode.js (copiados da raiz pelo build base).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = n => fs.readFileSync(path.join(dist, n), 'utf8'), write = (n, s) => fs.writeFileSync(path.join(dist, n), s);
if (!read('index.html').includes('content="2.17.109"')) throw new Error('v110 exige a base 2.17.109.');
for (const n of ['production-board.js', 'production-board.css', 'production-bar.js', 'focus-mode.js']) if (!fs.existsSync(path.join(dist, n))) throw new Error('v110: falta ' + n + ' no dist.');
if (!read('film-toolbar.js').includes("['openBoardPanel', null, 'is-pending']")) throw new Error('v110: film-toolbar.js sem o botão Pedidos a produzir.');
function patch(name, pairs) {
  let source = read(name);
  for (const [before, after, times = 1] of pairs) {
    const count = source.split(before).length - 1;
    if (count !== times) throw new Error('v110 ' + name + ': trecho alterado ou repetido (' + count + '×): ' + before.slice(0, 120));
    source = source.split(before).join(after);
  }
  write(name, source);
}

patch('index.html', [[
  '<link rel="stylesheet" href="/film-v74.css?v=2.17.109">',
  '<link rel="stylesheet" href="/film-v74.css?v=2.17.109">\n  <link rel="stylesheet" href="/production-board.css?v=2.17.109">',
]]);

patch('app.js', [
  ["import { createStorePrintsPage } from './loja-estampas/page.js?v=2.17.109';",
   "import { createStorePrintsPage } from './loja-estampas/page.js?v=2.17.109';\nimport { createProductionBoard } from './production-board.js?v=2.17.109';\nimport { installProductionBar } from './production-bar.js?v=2.17.109';\nimport { installFocusMode } from './focus-mode.js?v=2.17.109';"],
  ["const storePrintsPage=createStorePrintsPage({supabase,app,shell:(content,options)=>shell(content,options),bindCommon:()=>bindCommon(),toast:(message,kind)=>toast(message,kind)});",
   "const storePrintsPage=createStorePrintsPage({supabase,app,shell:(content,options)=>shell(content,options),bindCommon:()=>bindCommon(),toast:(message,kind)=>toast(message,kind)});\n"
   + "// 2.17.110 (09/12, dono): Pedidos a produzir, barra fixa com os números da produção e modo foco (vale para todos os aparelhos).\n"
   + "const z19ReturnTo=()=>{try{return sessionStorage.getItem('z19-return-to')==='/producao'?'/producao':'/filme'}catch{return '/filme'}};\n"
   + "const z19ReturnLabel=()=>z19ReturnTo()==='/producao'?'← Voltar para Pedidos a produzir':'← Voltar para o filme';\n"
   + "const z19FocusUpload=async()=>{try{await ensureDefaults();const workspace=libraryWorkspaces.library_artes;if(!workspace)throw new Error('Biblioteca de artes não encontrada.');try{sessionStorage.setItem('z19-return-to',route().split('?')[0]==='/producao'?'/producao':'/filme')}catch{}pendingQuickUploadWorkspaceId=workspace.id;pendingQuickUploadMode='film';nav('/ambiente/'+workspace.id)}catch(error){toast(error.message||'Não foi possível abrir o envio da arte.','err')}};\n"
   + "let focusMode=null;\n"
   + "const productionBoard=createProductionBoard({supabase,app,shell:(content,options)=>shell(content,options),bindCommon:()=>bindCommon(),nav,toast:(message,kind)=>toast(message,kind),zero19Orders:zero19Sync,startUploadForWorkspace:(workspaceId,context=null)=>{pendingQuickUploadWorkspaceId=workspaceId;pendingQuickUploadMode='art';pendingQuickUploadContext=context;nav('/ambiente/'+workspaceId)},actorName:()=>currentProfile?.full_name||session?.user?.email||null,focusConfig:()=>focusMode?.config?.()});\n"
   + "window.z19Board=productionBoard;\n"
   + "focusMode=installFocusMode({supabase,nav,toast:(message,kind)=>toast(message,kind),isAdmin:()=>isAdmin(),isLogged:()=>Boolean(session?.user?.id),rerender:()=>{if(session)void renderRoute()},actions:{upload:z19FocusUpload}});\n"
   + "const productionBar=installProductionBar({supabase,nav,isLogged:()=>Boolean(session?.user?.id),getConfig:()=>focusMode?.config?.()});"],
  ["  if(session&&current.split('?')[0]==='/estampas-loja')return storePrintsPage.render();",
   "  if(session&&current.split('?')[0]==='/estampas-loja')return storePrintsPage.render();\n"
   + "  if(session&&!window.__z19FocusBoot){window.__z19FocusBoot=true;void focusMode.load();void productionBar.refresh();}\n"
   + "  if(session&&current.split('?')[0]==='/producao')return productionBoard.render();\n"
   + "  if(session&&current==='/'&&focusMode?.isOn()){const home=focusMode.home();if(home&&home!=='/')return nav(home);}"],
  ["(fromFilm?'<button class=\"btn ghost\" type=\"button\" data-quick-back>← Voltar para o filme</button>':'')",
   "(fromFilm?'<button class=\"btn ghost\" type=\"button\" data-quick-back>'+z19ReturnLabel()+'</button>':'')"],
  ["bar.querySelector('[data-quick-back]')?.addEventListener('click',()=>{bar.remove();nav('/filme');});",
   "bar.querySelector('[data-quick-back]')?.addEventListener('click',()=>{bar.remove();nav(z19ReturnTo());});"],
  ["back.textContent='← Voltar para o filme';back.onclick=()=>{uploadQueue.forEach(q=>q.preview&&URL.revokeObjectURL(q.preview));uploadQueue=[];m.remove();nav('/filme')};",
   "back.textContent=z19ReturnLabel();back.onclick=()=>{uploadQueue.forEach(q=>q.preview&&URL.revokeObjectURL(q.preview));uploadQueue=[];m.remove();nav(z19ReturnTo())};"],
  ["quickUploadFilmArt:async()=>{await ensureDefaults();",
   "quickUploadFilmArt:async()=>{try{sessionStorage.setItem('z19-return-to','/filme')}catch{}await ensureDefaults();"],
]);

patch('zero19-pdv-sync.js', [["return {searchOrdersForArt,", "return {chooseFont,searchOrdersForArt,"]]);

patch('production-v217.js', [
  ["const openUnifiedPendingPicker=async({keep,preselectProject,focusSearch}={})=>{",
   "const openUnifiedPendingPicker=async({keep,preselectProject,preselectItems=null,autoAdd=false,focusSearch}={})=>{"],
  ["if(keep||preselectProject)entries.forEach((entry,index)=>{if(!(keep?.has(entry.key)||preselectProject&&progressProject(entry)===preselectProject)||entry.alreadyInFilm)return;const input=modal.querySelector('[data-entry=\"'+index+'\"]');if(input&&!input.disabled&&!input.checked){input.checked=true;input.onchange?.();}});if(preselectProject)modal.querySelector('.film-pending-row input:checked')?.closest('.film-pending-row')?.scrollIntoView({block:'center'});",
   // 2.17.110: Pedidos a produzir manda artes escolhidas (por aplicação) e adiciona sozinho (autoAdd), pelo MESMO caminho desta janela.
   "const wantItem=entry=>{if(!preselectItems)return false;const row=entry.row||{},items=new Set(preselectItems.workItems||[]),sales=new Set((preselectItems.sales||[]).map(String));return items.has(row.id)||sales.has(String(row.personalization_sale_id||''))||sales.has(String(row.placement?.external_order_item_ref||''));};"
   + "const wanted=entry=>Boolean(preselectProject&&progressProject(entry)===preselectProject||wantItem(entry));"
   + "if(keep||preselectProject||preselectItems)entries.forEach((entry,index)=>{if(!(keep?.has(entry.key)||wanted(entry))||entry.alreadyInFilm)return;const input=modal.querySelector('[data-entry=\"'+index+'\"]');if(input&&!input.disabled&&!input.checked){input.checked=true;input.onchange?.();}});if(preselectProject||preselectItems)modal.querySelector('.film-pending-row input:checked')?.closest('.film-pending-row')?.scrollIntoView({block:'center'});"
   + "if(autoAdd){const addButton=modal.querySelector('[data-add-pending]');if(selected.size&&addButton&&!addButton.disabled){ctx.toast('Mandando '+selected.size+' arte(s) para o filme…','ok');setTimeout(()=>{if(modal.isConnected)addButton.click();},80);}else{const already=entries.some(entry=>entry.alreadyInFilm&&wanted(entry));modal.remove();ctx.toast(already?'Essas artes já estão neste filme.':'Essas artes ainda não estão liberadas para o filme. Atualize a lista.','err');}}"],
  ["    ctx.bindCommon();const mediaControl=app.querySelector('#filmMedia')",
   "    try{sessionStorage.setItem('z19-return-to','/filme')}catch{}window.__z19FilmPending=options=>openUnifiedPendingPicker(options||{});"
   + "{let boardRequest=null;try{boardRequest=JSON.parse(sessionStorage.getItem('z19-board-film')||'null');sessionStorage.removeItem('z19-board-film');}catch{}if(boardRequest&&Date.now()-Number(boardRequest.at||0)<180000)setTimeout(()=>{if(pageCurrent())void openUnifiedPendingPicker({preselectProject:boardRequest.projectId||null,preselectItems:boardRequest.items||null,autoAdd:true});},900);}\n"
   + "    ctx.bindCommon();const mediaControl=app.querySelector('#filmMedia')"],
]);

// TIFF/PNG (09/12, dono: "o nome do arquivo mais enxuto, com a medida do filme, quantas artes, altura e largura exatas em cm e a
// curva de cor; sem curva fica sem curva; com curva, a entrada e a saída") e curvas salvas no banco, escolhidas em cartões.
patch('production-v217.js', [
  ["import {createInkCurveLut,loadCurveLibrary,removeCurveProfile,setDefaultCurve,STANDARD_CURVE_ID,upsertCurveProfile} from './film-curve.js?v=2.17.109';",
   "import {createInkCurveLut,loadCurveLibrary,removeCurveProfile,setDefaultCurve,STANDARD_CURVE_ID,upsertCurveProfile,syncCurveLibraryRemote,curveSparkPath} from './film-curve.js?v=2.17.109';"],
  ["  function filmExportBase(media){\n",
   String.raw`  function filmExportBase(media,options={}){
    // 2.17.110: Filme 58x123,4cm - 37 artes - curva Forte E60-S42 - 09-12 15h16 (largura e comprimento exatos do arquivo).
    const layout=lastFilm,fmt=value=>Number(value).toLocaleString('pt-BR',{maximumFractionDigits:1}),width=layout?.filmWidthMm?fmt(layout.filmWidthMm/10):'',height=layout?.lengthMm?fmt(layout.lengthMm/10):'';
    if(width&&height){const arts=layout.placements?.length||filmItems.reduce((sum,item)=>sum+Math.max(0,Number(item.quantity)||0),0),now=new Date(),pad=n=>String(n).padStart(2,'0');
      const parts=['Filme '+width+'x'+height+'cm',arts+(arts===1?' arte':' artes')];if(options.curve)parts.push(options.curve);parts.push(pad(now.getDate())+'-'+pad(now.getMonth()+1)+' '+pad(now.getHours())+'h'+pad(now.getMinutes()));
      return parts.join(' - ').replace(/→/g,'-').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[\\/:*?"<>|]+/g,'-').replace(/\s+/g,' ').trim().slice(0,150);}
    return filmExportBaseLegacy(media);
  }
  function filmExportBaseLegacy(media){
`],
  ["filmExportBase(media)+(colorMode==='rgb'?'-rgb':'-spot'+(applyCurve?'':'-sem-curva'))+'.tif'",
   "filmExportBase(media,{curve:colorMode==='rgb'?'RGB sem curva':applyCurve?'curva '+curveSnapshot.name+' E'+curveSnapshot.inputPercent+'-S'+curveSnapshot.outputPercent:'CMYK sem curva'})+'.tif'"],
  ['<label class="curve-field">Modelo<select data-curve-profile></select></label>',
   '<div class="curve-field">Curvas salvas · toque para usar<div class="curve-cards" data-curve-cards></div></div><select data-curve-profile hidden aria-hidden="true" tabindex="-1"></select>'],
  ['placeholder="Nome do modelo"><button type="button" class="btn small" data-save-curve>Salvar modelo</button><button type="button" class="btn small" data-default-curve>Fixar para próximas</button><button type="button" class="btn ghost small" data-delete-curve>Excluir modelo</button>',
   'placeholder="Nome da curva (ex.: Camisa preta forte)"><button type="button" class="btn small primary" data-save-curve>💾 Salvar curva com este nome</button><button type="button" class="btn small" data-default-curve>★ Usar sempre (padrão)</button><button type="button" class="btn ghost small" data-delete-curve>Excluir curva</button>'],
  ["curveLauncher.innerHTML='<div><b>Curva CMYK do TIFF</b><small data-curve-launch-summary>Confira cor, entrada e saída antes de gerar.</small></div><button type=\"button\" class=\"btn\" data-open-curve>Ajustar curva e comparar</button>';",
   "curveLauncher.innerHTML='<div class=\"curve-launch-head\"><div><b>Curva de cor do TIFF</b><small data-curve-launch-summary>Confira cor, entrada e saída antes de gerar.</small></div><button type=\"button\" class=\"btn\" data-open-curve>✎ Ajustar ou criar curva · antes e depois</button></div><div class=\"curve-cards\" data-curve-cards></div>';"],
  ["curveLauncher.querySelector('[data-curve-launch-summary]').textContent=`Em uso: ${activeCurve.name} · entrada ${activeCurve.inputPercent}% → saída ${activeCurve.outputPercent}%`;paintCurvePreview()};",
   "curveLauncher.querySelector('[data-curve-launch-summary]').textContent=`Em uso: ${activeCurve.name} · entrada ${activeCurve.inputPercent}% → saída ${activeCurve.outputPercent}%`;paintCurvePreview();paintCurveCards()};"],
  ["ctx.toast('Curva fixada para as próximas impressões deste computador.','ok')", "ctx.toast('Curva fixada como padrão para todos os aparelhos.','ok')"],
  ["ctx.toast('Modelo de curva salvo.','ok')", "ctx.toast('Curva salva no banco: aparece para todos os aparelhos.','ok')"],
  ["    refreshCurveSelect();\n    const tiffOptions=document.createElement('section');",
   String.raw`    function paintCurveCards(){
      const same=profile=>profile.id===activeCurve.id&&profile.inputPercent===activeCurve.inputPercent&&profile.outputPercent===activeCurve.outputPercent;
      const card=profile=>'<button type="button" class="curve-card'+(same(profile)?' is-on':'')+'" data-curve-card="'+h(profile.id)+'" aria-pressed="'+same(profile)+'"><svg viewBox="0 0 60 40" aria-hidden="true"><path d="M0 40 L60 0" class="curve-card-ref"/><path d="'+curveSparkPath(profile.inputPercent,profile.outputPercent)+'" class="curve-card-line"/></svg><b>'+h(profile.name)+'</b><small>Entrada '+profile.inputPercent+'% → saída '+profile.outputPercent+'%</small>'+(profile.id===curveLibrary.defaultId?'<em>★ padrão</em>':'')+'</button>';
      const custom=curveLibrary.profiles.some(same)?'':'<span class="curve-card is-on is-custom"><svg viewBox="0 0 60 40" aria-hidden="true"><path d="M0 40 L60 0" class="curve-card-ref"/><path d="'+curveSparkPath(activeCurve.inputPercent,activeCurve.outputPercent)+'" class="curve-card-line"/></svg><b>Ajuste desta impressão</b><small>Entrada '+activeCurve.inputPercent+'% → saída '+activeCurve.outputPercent+'%</small><em>não salva · dê um nome e salve</em></span>';
      for(const list of [curveLauncher.querySelector('[data-curve-cards]'),curvePanel.querySelector('[data-curve-cards]')]){if(!list)continue;list.innerHTML=curveLibrary.profiles.map(card).join('')+custom;
        list.querySelectorAll('[data-curve-card]').forEach(button=>button.onclick=()=>{curveSelect.value=button.dataset.curveCard;curveSelect.onchange();const apply=modal.querySelector('[data-tiff-curve]');if(apply&&!apply.checked){apply.checked=true;apply.dispatchEvent(new Event('change'))}})}
    }
    refreshCurveSelect();
    // 2.17.110: curvas salvas no banco (todos os aparelhos).
    void syncCurveLibraryRemote(supabase,owner()).then(library=>{if(!library||closed)return;curveLibrary=library;activeCurve={...(library.profiles.find(profile=>profile.id===library.defaultId)||library.profiles[0])};refreshCurveSelect();}).catch(error=>console.warn('curvas salvas',error?.message||error));
    const tiffOptions=document.createElement('section');`],
]);

for (const entry of fs.readdirSync(dist, {recursive: true, withFileTypes: true})) {
  if (!entry.isFile() || !/\.(html|js|css)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name), source = fs.readFileSync(file, 'utf8'), updated = source.replace(/\b2\.17\.109\b/g, '2.17.110');
  if (updated !== source) fs.writeFileSync(file, updated);
}
if (!read('index.html').includes('content="2.17.110"')) throw new Error('v110: versão não foi renovada.');
for (const n of ['app.js', 'production-v217.js', 'zero19-pdv-sync.js', 'production-board.js', 'production-bar.js', 'focus-mode.js', 'film-toolbar.js']) execFileSync(process.execPath, ['--check', path.join(dist, n)], {stdio: 'inherit'});
console.log('019 2.17.110 · Pedidos a produzir, barra fixa da produção, modo foco e uma rolagem só em Artes adicionadas.');
