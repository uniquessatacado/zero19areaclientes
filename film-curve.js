import {CURVE_INK_LUT} from './film-tiff-core.js?v=2.17.9';

export const STANDARD_CURVE_ID='zero19-54-34';
export const STANDARD_CURVE_PROFILE=Object.freeze({id:STANDARD_CURVE_ID,name:'Padrão ZERO19 54 → 34',inputPercent:54,outputPercent:34,builtIn:true});
const STORAGE_PREFIX='z19p:spot-curves:';

const clampPercent=value=>Math.max(1,Math.min(99,Math.round(Number(value)||0)));
const cleanProfile=(profile,index=0)=>({
  id:String(profile?.id||`curve-${Date.now()}-${index}`),
  name:String(profile?.name||'Curva sem nome').trim().slice(0,60)||'Curva sem nome',
  inputPercent:clampPercent(profile?.inputPercent),
  outputPercent:clampPercent(profile?.outputPercent),
  builtIn:Boolean(profile?.builtIn),
});

export function createInkCurveLut(inputPercent=54,outputPercent=34){
  const input=clampPercent(inputPercent),output=clampPercent(outputPercent);
  if(input===54&&output===34)return Uint8Array.from(CURVE_INK_LUT);
  const x=Math.round(input*255/100),y=Math.round(output*255/100),lut=new Uint8Array(256);
  for(let level=0;level<256;level++){
    const mapped=level<=x
      ? level*y/Math.max(1,x)
      : y+(level-x)*(255-y)/Math.max(1,255-x);
    lut[level]=Math.max(0,Math.min(255,Math.round(mapped)));
  }
  return lut;
}

export function loadCurveLibrary(ownerId='local'){
  const storageKey=STORAGE_PREFIX+String(ownerId||'local');
  let stored={};
  try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}')||{}}catch{}
  const custom=Array.isArray(stored.profiles)?stored.profiles.map(cleanProfile).filter(profile=>profile.id!==STANDARD_CURVE_ID):[];
  const profiles=[STANDARD_CURVE_PROFILE,...custom];
  const selected=profiles.find(profile=>profile.id===stored.defaultId)||STANDARD_CURVE_PROFILE;
  return {storageKey,profiles,defaultId:selected.id};
}

// 09/12 (dono: "salvar a curva de cor com um nome para usar depois; fica salvo no banco de dados certinho"): as curvas salvas
// ficam no banco da conta (z19p_ui_settings.curve_library, todos os aparelhos). O aparelho guarda uma cópia para abrir na hora;
// na primeira vez, as curvas que já estavam só neste computador sobem para o banco.
let remoteApi=null;
export function configureCurveRemote(api){remoteApi=api||null}
function curveRemoteFor(supabase){
  if(!remoteApi&&supabase?.rpc)remoteApi={
    load:async()=>{const {data,error}=await supabase.rpc('z19p_curves_get');if(error)throw error;return data||null},
    save:async library=>{const {error}=await supabase.rpc('z19p_curves_save',{p_library:library});if(error)throw error}};
  return remoteApi;
}
export function saveCurveLibrary(library){
  const profiles=(library.profiles||[]).filter(profile=>profile.id!==STANDARD_CURVE_ID).map(cleanProfile);
  const defaultId=[STANDARD_CURVE_ID,...profiles.map(profile=>profile.id)].includes(library.defaultId)?library.defaultId:STANDARD_CURVE_ID;
  let synced=false;try{synced=Boolean(JSON.parse(localStorage.getItem(library.storageKey)||'{}')?.synced)}catch{}
  localStorage.setItem(library.storageKey,JSON.stringify({defaultId,profiles,synced}));
  if(remoteApi)remoteApi.save({defaultId,profiles}).then(()=>{try{localStorage.setItem(library.storageKey,JSON.stringify({defaultId,profiles,synced:true}))}catch{}}).catch(error=>console.warn('curvas no banco',error?.message||error));
  return {...library,profiles:[STANDARD_CURVE_PROFILE,...profiles],defaultId};
}
/** Lê as curvas do banco (todos os aparelhos). Sem banco (ou erro), fica com as do aparelho. */
export async function syncCurveLibraryRemote(supabase,ownerId='local'){
  const local=loadCurveLibrary(ownerId),api=curveRemoteFor(supabase);if(!api)return local;
  let stored={};try{stored=JSON.parse(localStorage.getItem(local.storageKey)||'{}')||{}}catch{}
  const data=await api.load();
  const remote=Array.isArray(data?.profiles)?data.profiles.map(cleanProfile).filter(profile=>profile.id!==STANDARD_CURVE_ID):null;
  const localCustom=local.profiles.filter(profile=>profile.id!==STANDARD_CURVE_ID);
  // Depois da primeira subida o banco manda (curva apagada em outro aparelho não volta); antes disso junta as deste aparelho.
  const profiles=remote&&stored.synced?remote:[...(remote||[]),...localCustom.filter(profile=>!(remote||[]).some(item=>item.id===profile.id))];
  const ids=[STANDARD_CURVE_ID,...profiles.map(profile=>profile.id)];
  const defaultId=ids.includes(data?.defaultId)?data.defaultId:ids.includes(local.defaultId)?local.defaultId:STANDARD_CURVE_ID;
  const upload=!remote||profiles.length!==remote.length||data?.defaultId!==defaultId;
  if(upload)await api.save({defaultId,profiles});
  localStorage.setItem(local.storageKey,JSON.stringify({defaultId,profiles,synced:true}));
  return {storageKey:local.storageKey,profiles:[STANDARD_CURVE_PROFILE,...profiles],defaultId};
}
/** Desenho pequeno da curva (para os cartões). */
export function curveSparkPath(inputPercent,outputPercent,width=60,height=40){
  const lut=createInkCurveLut(inputPercent,outputPercent);let d='';
  for(let x=0;x<=255;x+=15){d+=(x?' L':'M')+(x/255*width).toFixed(1)+' '+(height-lut[x]/255*height).toFixed(1)}
  return d+' L'+width+' '+(height-lut[255]/255*height).toFixed(1);
}

export function upsertCurveProfile(library,profile){
  const next=cleanProfile(profile);
  const profiles=(library.profiles||[]).filter(item=>item.id!==next.id&&item.id!==STANDARD_CURVE_ID);
  profiles.push(next);
  return saveCurveLibrary({...library,profiles:[STANDARD_CURVE_PROFILE,...profiles]});
}

export function removeCurveProfile(library,id){
  if(id===STANDARD_CURVE_ID)return library;
  const profiles=(library.profiles||[]).filter(profile=>profile.id!==id);
  const defaultId=library.defaultId===id?STANDARD_CURVE_ID:library.defaultId;
  return saveCurveLibrary({...library,profiles,defaultId});
}

export function setDefaultCurve(library,id){
  return saveCurveLibrary({...library,defaultId:id});
}
