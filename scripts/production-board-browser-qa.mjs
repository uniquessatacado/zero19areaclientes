// 2.17.110 (09/12): Pedidos a produzir, barra fixa da produção, painel no Montar filme, modo foco e a rolagem única de "Artes
// adicionadas" — no app inteiro do dist, com banco e armazenamento SIMULADOS (nada real é lido ou gravado).
// Uso: node scripts/production-board-browser-qa.mjs [pasta das fotos]   (rode depois do build)
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),dist=path.resolve(process.env.QA_DIST||path.join(root,'dist'));
const out=path.resolve(process.argv[2]||await fs.mkdtemp(path.join(os.tmpdir(),'z19-queue-')));await fs.mkdir(out,{recursive:true});
const watchdog=setTimeout(()=>{console.log('watchdog');process.exit(2)},420000);watchdog.unref?.();

function png(w,h,[r,g,b]){
  const raw=Buffer.alloc((w*4+1)*h);for(let y=0;y<h;y++){raw[y*(w*4+1)]=0;for(let x=0;x<w;x++){const o=y*(w*4+1)+1+x*4,inside=x>w*.1&&x<w*.9&&y>h*.1&&y<h*.9;raw[o]=r;raw[o+1]=g;raw[o+2]=b;raw[o+3]=inside?255:0;}}
  const table=Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0});
  const crc=buf=>{let c=0xffffffff;for(const v of buf)c=table[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0};
  const chunk=(type,data)=>{const len=Buffer.alloc(4);len.writeUInt32BE(data.length);const td=Buffer.concat([Buffer.from(type),data]);const c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([len,td,c])};
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(w,0);ihdr.writeUInt32BE(h,4);ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
const artPng=png(1200,960,[37,99,235]),uploadFile=path.join(out,'arte-do-cliente.png'),uploadBack=path.join(out,'arte-costas.png');await fs.writeFile(uploadFile,png(1500,1200,[225,29,72]));await fs.writeFile(uploadBack,png(1200,1500,[22,163,74]));

const OWNER='5b0f6a52-6a0e-4a8e-9d3c-1f2a3b4c5d6e',USER=OWNER;
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const now=Date.now(),iso=ms=>new Date(ms).toISOString(),day=86400000;
const key=ms=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(ms));
// Pedidos: a ordem antiga (prazo) seria Carla, Bruno, Ana, Davi; a fila do banco é Ana (PDV atrasado), Bruno, Carla, Davi.
const orders=[
  {n:1,number:50001,client:'Ana PDV',origin:'PDV',pickup:true,stage:'awaiting_art',promised:now-2*day,created:now-5*day},
  {n:2,number:50002,client:'Bruno Site',origin:'SITE',pickup:false,stage:'ready_production',promised:now-3*day,created:now-4*day,asset:true},
  {n:3,number:50003,client:'Carla Site',origin:'SITE',pickup:false,stage:'awaiting_font',promised:now-4*day,created:now-3*day},
  {n:4,number:50004,client:'Davi PDV',origin:'PDV',pickup:true,stage:'production',promised:now+day,created:now-2*day},
  {n:5,number:50005,client:'Eva Pronta',origin:'PDV',pickup:true,stage:'ready_pickup',promised:now-day,created:now-6*day},
];
const data={z19p_profiles:[{id:USER,account_owner_id:OWNER,full_name:'Clovis Teste',role:'admin',active:true,email:'equipe@zero19.test'}],
  z19p_workspaces:[],z19p_projects:[],z19p_zero19_work_items:[],z19p_assets:[],z19p_asset_print_profiles:[],z19p_folders:[],z19p_asset_placements:[],personalization_sales:[],
  z19p_print_media_profiles:[{id:uuid(900),owner_id:OWNER,name:'Filme 58 cm',usable_width_cm:58,width_cm:60,active:true,is_default:true,created_at:iso(now)}]};
