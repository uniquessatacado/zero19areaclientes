// 2.17.111 on top of 2.17.110 (09/12, dono: "o filme tem que estar igual em todo lugar: abro no celular e no computador e tem
// coisa diferente; rascunho salvo, coisa que adicionei, filme montado, curvas: tudo no banco, atualizado em todo lugar").
// O rascunho em montagem é UM da loja (film-cloud-draft.js usa a linha da conta) e os rascunhos salvos são da loja
// (film-saved-drafts.js). No Montar filme, a cada 8 s confere se outro aparelho mudou o filme; sem alteração local pendente,
// traz a versão nova (com alteração local, o aviso de conflito de sempre deixa escolher).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = n => fs.readFileSync(path.join(dist, n), 'utf8'), write = (n, s) => fs.writeFileSync(path.join(dist, n), s);
if (!read('index.html').includes('content="2.17.110"')) throw new Error('v111 exige a base 2.17.110.');
if (!read('film-cloud-draft.js').includes('remoteRevision')) throw new Error('v111: film-cloud-draft.js sem o filme da loja.');
function patch(name, pairs) {
  let source = read(name);
  for (const [before, after] of pairs) {
    const count = source.split(before).length - 1;
    if (count !== 1) throw new Error('v111 ' + name + ': trecho alterado ou repetido (' + count + '×): ' + before.slice(0, 100));
    source = source.split(before).join(after);
  }
  write(name, source);
}
patch('production-v217.js', [
  ['Rascunho na nuvem · seu usuário', 'Filme da loja · igual em todos os aparelhos'],
  ['Disponível para seu usuário em outro aparelho.', 'Igual em todos os aparelhos e logins da loja.'],
  ['Isso substitui o rascunho do seu usuário por um filme vazio no banco.', 'Isso esvazia o filme da loja (em todos os aparelhos).'],
  ["window.__z19FilmPending=options=>openUnifiedPendingPicker(options||{});",
   "window.__z19FilmPending=options=>openUnifiedPendingPicker(options||{});"
   + "{const filmLive=setInterval(async()=>{if(!pageCurrent()){clearInterval(filmLive);return;}if(document.hidden||!filmDraftStore?.remoteRevision||filmDraftStore.revision==null||filmDraftDirty||filmDraftSaving||filmDraftConflict||document.querySelector('.modal-backdrop,.pb-panel,.film-pending-modal'))return;"
   + "try{const remote=await filmDraftStore.remoteRevision();if(remote&&remote>filmDraftStore.revision&&!filmDraftDirty&&!filmDraftSaving&&pageCurrent()){await reloadFilmDraft(false);ctx.toast('Filme atualizado com o que mudou em outro aparelho.','ok');}}catch(error){console.warn('filme da loja',error?.message||error);}},8000);}"],
]);
for (const entry of fs.readdirSync(dist, {recursive: true, withFileTypes: true})) {
  if (!entry.isFile() || !/\.(html|js|css)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name), source = fs.readFileSync(file, 'utf8'), updated = source.replace(/\b2\.17\.110\b/g, '2.17.111');
  if (updated !== source) fs.writeFileSync(file, updated);
}
if (!read('index.html').includes('content="2.17.111"')) throw new Error('v111: versão não foi renovada.');
for (const n of ['production-v217.js', 'film-cloud-draft.js', 'film-saved-drafts.js']) execFileSync(process.execPath, ['--check', path.join(dist, n)], {stdio: 'inherit'});
console.log('019 2.17.111 · Filme da loja igual em todos os aparelhos e logins (atualiza sozinho).');
