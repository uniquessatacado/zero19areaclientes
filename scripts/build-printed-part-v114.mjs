// 2.17.114 on top of 2.17.113 (10/12, dono: "quando apertar marcar como impressa, se tiver todas, para me selecionar se é todas
// ou só algumas; se é algumas, quantidade de cada uma que foi impressa").
// A central de produção (NovoVenduss, migração 20261210040000) grava em metadata.printed_qty quantas camisas daquela estampa já
// saíram impressas quando foram "só algumas". Aqui o 019 passa a contar SÓ O QUE FALTA: no Aguardando produção, no "Jogar no filme"
// da central e nas fontes de time, a estampa entra com a quantidade que falta (ex.: 4 pedidas, 1 impressa → 3 no filme).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const read = n => fs.readFileSync(path.join(dist, n), 'utf8'), write = (n, s) => fs.writeFileSync(path.join(dist, n), s);
if (!read('index.html').includes('content="2.17.113"')) throw new Error('v114 exige a base 2.17.113.');
function patch(name, pairs) {
  let source = read(name);
  for (const [before, after] of pairs) {
    const count = source.split(before).length - 1;
    if (count !== 1) throw new Error('v114 ' + name + ': trecho alterado ou repetido (' + count + '×): ' + before.slice(0, 100));
    source = source.split(before).join(after);
  }
  write(name, source);
}
// Só o que falta imprimir (a quantidade pedida fica em metadata.ordered_quantity).
const remaining = "row=>{const done=Math.max(0,Number(row?.metadata?.printed_qty)||0),qty=Math.max(1,Number(row?.quantity)||1);"
  + "return done>0&&done<qty&&row.stage!=='production'?{...row,quantity:qty-done,metadata:{...(row.metadata||{}),ordered_quantity:qty}}:row;}";
patch('zero19-pdv-sync.js', [
  ["let items=wi.data||[];", "let items=(wi.data||[]).map(" + remaining + ");"],
]);
patch('production-v217.js', [
  ["rows=(data||[]).filter(row=>row.metadata?.font_set_id&&setMap.has(row.metadata.font_set_id))",
   "rows=(data||[]).map(" + remaining + ").filter(row=>row.metadata?.font_set_id&&setMap.has(row.metadata.font_set_id))"],
]);
for (const entry of fs.readdirSync(dist, {recursive: true, withFileTypes: true})) {
  if (!entry.isFile() || !/\.(html|js|css)$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name), source = fs.readFileSync(file, 'utf8'), updated = source.replace(/\b2\.17\.113\b/g, '2.17.114');
  if (updated !== source) fs.writeFileSync(file, updated);
}
if (!read('index.html').includes('content="2.17.114"')) throw new Error('v114: versão não foi renovada.');
for (const name of ['production-v217.js', 'zero19-pdv-sync.js']) execFileSync(process.execPath, ['--check', path.join(dist, name)], {stdio: 'inherit'});
console.log('019 2.17.114 · Só algumas impressas: o filme conta só o que falta.');