for(const o of orders){
  const ws=uuid(100+o.n),pr=uuid(200+o.n),ord=uuid(300+o.n),sale=uuid(400+o.n),wi=uuid(500+o.n);o.ws=ws;o.project=pr;o.order=ord;o.sale=sale;o.item=wi;
  data.z19p_workspaces.push({id:ws,owner_id:OWNER,client_name:o.client,company_name:o.client,phone:'1999999000'+o.n,workspace_type:'client',created_at:iso(o.created),updated_at:iso(o.created)});
  data.z19p_projects.push({id:pr,owner_id:OWNER,workspace_id:ws,title:'Pedido '+o.number,sequence_no:1,official_order_ref:ord,official_order_source:'zero19_pdv',official_order_status:'open',official_order_payload:{display_id:o.number},promised_at:iso(o.promised),source_order_created_at:iso(o.created),created_at:iso(o.created),updated_at:iso(o.created)});
  if(o.asset){data.z19p_assets.push({id:uuid(600+o.n),owner_id:OWNER,workspace_id:ws,project_id:pr,folder_id:null,name:'Arte do pedido '+o.number,asset_type:'arte',processed_path:`w/a${o.n}/processed.png`,original_path:`w/a${o.n}/original.png`,width:1200,height:960,metadata:{personalization_sale_id:sale},created_at:iso(now-day)});
    data.z19p_asset_print_profiles.push({id:uuid(700+o.n),owner_id:OWNER,asset_id:uuid(600+o.n),ready_for_print:true,default_width_cm:25,default_height_cm:20,aspect_ratio:1.25,halftone:false,allow_internal_nesting:true,rotation_policy:'free'});}
  data.z19p_zero19_work_items.push({id:wi,owner_id:OWNER,workspace_id:ws,project_id:pr,tenant_id:'t',order_id:ord,personalization_sale_id:sale,kind:o.stage==='awaiting_font'?'NAME_NUMBER':'ART',stage:o.stage,quantity:2,text_value:'Estampa frente',garment_name:'Camiseta',garment_size:'M',requires_art:true,asset_id:o.asset?uuid(600+o.n):null,promised_at:iso(o.promised),metadata:{details:[{production:{width_cm:25,height_cm:20,position_label:'Frente · meio do peito'}}]},created_at:iso(o.created)});
}
// 2.17.91: pedido como o 50704 — 2 posições (peito 9 cm e costas 30 cm), 2 camisas diferentes em cada = 4 aplicações.
const multi={n:6,number:50006,client:'Fabio Duas Posicoes',origin:'PDV',pickup:true,created:now-day,promised:now+2*day};
{const ws=uuid(106),pr=uuid(206),ord=uuid(306);multi.ws=ws;multi.project=pr;multi.order=ord;orders.push({...multi,stage:'awaiting_art'});
  data.z19p_workspaces.push({id:ws,owner_id:OWNER,client_name:multi.client,company_name:multi.client,phone:'19999990006',workspace_type:'client',created_at:iso(multi.created),updated_at:iso(multi.created)});
  data.z19p_projects.push({id:pr,owner_id:OWNER,workspace_id:ws,title:'Pedido 50006',sequence_no:1,official_order_ref:ord,official_order_source:'zero19_pdv',official_order_status:'open',official_order_payload:{display_id:50006},promised_at:iso(multi.promised),source_order_created_at:iso(multi.created),created_at:iso(multi.created),updated_at:iso(multi.created)});
  [['Peito esquerdo',9,3,'Dry fit P'],['Peito esquerdo',9,4,'Poliamida G'],['Costas · em cima',30,3,'Dry fit P'],['Costas · em cima',30,4,'Poliamida G']].forEach(([label,width,qty,garment],k)=>data.z19p_zero19_work_items.push({id:uuid(560+k),owner_id:OWNER,workspace_id:ws,project_id:pr,tenant_id:'t',order_id:ord,personalization_sale_id:uuid(460+k),kind:'NEW_ART',stage:'awaiting_art',quantity:qty,text_value:label,garment_name:garment,requires_art:true,asset_id:null,promised_at:iso(multi.promised),metadata:{details:[{production:{width_cm:width,height_cm:width,position_label:label}}]},created_at:iso(multi.created)}));}
// Arte de empresa: duas artes da biblioteca, a mais nova tem de vir primeiro.
const LIB=uuid(150);data.z19p_workspaces.push({id:LIB,owner_id:OWNER,company_name:'Biblioteca ZERO19',workspace_type:'library',created_at:iso(now),updated_at:iso(now)});
for(const [n,name,age] of [[1,'Zebra antiga',30],[2,'Arte nova de hoje',0.1]]){data.z19p_assets.push({id:uuid(800+n),owner_id:OWNER,workspace_id:LIB,project_id:null,folder_id:null,name,asset_type:'arte',processed_path:`lib/a${n}/processed.png`,original_path:`lib/a${n}/original.png`,width:1200,height:960,metadata:{},created_at:iso(now-age*day)});data.z19p_asset_print_profiles.push({id:uuid(850+n),owner_id:OWNER,asset_id:uuid(800+n),ready_for_print:true,default_width_cm:10,default_height_cm:8,aspect_ratio:1.25,halftone:false,allow_internal_nesting:true,rotation_policy:'free'});}
const queue=[
  {o:orders[0],position:1,kind:'PICKUP',due_at:iso(orders[0].promised)},
  {o:orders[1],position:2,kind:'SEND_BY',send_by:key(now),dispatch:key(now),customer_date:key(now+3*day),freight_name:'SEDEX',transport_days:2},
  {o:orders[2],position:3,kind:'SEND_LATE',send_by:key(now),dispatch:key(now),last_post:key(now-2*day),customer_date:key(now),freight_name:'J&T Express',transport_days:5},
  {o:orders[3],position:4,kind:'PICKUP',due_at:iso(orders[3].promised)},
].map(({o,...q})=>({order_id:o.order,number:o.number,origin:o.origin,pdv:o.origin==='PDV',pickup:o.pickup,cutoff_hour:18,today:key(now),held_until:null,manual:null,customer_name:o.client,...q}));

