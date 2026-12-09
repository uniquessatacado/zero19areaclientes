import assert from 'node:assert/strict';
import {createInkCurveLut} from '../film-curve.js';
import {CURVE_INK_LUT} from '../film-tiff-core.js';

const standard=createInkCurveLut(54,34);
assert.deepEqual([...standard],[...CURVE_INK_LUT],'A curva padrão 54→34 precisa permanecer idêntica à curva aprovada.');

const custom=createInkCurveLut(60,42);
assert.equal(custom.length,256);
assert.equal(custom[0],0);
assert.equal(custom[255],255);
assert.ok(custom.every((value,index)=>index===0||value>=custom[index-1]),'A curva precisa ser monotônica.');
assert.ok(Math.abs(custom[Math.round(255*.6)]-Math.round(255*.42))<=1,'O ponto entrada/saída precisa ser respeitado.');

console.log('film curve tests: ok');

// 09/12: curvas salvas no banco (todos os aparelhos); as que estavam só no aparelho sobem na primeira vez; apagar não "ressuscita".
{
  const {syncCurveLibraryRemote,configureCurveRemote,loadCurveLibrary,upsertCurveProfile,removeCurveProfile,curveSparkPath}=await import('../film-curve.js');
  const memory=()=>({store:{},getItem(k){return this.store[k]??null},setItem(k,v){this.store[k]=String(v)}});
  let db=null;const api={load:async()=>db?JSON.parse(JSON.stringify(db)):null,save:async lib=>{db=JSON.parse(JSON.stringify(lib))}};
  globalThis.localStorage=memory();configureCurveRemote(api);
  // Aparelho 1 tinha uma curva só nele.
  localStorage.setItem('z19p:spot-curves:o1',JSON.stringify({defaultId:'c1',profiles:[{id:'c1',name:'Forte',inputPercent:60,outputPercent:42}]}));
  let lib=await syncCurveLibraryRemote(null,'o1');
  assert.deepEqual(db.profiles.map(p=>p.id),['c1'],'curva do aparelho subiu para o banco');assert.equal(db.defaultId,'c1');assert.equal(lib.defaultId,'c1');
  // Aparelho 2 (vazio) recebe a curva do banco.
  globalThis.localStorage=memory();lib=await syncCurveLibraryRemote(null,'o1');
  assert.deepEqual(lib.profiles.map(p=>p.id),['zero19-54-34','c1'],'outro aparelho vê a curva');
  // Salvar uma nova no aparelho 2 grava no banco.
  lib=upsertCurveProfile(lib,{id:'c2',name:'Suave',inputPercent:50,outputPercent:40});await new Promise(r=>setTimeout(r,5));
  assert.deepEqual(db.profiles.map(p=>p.id),['c1','c2'],'curva nova salva no banco');
  // Apagar no aparelho 2; o aparelho 1 (já sincronizado) não devolve a curva apagada.
  lib=removeCurveProfile(lib,'c1');await new Promise(r=>setTimeout(r,5));assert.deepEqual(db.profiles.map(p=>p.id),['c2']);
  globalThis.localStorage=memory();localStorage.setItem('z19p:spot-curves:o1',JSON.stringify({defaultId:'c1',profiles:[{id:'c1',name:'Forte',inputPercent:60,outputPercent:42}],synced:true}));
  lib=await syncCurveLibraryRemote(null,'o1');assert.deepEqual(lib.profiles.map(p=>p.id),['zero19-54-34','c2'],'curva apagada não volta');
  assert.match(curveSparkPath(54,34),/^M0\.0 40\.0 L/);
  console.log('film curve library sync: ok');
}