const fake=`
const data=${JSON.stringify(data)},queue=${JSON.stringify(queue)},orders=${JSON.stringify(orders)},origin=location.origin;
window.qa={rpc:[],writes:[]};
const session={access_token:'qa',user:{id:'${USER}',email:'equipe@zero19.test',user_metadata:{full_name:'Clovis Teste'}}};
const match=(r,[k,v,op])=>op==='eq'?(r[k]===undefined||r[k]===v):op==='in'?(r[k]===undefined||v.includes(r[k])):op==='is'?(r[k]===undefined||r[k]===v||(v===null&&r[k]==null)):true;
const uid=()=>crypto.randomUUID();
function builder(table){const filters=[];let single=false,maybe=false,head=false,from=0,to=null,write=null;
 const rows=()=>(data[table]=data[table]||[]).filter(r=>filters.every(f=>match(r,f)));
 const run=()=>{let result;
  if(write?.op==='insert'){const list=(Array.isArray(write.value)?write.value:[write.value]).map(v=>({id:v.id||uid(),created_at:new Date().toISOString(),...v}));data[table].push(...list);window.qa.writes.push(table+':insert');if(table==='z19p_assets')window.qa.assets=(window.qa.assets||[]).concat(list);result=list;}
  else if(write?.op==='upsert'){const keyName=(write.options?.onConflict||'id').split(',')[0];const list=(Array.isArray(write.value)?write.value:[write.value]).map(v=>{const i=data[table].findIndex(r=>r[keyName]===v[keyName]);const row={...(i>=0?data[table][i]:{id:uid()}),...v};if(i>=0)data[table][i]=row;else data[table].push(row);return row});window.qa.writes.push(table+':upsert');result=list;}
  else if(write?.op==='update'){const list=rows();for(const r of list)Object.assign(r,write.value);window.qa.writes.push(table+':update');result=list;}
  else if(write?.op==='delete'){const list=rows();data[table]=data[table].filter(r=>!list.includes(r));result=list;}
  else result=rows();
  if(to!==null)result=result.slice(from,to+1);
  return single||maybe?{data:result[0]||null,error:single&&!result[0]?{message:'not found',code:'PGRST116'}:null}:{data:head?null:result,error:null,count:result.length};};
 const q=new Proxy({},{get(_,prop){
  if(prop==='then')return (ok,fail)=>new Promise(r=>setTimeout(r,25)).then(run).then(ok,fail);
  if(prop==='eq')return (k,v)=>{filters.push([k,v,'eq']);return q};
  if(prop==='in')return (k,v)=>{filters.push([k,v,'in']);return q};
  if(prop==='is')return (k,v)=>{filters.push([k,v,'is']);return q};
  if(prop==='range')return (a,b)=>{from=a;to=b;return q};
  if(prop==='single')return ()=>{single=true;return q};
  if(prop==='maybeSingle')return ()=>{maybe=true;return q};
  if(prop==='select')return (_s,opts)=>{if(opts&&opts.head)head=true;return q};
  if(prop==='insert')return value=>{write={op:'insert',value};return q};
  if(prop==='upsert')return (value,options)=>{write={op:'upsert',value,options};return q};
  if(prop==='update')return value=>{write={op:'update',value};return q};
  if(prop==='delete')return ()=>{write={op:'delete'};return q};
  return ()=>q;}});return q;}
const chain=new Proxy(function(){},{get:(_,p)=>p==='then'?undefined:chain,apply:()=>chain});
const art=(bucket,p,t)=>origin+'/qa-art/'+bucket+'/'+p+(t?'?w='+t.width:'');

const PRE=['awaiting_art','art_received','awaiting_halftone','awaiting_font','ready_production'];
window.qa.focus={enabled:false,config:{},updated_at:null,updated_by:null};
function boardData(countsOnly){
  const now=Date.now(),dayMs=86400000,todayKey=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());
  const rows=[];
  for(const o of orders){
    const items=data.z19p_zero19_work_items.filter(w=>w.order_id===o.order&&!['delivered','cancelled'].includes(w.stage));if(!items.length)continue;
    const c={art:0,develop:0,font:0,print:0,printed:0,ready:0,release:0,total:items.length};
    for(const w of items){if(['awaiting_art','art_received','awaiting_halftone','awaiting_font'].includes(w.stage))c.art++;if(w.stage==='awaiting_font')c.font++;if(w.stage==='ready_production')c.print++;if(w.stage==='production')c.printed++;if(w.stage==='ready_pickup')c.ready++;}
    const q=queue.find(x=>x.order_id===o.order),producing=c.art+c.print+c.printed>0,ready=!producing&&c.ready>0;
    const due=producing?(q?.due_at||(q?.kind==='SEND_LATE'?new Date(now-dayMs).toISOString():q?new Date(now+3600e3).toISOString():new Date(o.promised).toISOString())):null;
    const dueKey=due?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date(due)):null;
    rows.push({order_id:o.order,number:o.number,position:q?.position??null,origin:o.origin,pickup:o.pickup,paid:o.n!==4,pay_at_pickup:false,customer_name:o.client,customer_phone:'1999999000'+o.n,
      shipping_method:o.pickup?'RETIRADA NA LOJA':'SEDEX',created_at:new Date(o.created).toISOString(),due_at:due,deadline_kind:q?.kind||(o.pickup?'PICKUP':'SEND_BY'),freight_name:q?.freight_name||null,customer_date:q?.customer_date||null,
      overdue:Boolean(producing&&due&&new Date(due).getTime()<now),due_today:dueKey===todayKey,producing,ready,counts:c,progress:{stage:ready?'READY':o.n===4?'PRESSING':'ART_PRODUCING',times:{ready_at:ready?new Date(now-3600e3).toISOString():null}},
      items:items.map(w=>{const p=w.metadata?.details?.[0]?.production||{},asset=data.z19p_assets.find(a=>a.id===w.asset_id);return {id:w.id,stage:w.stage,kind:w.kind,quantity:w.quantity||1,project_id:w.project_id,workspace_id:w.workspace_id,sale_id:w.personalization_sale_id,asset_id:w.asset_id,
        garment:[w.garment_name,w.garment_size].filter(Boolean).join(' · '),position:p.position_label||'Frente · meio do peito',width_cm:p.width_cm||25,art_source:p.art_source||(w.stage==='awaiting_art'?'WHATSAPP':null),top_text:p.top_text||null,number:p.number||null,
        printed_manual:Boolean(w.metadata?.printed_manual),preview:asset?{bucket:'z19p-assets',path:asset.processed_path}:null}})});
  }
  rows.sort((a,b)=>(a.ready-b.ready)||((a.position??999)-(b.position??999)));
  const n=f=>rows.filter(f).length;
  const counts={producing:n(r=>r.producing),overdue:n(r=>r.overdue),today:n(r=>r.producing&&r.due_today&&!r.overdue),art:n(r=>r.counts.art>0),develop:0,font:n(r=>r.counts.font>0),print:n(r=>r.counts.print>0),
    printed:n(r=>r.counts.printed>0&&!r.counts.art&&!r.counts.print),ready_pickup:n(r=>r.ready&&r.pickup),ready_ship:n(r=>r.ready&&!r.pickup),release:0,arts_to_print:rows.reduce((s,r)=>s+r.counts.print,0)};
  return {now:new Date().toISOString(),counts,orders:countsOnly?[]:rows};
}
async function rpc(name,args={}){await new Promise(r=>setTimeout(r,25));window.qa.rpc.push(name);
 if(name==='zero19_production_board')return {data:boardData(Boolean(args.p_counts_only)),error:null};
 if(name==='z19p_focus_get')return {data:{...window.qa.focus},error:null};
 if(name==='z19p_focus_set'){window.qa.focus.enabled=Boolean(args.p_enabled);window.qa.focusSets=(window.qa.focusSets||0)+1;return {data:{...window.qa.focus},error:null};}
 if(name==='z19p_focus_save_config'){window.qa.focus.config=args.p_config;window.qa.focusSaved=(window.qa.focusSaved||0)+1;return {data:{...window.qa.focus},error:null};}
 if(name==='z19p_zero19_mark_items_printed'){window.qa.printedItems=(window.qa.printedItems||[]).concat([args]);let changed=0;for(const w of data.z19p_zero19_work_items){if(!(args.p_work_item_ids||[]).includes(w.id))continue;if(!args.p_undo&&PRE.includes(w.stage)){w.metadata={...(w.metadata||{}),printed_manual:{from_stage:w.stage}};w.stage='production';changed++;}else if(args.p_undo&&w.stage==='production'){w.stage=w.metadata?.printed_manual?.from_stage||'ready_production';delete w.metadata.printed_manual;changed++;}}return {data:{changed},error:null};}
 if(name==='zero19_board_ready'||name==='zero19_confirm_order_produced'){window.qa.notify=(window.qa.notify||[]).concat([args.p_notify]);window.qa.readyOrders=(window.qa.readyOrders||[]).concat([args.p_order_id]);for(const w of data.z19p_zero19_work_items)if(w.order_id===args.p_order_id&&!['delivered','cancelled'].includes(w.stage))w.stage='ready_pickup';return {data:{success:true,paid:true},error:null};}
 if(name==='zero19_board_deliver'||name==='zero19_deliver_order'){window.qa.notify=(window.qa.notify||[]).concat([args.p_notify]);window.qa.deliveredOrders=(window.qa.deliveredOrders||[]).concat([args.p_order_id]);for(const w of data.z19p_zero19_work_items)if(w.order_id===args.p_order_id)w.stage='delivered';return {data:{success:true,balance_due:0},error:null};}
 if(name==='z19p_curves_get')return {data:window.qa.curves||null,error:null};
 if(name==='z19p_curves_save'){window.qa.curves=args.p_library;window.qa.curveSaves=(window.qa.curveSaves||0)+1;return {data:args.p_library,error:null};}
 if(name==='zero19_production_photo_manifest')return {data:{fingerprint:'0'.repeat(32),photo_count:0},error:null};

 if(name==='zero19_production_order_queue')return {data:queue,error:null};
 if(name==='z19p_zero19_order_picker'){const query=String(args.p_query||'');const rows=orders.filter(o=>!query||String(o.number).includes(query)||o.client.toLowerCase().includes(query.toLowerCase())).map(o=>({order_id:o.order,display_id:o.number,customer_name:o.client,whatsapp:'(19) 99999-000'+o.n,personalization_count:1,integrated_stage:o.stage,created_at:new Date(o.created).toISOString()}));return {data:{rows,total:rows.length},error:null};}
 if(name==='z19p_sync_zero19_order'){const o=orders.find(x=>x.order===args.p_order_id);return {data:o?{project_id:o.project,workspace_id:o.ws}:null,error:null};}
 if(name==='z19p_zero19_force_stage'){window.qa.forced=(window.qa.forced||[]).concat([args]);for(const w of data.z19p_zero19_work_items)if(w.project_id===args.p_project_id)w.stage=args.p_stage;return {data:{stage:args.p_stage},error:null};}
 if(name==='z19p_zero19_mark_delivered'){window.qa.delivered=(window.qa.delivered||[]).concat([args]);for(const w of data.z19p_zero19_work_items)if(w.project_id===args.p_project_id)w.stage='delivered';return {data:{stage:'delivered'},error:null};}
 if(name==='z19p_zero19_mark_art_ready'){window.qa.markedAll=(window.qa.markedAll||[]).concat([args]);const item=data.z19p_zero19_work_items.find(w=>w.project_id===args.p_project_id&&w.personalization_sale_id===args.p_personalization_sale_id);if(!item)return {data:null,error:{message:'Item não encontrado'}};item.asset_id=args.p_asset_id;item.stage='ready_production';window.qa.marked=args;return {data:{stage:'ready_production'},error:null};}
 if(name==='z19p_pending_film_items')return {data:[],error:null};
 if(name==='z19p_zero19_undo_printed'){window.qa.undone=(window.qa.undone||[]).concat([args]);for(const w of data.z19p_zero19_work_items)if((args.p_sale_ids||[]).includes(w.personalization_sale_id))w.stage='ready_production';return {data:{items:(args.p_sale_ids||[]).length,placements:0},error:null};}
 if(name==='z19p_mark_selected_order_production'){window.qa.printed=(window.qa.printed||[]).concat([args]);for(const w of data.z19p_zero19_work_items)if((args.p_sale_ids||[]).includes(w.personalization_sale_id))w.stage='production';return {data:{projects:1,placements:0,personalizations:(args.p_sale_ids||[]).length},error:null};}
 return {data:/flow|snapshot/.test(name)?{}:name.includes('progress')?{}:null,error:null};}
export function createClient(){return {
 auth:{getSession:async()=>({data:{session},error:null}),getUser:async()=>({data:{user:session.user},error:null}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({error:null}),refreshSession:async()=>({data:{session},error:null})},
 from:builder,rpc,
 storage:{from:bucket=>({getPublicUrl:(p,o)=>({data:{publicUrl:art(bucket,p,o&&o.transform)}}),
   createSignedUrl:async(p,_s,o)=>({data:{signedUrl:art(bucket,p,o&&o.transform)+(o&&o.transform?'&':'?')+'token=x'},error:null}),
   createSignedUrls:async paths=>({data:paths.map(p=>({path:p,signedUrl:art(bucket,p)+'?token=x'})),error:null}),
   upload:async()=>({data:{},error:null}),remove:async()=>({data:[],error:null}),download:async()=>({data:null,error:{message:'qa'}})})},
 functions:{invoke:async()=>({data:null,error:null})},channel:()=>chain,removeChannel:()=>{},removeAllChannels:()=>{}};}
export default {createClient};`;

const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.wasm':'application/wasm','.icc':'application/octet-stream'};
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://x');
  if(url.pathname.startsWith('/qa-art/')){res.writeHead(200,{'content-type':'image/png','access-control-allow-origin':'*','cache-control':'no-store'});res.end(artPng);return;}
  const name=decodeURIComponent(url.pathname).replace(/^\//,'')||'index.html',file=path.resolve(dist,name);
  if(!file.startsWith(dist)){res.writeHead(403);return res.end()}
  try{const body=await fs.readFile(file);res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});res.end(body)}catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=process.env.QA_BROWSER||(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe');
const port=9300+Math.floor(Math.random()*300),profile=await fs.mkdtemp(path.join(os.tmpdir(),'z19-queue-prof-'));
const child=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--remote-allow-origins=*','--remote-debugging-port='+port,'--user-data-dir='+profile,'about:blank'],{stdio:'ignore'});
const delay=ms=>new Promise(r=>setTimeout(r,ms)),pending=new Map(),errors=[],consoleErrors=[];let socket,id=0;
const send=(method,params={})=>{const k=++id;return new Promise((resolve,reject)=>{const t=setTimeout(()=>{pending.delete(k);reject(Error('CDP timeout '+method))},30000);pending.set(k,{resolve:v=>{clearTimeout(t);resolve(v)},reject:e=>{clearTimeout(t);reject(e)}});socket.send(JSON.stringify({id:k,method,params}))})};
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value};
const wait=async(expression,label,timeout=20000)=>{const end=Date.now()+timeout;while(Date.now()<end){if(await evaluate('!!('+expression+')').catch(()=>false))return;await delay(60)}throw Error('Timeout: '+label+'\n'+(await evaluate('document.body.innerText.slice(0,1500)').catch(()=>'')))};
const shot=async name=>{const d=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path.join(out,name+'.png'),Buffer.from(d.data,'base64'))};
const clickText=(text,scope='document')=>evaluate(`(()=>{const b=[...${scope}.querySelectorAll('button,a')].find(b=>b.textContent.replace(/\\s+/g,' ').trim().includes(${JSON.stringify(text)})&&!b.disabled);if(!b)return false;b.click();return true})()`);
const noSideScroll=async label=>{const w=await evaluate('({doc:document.documentElement.scrollWidth,vw:innerWidth})');assert(w.doc<=w.vw+1,label+': rolagem lateral '+JSON.stringify(w))};
const report=[];
const visibleOrders=()=>evaluate(`[...document.querySelectorAll('.pb-page .pb-card')].map(c=>({num:c.querySelector('.pb-num')?.textContent,name:c.querySelector('h3')?.textContent,pos:c.querySelector('.pb-pos')?.textContent.replace(/\\s+/g,' ').trim(),due:c.querySelector('.pb-due')?.textContent.replace(/\\s+/g,' ').trim(),missing:c.querySelector('.pb-missing b')?.textContent}))`);
const cardButton=(num,text)=>evaluate(`(()=>{const c=[...document.querySelectorAll('.pb-card')].find(c=>c.querySelector('.pb-num')?.textContent==='#${num}');if(!c)return false;const b=[...c.querySelectorAll('button,a')].find(b=>b.textContent.includes(${JSON.stringify(text)})&&!b.disabled);if(!b)return false;b.click();return true})()`);
try{
  let target;for(let n=0;n<100&&!target;n++){try{target=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page')?.webSocketDebuggerUrl}catch{}if(!target)await delay(150)}
  socket=new WebSocket(target);await new Promise(r=>socket.addEventListener('open',r,{once:true}));
  socket.addEventListener('message',event=>{const m=JSON.parse(event.data);
    if(m.id){const c=pending.get(m.id);pending.delete(m.id);m.error?c?.reject(Error(m.error.message)):c?.resolve(m.result);return}
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')consoleErrors.push(m.params.args.map(x=>x.value||x.description||'').join(' ').slice(0,300));
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0]||m.params.exceptionDetails?.text);
    if(m.method==='Fetch.requestPaused'){const {requestId,request}=m.params;
      if(/supabase-js/.test(request.url))send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'text/javascript'},{name:'Access-Control-Allow-Origin',value:'*'}],body:Buffer.from(fake).toString('base64')}).catch(()=>null);
      else if(/supabase\.co/.test(request.url))send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET,POST,PUT,PATCH,DELETE,HEAD,OPTIONS'}],body:Buffer.from('{"Key":"ok"}').toString('base64')}).catch(()=>null);
      else send('Fetch.continueRequest',{requestId}).catch(()=>null)}});
  await send('Page.enable');await send('Runtime.enable');await send('DOM.enable');await send('Fetch.enable',{patterns:[{urlPattern:'*supabase*'}]});
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});

  // 1) Página Pedidos a produzir: ordem da fila, prazo, o que falta, miniatura leve, barra de baixo.
  await send('Page.navigate',{url:origin+'/index.html#/producao'});
  await wait('document.querySelectorAll(".pb-page .pb-card").length>=5','cartões da página Pedidos a produzir',40000);
  let cards=await visibleOrders();report.push('ordem: '+cards.map(c=>c.pos+' '+c.num+' '+c.name).join(' | '));
  assert.deepEqual(cards.slice(0,4).map(c=>c.name),['Ana PDV','Bruno Site','Carla Site','Davi PDV'],'mesma ordem da fila do banco');
  assert.equal(cards.at(-1).name,'Eva Pronta','pronto no fim');assert.match(cards.at(-1).pos,/PRONTO/);
  assert.match(cards[0].due,/ATRASADO/);assert.match(cards[0].missing,/sem arte/);assert.match(cards[1].missing,/para imprimir/);assert.match(cards[3].missing,/prensar/);
  assert.match(cards.at(-1).missing,/aguardando o cliente retirar/);
  await delay(1500);report.push('thumbs: '+JSON.stringify(await evaluate(`[...document.querySelectorAll('.pb-thumb')].map(t=>t.outerHTML.slice(0,160))`)));
  await wait(`[...document.querySelectorAll('.pb-thumb img')].some(i=>/[?&]w=240/.test(i.src))`,'miniatura leve de 240 px',15000);
  await wait('document.querySelectorAll(".z19-prodbar-item").length>=6','barra fixa da produção',15000);
  const bar=await evaluate(`[...document.querySelectorAll('.z19-prodbar-item')].map(b=>b.textContent.replace(/\\s+/g,' ').trim())`);report.push('barra: '+bar.join(' | '));
  assert(bar.some(t=>/Atrasados\s*\d/.test(t))&&bar.some(t=>/Imprimir\s*1/.test(t))&&bar.some(t=>/Prontos · retirar\s*1/.test(t)),'números na barra');
  await noSideScroll('página PC');await shot('01-pedidos-pc');

  // 2) Filtros: Falta arte; busca.
  await evaluate(`document.querySelector('[data-pb-filter="art"]').click()`);await delay(150);
  cards=await visibleOrders();report.push('falta arte: '+cards.map(c=>c.name).join(', '));
  assert(cards.length>=2&&cards.every(c=>/sem arte/.test(c.missing)),'filtro Falta arte');
  assert.match(await evaluate('location.hash'),/f=art/,'filtro fica no link');await shot('02-filtro-falta-arte');
  await evaluate(`document.querySelector('[data-pb-filter="all"]').click()`);await delay(100);
  await evaluate(`(()=>{const i=document.querySelector('[data-pb-search]');i.value='bruno';i.dispatchEvent(new Event('input'))})()`);await delay(150);
  cards=await visibleOrders();assert.deepEqual(cards.map(c=>c.name),['Bruno Site'],'busca pelo nome');
  await evaluate(`(()=>{const i=document.querySelector('[data-pb-search]');i.value='50004';i.dispatchEvent(new Event('input'))})()`);await delay(150);
  cards=await visibleOrders();assert.deepEqual(cards.map(c=>c.name),['Davi PDV'],'busca pelo número');
  await evaluate(`(()=>{const i=document.querySelector('[data-pb-search]');i.value='';i.dispatchEvent(new Event('input'))})()`);await delay(150);

  // 3) Já impressa (arte sem arte no sistema, impressa por fora) e Desfazer.
  assert(await cardButton(50001,'Já impressa'),'botão Já impressa na Ana');
  await wait('window.qa.printedItems?.length===1','marcar impressa',10000);
  await wait(`[...document.querySelectorAll('.pb-card')].find(c=>c.querySelector('.pb-num')?.textContent==='#50001')?.querySelector('[data-pb-unprinted]')`,'Desfazer impressa aparece',10000);
  report.push('já impressa: '+JSON.stringify(await evaluate('window.qa.printedItems[0]')));
  assert(await cardButton(50001,'Desfazer impressa'),'Desfazer');await wait('window.qa.printedItems?.length===2&&window.qa.printedItems[1].p_undo===true','desfazer impressa',10000);

  // 4) Selecionar duas artes (Fabio, 4 aplicações sem arte) e marcar as escolhidas como impressas.
  await evaluate(`(()=>{const c=[...document.querySelectorAll('.pb-card')].find(c=>c.querySelector('.pb-num')?.textContent==='#50006');const boxes=[...c.querySelectorAll('[data-pb-pick]')];boxes[0].click();})()`);await delay(150);
  await evaluate(`(()=>{const c=[...document.querySelectorAll('.pb-card')].find(c=>c.querySelector('.pb-num')?.textContent==='#50006');const boxes=[...c.querySelectorAll('[data-pb-pick]')];boxes[1].click();})()`);await delay(150);
  assert(await cardButton(50006,'Marcar 2 como impressas'),'marcar as 2 escolhidas');
  await wait('window.qa.printedItems?.length===3&&window.qa.printedItems[2].p_work_item_ids.length===2','2 artes impressas',10000);
  await delay(400);cards=await visibleOrders();report.push('Fabio depois: '+cards.find(c=>c.name==='Fabio Duas Posicoes')?.missing);
  assert.match(cards.find(c=>c.name==='Fabio Duas Posicoes').missing,/2 sem arte.*2 impressas/,'fica pendente só o que não foi impresso');

  // 5) Pedido pronto SEM foto (Davi, impresso) e Entregue (Eva, pronta).
  assert(await cardButton(50004,'Pedido pronto'),'botão Pedido pronto');
  await wait('document.querySelector(".pb-modal [data-pb-confirm]")','janela Pedido pronto',8000);
  const readyText=await evaluate('document.querySelector(".pb-modal").textContent.replace(/\\s+/g," ")');report.push('janela pronto: '+readyText.slice(0,200));
  assert.match(readyText,/opcional/);assert.match(readyText,/NÃO pago/,'aviso de não pago');assert.match(readyText,/Marcar pronto sem foto/);
  await shot('03-pronto-foto-opcional');
  await evaluate('document.querySelector(".pb-modal [data-pb-confirm]").click()');
  await wait('window.qa.readyOrders?.length===1','marcar pronto sem foto',10000);
  await wait(`!document.querySelector('.pb-modal')`,'janela fecha',5000);
  assert(await cardButton(50005,'Entregue'),'botão Entregue na Eva');
  await wait('document.querySelector(".pb-modal [data-pb-confirm]")','janela Entregue',8000);await shot('04-entregue');
  assert(await evaluate('document.querySelector(".pb-modal [data-pb-notify]").checked'),'avisar já vem marcado');
  await evaluate('document.querySelector(".pb-modal [data-pb-notify]").click()');
  await evaluate('document.querySelector(".pb-modal [data-pb-confirm]").click()');
  await wait('window.qa.deliveredOrders?.length===1','entregue',10000);
  assert.deepEqual(await evaluate('window.qa.notify'),[true,false],'pronto avisa; entregue desmarcado não avisa');
  await delay(500);cards=await visibleOrders();assert(!cards.some(c=>c.name==='Eva Pronta'),'entregue sai da lista');

  // 6) Celular: sem rolagem lateral, barra acima da barra de navegação.
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await delay(600);
  await noSideScroll('página celular');
  const barPos=await evaluate(`(()=>{const b=document.querySelector('.z19-prodbar').getBoundingClientRect(),n=document.querySelector('.mobile-bottom-nav')?.getBoundingClientRect();return {barBottom:b.bottom,navTop:n?.top||null,vh:innerHeight}})()`);
  report.push('celular barra: '+JSON.stringify(barPos));assert(barPos.navTop===null||barPos.barBottom<=barPos.navTop+1,'barra não cobre a navegação do celular');
  await shot('05-pedidos-celular');
  await evaluate(`[...document.querySelectorAll('.pb-card')][0].scrollIntoView({block:'start'})`);await delay(200);await shot('06-pedidos-celular-cartao');
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});await delay(300);

  // 7) Montar filme: botão Pedidos a produzir abre o painel; Mandar para o filme adiciona sozinho (mesmo caminho do Aguardando produção).
  await send('Page.navigate',{url:origin+'/index.html#/filme'});
  await wait('document.querySelector("#openBoardPanel")','botão Pedidos a produzir no filme',40000);
  assert(await evaluate(`!!document.querySelector('.ft-group #addOfficialPending')`),'janela antiga em Ferramentas');
  const scroll=await evaluate(`(()=>{const p=getComputedStyle(document.querySelector('.film-items-panel')),l=getComputedStyle(document.querySelector('#filmItems'));return {panel:p.overflowY,list:l.overflowY}})()`);
  report.push('rolagem: '+JSON.stringify(scroll));assert(scroll.panel!=='auto'&&scroll.panel!=='scroll'&&scroll.list==='auto','uma rolagem só em Artes adicionadas');
  await evaluate('document.querySelector("#openBoardPanel").click()');
  await wait('document.querySelectorAll(".pb-panel .pb-card").length>=3','painel com os pedidos',20000);await shot('07-filme-painel');
  await evaluate(`(()=>{const c=[...document.querySelectorAll('.pb-panel .pb-card')].find(c=>c.querySelector('.pb-num')?.textContent==='#50002');c.querySelector('[data-pb-film-order]').click()})()`);
  await wait(`[...document.querySelectorAll('#filmItems article')].some(a=>/Bruno Site/.test(a.textContent))`,'arte do Bruno no filme pelo painel',40000);
  assert(!(await evaluate('!!document.querySelector(".film-pending-modal")')),'janela do Aguardando fechou sozinha');
  report.push('painel → filme: ok');await shot('08-filme-com-arte');

  // 7b) Exportar: curvas em cartões, salvar uma curva com nome (vai para o banco).
  await evaluate('document.querySelector(".pb-panel [data-pb-close]")?.click()');
  await evaluate('document.querySelector("#calculateFilm").click()');
  await wait('!document.querySelector("#exportFilm").disabled','filme calculado',40000);
  await evaluate('document.querySelector("#exportFilm").click()');
  await wait('document.querySelectorAll(".curve-launcher .curve-card").length>=1','cartões das curvas na janela de exportar',20000);
  await wait('window.qa.rpc.includes("z19p_curves_get")','curvas lidas do banco',10000);
  const cardsText=await evaluate(`[...document.querySelectorAll('.curve-launcher .curve-card')].map(c=>c.textContent.replace(/\\s+/g,' ').trim())`);report.push('curvas: '+cardsText.join(' | '));
  assert(/Padrão ZERO19/.test(cardsText[0]),'curva padrão em cartão');
  await shot('07b-exportar-curvas');
  await evaluate('document.querySelector("[data-open-curve]").click()');await delay(200);
  await evaluate(`(()=>{const i=document.querySelector('[data-curve-input]');i.value='60';i.dispatchEvent(new Event('input'));const o=document.querySelector('[data-curve-output]');o.value='42';o.dispatchEvent(new Event('input'));const n=document.querySelector('[data-curve-name]');n.value='Camisa preta forte';})()`);
  await delay(150);await shot('07c-curva-editor');
  await evaluate('document.querySelector("[data-save-curve]").click()');
  await wait('window.qa.curveSaves>=1&&window.qa.curves.profiles.some(p=>p.name==="Camisa preta forte"&&p.inputPercent===60&&p.outputPercent===42)','curva salva no banco',10000);
  assert(await evaluate(`[...document.querySelectorAll('.curve-panel .curve-card')].some(c=>/Camisa preta forte/.test(c.textContent)&&c.classList.contains('is-on'))`),'curva salva aparece escolhida em cartão');
  report.push('curva salva: '+JSON.stringify(await evaluate('window.qa.curves')));
  await evaluate('document.querySelector("[data-close-curve]").click()');await delay(150);
  // Nome do arquivo novo: Filme LxCcm - N artes - dd-mm HHhMM (o TIFF ganha também a curva).
  assert(await evaluate(`(()=>{const b=[...document.querySelectorAll('.modal-backdrop button')].find(b=>/Preparar PNG/.test(b.textContent)&&!b.disabled);if(!b)return false;b.click();return true})()`),'Preparar PNG');
  await wait(`[...document.querySelectorAll('a[download]')].some(a=>/\\.png$/.test(a.getAttribute('download')||''))`,'PNG pronto com nome',60000);
  const pngName=await evaluate(`[...document.querySelectorAll('a[download]')].map(a=>a.getAttribute('download')).find(n=>/\\.png$/.test(n))`);report.push('nome do PNG: '+pngName);
  assert.match(pngName,/^Filme 58x[\d,]+cm - \d+ artes? - \d\d-\d\d \d\dh\d\d\.png$/,'nome curto com medida e artes');
  await evaluate(`document.querySelectorAll('.modal-backdrop').forEach(m=>m.querySelector('.close,[aria-label=Fechar]')?.click())`);await delay(300);
  await evaluate(`document.querySelectorAll('.modal-backdrop').forEach(m=>m.remove())`);

  // 8) Modo foco: liga (vale para todos), menu só com o escolhido, filme só com os botões do foco, sem custo.
  await evaluate('document.querySelector(".topbar [data-focus-toggle]").click()');
  await wait('document.body.classList.contains("z19-focus")&&window.qa.focus.enabled===true','modo foco ligado',10000);
  await wait('document.querySelector(".film-page #openVectorizer")?.hasAttribute("data-focus-hidden")','botões fora do foco escondidos',10000);
  const filmFocus=await evaluate(`[...document.querySelectorAll('.film-page .ft-bar button[id]')].filter(b=>b.offsetParent).map(b=>b.id)`);report.push('filme no foco: '+filmFocus.join(', '));
  for(const id of ['calculateFilm','openBoardPanel','quickUploadFilmAsset','addFilmAsset','addFilmTeam'])assert(filmFocus.includes(id),'no foco: '+id);
  report.push('kits: '+JSON.stringify(await evaluate(`[...document.querySelectorAll('#openFilmKits')].map(b=>({html:b.outerHTML.slice(0,200),display:getComputedStyle(b).display,parent:b.parentElement?.className}))`)));
  for(const id of ['openVectorizer','openSitePrints','openFilmKits','viewNextOrders'])assert(!filmFocus.includes(id),'fora do foco: '+id);
  assert(await evaluate(`!document.querySelector('.film-hero')?.offsetParent`),'título grande escondido no foco');
  await noSideScroll('filme foco PC');await shot('09-filme-foco-pc');
  const menu=await evaluate(`[...document.querySelectorAll('.z19-focus-section [data-focus-menu]')].map(b=>b.textContent.trim())`);report.push('menu foco: '+menu.join(' | '));
  assert(menu.length>=3&&/Pedidos a produzir/.test(menu[0])&&/filme/i.test(menu[1])&&/Subir arte/.test(menu[2]),'menu do modo foco');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});await delay(700);
  await noSideScroll('filme foco celular');
  assert(await evaluate(`(()=>{const f=document.querySelector('.z19-focus-bottom-nav'),m=document.querySelector('.mobile-bottom-nav');return !!f&&getComputedStyle(f).display!=='none'&&(!m||getComputedStyle(m).display==='none')})()`),'barra do celular do modo foco');
  await shot('10-filme-foco-celular');
  await evaluate('document.querySelector(".z19-focus-bottom-nav button").click()');await delay(400);await shot('11-menu-foco-celular');
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});await evaluate(`document.body.classList.remove('drawer-open')`);await delay(300);

  // 9) Configurar o modo foco: liga o Vetorizar no filme e salva (o filme se ajusta na hora).
  await evaluate('document.querySelector(".ft-focus-row [data-focus-config-open]").click()');
  await wait('document.querySelector(".zf-modal")','configuração do modo foco',8000);
  await evaluate(`document.querySelector('[data-zf-tab="film"]').click()`);await delay(150);await shot('12-config-foco');
  await evaluate(`(()=>{const row=[...document.querySelectorAll('.zf-row')].find(r=>/Vetorizar/.test(r.textContent));row.querySelector('[data-zf-on]').click()})()`);await delay(150);
  await evaluate(`document.querySelector('[data-zf-save]').click()`);await wait('window.qa.focusSaved===1','salvar configuração',8000);
  await evaluate(`document.querySelector('[data-zf-close]').click()`);
  await wait('document.querySelector(".film-page #openVectorizer")&&!document.querySelector(".film-page #openVectorizer").hasAttribute("data-focus-hidden")','Vetorizar volta ao filme no foco',15000);
  const saved=await evaluate('window.qa.focus.config.film.buttons.find(b=>b.id==="openVectorizer")');assert.equal(saved.on,true,'configuração salva no banco');

  // 10) Desliga o foco: tudo volta.
  await evaluate('document.querySelector(".topbar [data-focus-toggle]").click()');
  await wait('!document.body.classList.contains("z19-focus")&&window.qa.focus.enabled===false','modo foco desligado',10000);
  await wait('document.querySelector(".film-page #openFilmKits")?.offsetParent','botões voltam',10000);

  // 11) Tela inicial no modo foco vai para Pedidos a produzir.
  await evaluate('document.querySelector(".topbar [data-focus-toggle]").click()');await wait('window.qa.focus.enabled===true','foco de novo',8000);
  await send('Page.navigate',{url:origin+'/index.html#/'});await wait('location.hash.startsWith("#/producao")&&document.querySelector(".pb-page")','início do foco = Pedidos a produzir',30000);
  await shot('13-inicio-foco');
  report.push('erros: '+JSON.stringify([...new Set(errors)].slice(0,5)));
  assert(!errors.length,'erros de JavaScript: '+errors.slice(0,3).join(' | '));
  console.log(report.join('\n'));console.log('OK · fotos em '+out);
}catch(error){console.log(report.join('\n'));console.log('ERROS JS:',errors.slice(0,5));console.log('console:',consoleErrors.slice(-5));console.log('rpc:',await evaluate('window.qa?.rpc?.slice(-15)').catch(()=>''));await shot('zz-erro').catch(()=>{});throw error;}
finally{socket?.close();child.kill();server.close();}
