// Estampas da loja · Monte sua peça (2.17.106): a tela no Chrome de verdade com banco e Storage SIMULADOS (nada real é lido ou
// gravado). Aba Peças e posições: arrastar, ajustar 0,5 cm, nova posição, renomear e salvar. Estampa: arte com sobra transparente
// (corte), medida largura → altura, preço, várias posições por peça (botões e tocando nos quadros da foto), peça sem mockup avisa;
// salvar: o arquivo de impressão tem os pixels EXATOS do original recortado e o DPI gravado; arte pequena é ampliada para 300 DPI;
// medida acima do limite bloqueada; excluir com confirmação; PC e celular.
// Uso: node scripts/zero19-store-prints-browser-qa.mjs [pasta das fotos]   (antes: npm run build, para existir o dist/)
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dist = path.join(root, 'dist');
const output = path.resolve(process.argv[2] || await fs.mkdtemp(path.join(os.tmpdir(), 'store-prints-qa-')));
await fs.mkdir(output, { recursive: true });
const version = (await fs.readFile(path.join(dist, 'index.html'), 'utf8')).match(/content="(2\.17\.\d+)"/)[1];
const venduss = path.resolve(root, '..', 'novo venduss');
const pairs = { white: await fs.readFile(path.join(venduss, 'public/political/mockups/cotton-white-pair-v1.png')), red: await fs.readFile(path.join(venduss, 'public/political/mockups/cotton-red-pair-v1.png')) };
const appSource = await fs.readFile(path.join(dist, 'app.js'), 'utf8');
assert(appSource.includes("current.split('?')[0]==='/estampas-loja')return storePrintsPage.render()"), 'rota /estampas-loja');
assert(appSource.includes('data-nav="/estampas-loja">🛍 Estampas da loja</button>'), 'botão no menu');

const harness = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css?v=${version}"><link rel="stylesheet" href="/qr-theme.css?v=${version}"><link rel="stylesheet" href="/qr-screens.css?v=${version}"></head>
<body><div id="app"></div><div id="toasts"></div><script type="module">
const qa = window.qa = { uploads: {}, rpcs: [], prints: [], fail: null };
const photo = (id, view, color, url) => ({ id, view_code: view, color_id: color, url, path: 'x', width: 793, height: 992, px_per_cm: 8.115, ref_x: 398, ref_y: 166, calib: null });
const models = window.qaModels = [
  { id: 'm1', name: 'Camiseta Algodão Vermelha', kind: 'CAMISETA', active: true, views: [{ code: 'FRONT', label: 'Frente', ref_label: 'Meio da gola' }, { code: 'BACK', label: 'Costas', ref_label: 'Meio da gola' }],
    colors: [{ id: 'red', product_id: 1, name: 'Vermelha', hex: '#C62828', active: true }],
    photos: [photo('f1', 'FRONT', 'red', '/foto/red-front.png'), photo('f2', 'BACK', 'red', '/foto/red-back.png')],
    positions: [{ id: 'p1', view_code: 'FRONT', name: 'Peito esquerdo', x_cm: 9.5, y_cm: 7, sample_width_cm: 9, in_use: 0 }, { id: 'p2', view_code: 'FRONT', name: 'Peito direito', x_cm: -9.5, y_cm: 7, sample_width_cm: 9, in_use: 0 },
      { id: 'p3', view_code: 'BACK', name: 'Nuca', x_cm: 0, y_cm: 4.5, sample_width_cm: 7, vertical_anchor: 'top', in_use: 2 }] },
  { id: 'm2', name: 'Bermuda Preta', kind: 'BERMUDA', active: false, views: [{ code: 'FRONT', label: 'Frente', ref_label: 'Meio do cós' }], colors: [{ id: 'b1', product_id: 3, name: 'Preta', hex: '#111111', active: true }], photos: [],
    positions: [{ id: 'p9', view_code: 'FRONT', name: 'Perna esquerda', x_cm: 13, y_cm: 28, sample_width_cm: 8, in_use: 0 }] },
  { id: 'm3', name: 'Camiseta Preta PV', kind: 'CAMISETA', active: true, views: [{ code: 'FRONT', label: 'Frente', ref_label: 'Meio da gola' }, { code: 'BACK', label: 'Costas', ref_label: 'Meio da gola' }],
    colors: [{ id: 'blk', product_id: 4, name: 'Preta', hex: '#111111', active: true }],
    photos: [photo('f3', 'FRONT', 'blk', '/foto/red-front.png'), photo('f4', 'BACK', 'blk', '/foto/red-back.png')], positions: [] },
];
const payload = () => ({ tenant_id: 'T', owner_id: 'O', models, prints: JSON.parse(JSON.stringify(qa.prints)) });
const supabase = {
  rpc: async (name, args) => {
    qa.rpcs.push({ name, args: JSON.parse(JSON.stringify(args)) });
    await new Promise(r => setTimeout(r, 40));
    if (qa.fail === name) return { data: null, error: { message: 'Falha simulada' } };
    if (name === 'zero19_studio_prints_admin') return { data: payload(), error: null };
    if (name === 'zero19_studio_create_asset') { qa.asset = args; return { data: 'asset-' + qa.rpcs.length, error: null }; }
    if (name === 'zero19_studio_save_print') {
      const p = args.p_print, asset = qa.asset && p.asset_id.startsWith('asset-') ? qa.asset : null;
      const old = qa.prints.find(x => x.id === p.id);
      const full = { ...p, updated_at: new Date().toISOString(), asset: asset ? { width: asset.p_width_px, height: asset.p_height_px } : old.asset };
      qa.prints = [...qa.prints.filter(x => x.id !== p.id), full]; qa.saved = p;
      return { data: { id: p.id, ...payload() }, error: null };
    }
    if (name === 'zero19_studio_save_positions') { const m = models.find(x => x.id === args.p_model_id); qa.positions = args.p_positions; m.positions = args.p_positions.map(p => ({ ...m.positions.find(o => o.id === p.id), ...p, in_use: (m.positions.find(o => o.id === p.id) || {}).in_use || 0 })); return { data: payload(), error: null }; }
    if (name === 'zero19_studio_delete_print') { qa.prints = qa.prints.filter(x => x.id !== args.p_print_id); return { data: payload(), error: null }; }
    return { data: null, error: { message: 'rpc ' + name } };
  },
  storage: { from: bucket => ({
    upload: async (p, blob) => { qa.uploads[bucket + ':' + p] = blob; return { data: { path: p }, error: null }; },
    getPublicUrl: p => ({ data: { publicUrl: URL.createObjectURL(qa.uploads['product_images:' + p]) } }),
  }) },
};
const { createStorePrintsPage } = await import('/loja-estampas/page.js?v=${version}');
window.toasts = [];
const page = createStorePrintsPage({ app: document.getElementById('app'), supabase, shell: content => '<div class="app-shell">' + content + '</div>', bindCommon: () => {},
  toast: (message, kind) => { window.toasts.push(kind + ': ' + message); const t = document.getElementById('toasts'); t.textContent = message; } });
page.render();
window.qaReady = true;
</script></body></html>`;

const crops = {};
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/qa.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(harness); return; }
  if (url.pathname.startsWith('/pair-')) { res.writeHead(200, { 'content-type': 'image/png' }); res.end(pairs[url.pathname.slice(6, -4)]); return; }
  if (url.pathname.startsWith('/foto/')) { const name = url.pathname.slice(6, -4); if (!crops[name]) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'content-type': 'image/png' }); res.end(crops[name]); return; }
  if (url.pathname === '/blank') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body></body>'); return; }
  try {
    const file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist)) throw new Error('fora');
    const body = await fs.readFile(file), type = file.endsWith('.js') ? 'text/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type }); res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const browserPath = process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'store-prints-chrome-')), port = 19500 + Math.floor(Math.random() * 300);
const child = spawn(browserPath, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-allow-origins=*', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket, id = 0; const pending = new Map(), errors = [];
const send = (method, params = {}) => new Promise((resolve, reject) => { const key = ++id; const timer = setTimeout(() => reject(Error('CDP timeout ' + method)), 60000); pending.set(key, { resolve: v => { clearTimeout(timer); resolve(v); }, reject }); socket.send(JSON.stringify({ id: key, method, params })); });
const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const until = async (expression, label, tries = 250) => { for (let n = 0; n < tries; n++) { if (await evaluate('!!(' + expression + ')').catch(() => false)) return; await delay(60); } throw Error('Tempo esgotado: ' + label + '\n' + (await evaluate('document.body.innerText.slice(0,2500)'))); };
const shot = async name => { await delay(400); const image = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); await fs.writeFile(path.join(output, name + '.png'), Buffer.from(image.data, 'base64')); };
const view = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
const text = () => evaluate('document.body.innerText');
const click = async selector => assert(await evaluate(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return false;b.scrollIntoView({block:'center'});b.click();return true})()`), 'clicar ' + selector);
const clickText = async (label, selector = 'button') => assert(await evaluate(`(()=>{const b=[...document.querySelectorAll(${JSON.stringify(selector)})].find(b=>b.textContent.replace(/\\s+/g,' ').trim().includes(${JSON.stringify(label)})&&!b.disabled);if(!b)return false;b.scrollIntoView({block:'center'});b.click();return true})()`), 'botão ' + label);
const type = (selector, value) => evaluate(`(()=>{const i=document.querySelector(${JSON.stringify(selector)});i.focus();i.value=${JSON.stringify(value)};i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));return true})()`);
const setFile = async (selector, file) => { const { root: doc } = await send('DOM.getDocument', { depth: -1 }); const { nodeId } = await send('DOM.querySelector', { nodeId: doc.nodeId, selector }); await send('DOM.setFileInputFiles', { nodeId, files: [file] }); };
const dragBy = async (selector, dx, dy) => {
  const box = await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 });
  await delay(250);
  for (let i = 1; i <= 8; i++) { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + dx * i / 8, y: box.y + dy * i / 8, button: 'left', buttons: 1 }); await delay(20); }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x + dx, y: box.y + dy, button: 'left', clickCount: 1 });
  await delay(200);
};

try {
  let target; for (let n = 0; n < 100 && !target; n++) { try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page')?.webSocketDebuggerUrl; } catch { /* start */ } if (!target) await delay(150); }
  socket = new WebSocket(target); await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
  socket.addEventListener('message', event => { const m = JSON.parse(event.data); if (m.id) { const c = pending.get(m.id); pending.delete(m.id); m.error ? c?.reject(Error(m.error.message)) : c?.resolve(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' ')); });
  await send('Page.enable'); await send('Runtime.enable'); await send('DOM.enable');

  // Fotos das peças (recortadas das lisas sem fundo) e duas artes de teste: uma grande (vai com os pixels exatos) e uma pequena.
  await view(1280, 900); await send('Page.navigate', { url: base + '/blank' }); await delay(300);
  const made = await evaluate(`(async()=>{const out={};for(const c of ['white','red']){const img=new Image();img.src='/pair-'+c+'.png';await img.decode();for(const [side,x] of [['front',0],['back',793]]){const cv=document.createElement('canvas');cv.width=793;cv.height=992;cv.getContext('2d').drawImage(img,x,0,793,992,0,0,793,992);out[c+'-'+side]=cv.toDataURL('image/png');}}
    const art=(w,h,pad)=>{const cv=document.createElement('canvas');cv.width=w+pad*2;cv.height=h+pad*2;const g=cv.getContext('2d');g.fillStyle='#1d4ed8';g.beginPath();g.moveTo(pad,pad+h*0.7);g.quadraticCurveTo(pad+w*0.35,pad+h*1.05,pad+w,pad);g.quadraticCurveTo(pad+w*0.45,pad+h*0.75,pad+w*0.08,pad+h*0.45);g.closePath();g.fill();g.fillStyle='rgba(250,204,21,0.5)';g.fillRect(pad+w*0.1,pad+h*0.1,w*0.2,h*0.2);return cv.toDataURL('image/png');};
    out['arte-grande']=art(1800,900,140);out['arte-pequena']=art(300,150,30);return out})()`);
  const files = {};
  for (const [name, url] of Object.entries(made)) { const bytes = Buffer.from(url.split(',')[1], 'base64'); files[name] = path.join(output, name + '.png'); await fs.writeFile(files[name], bytes); crops[name] = bytes; }

  for (const [name, width, height] of [['pc', 1280, 900], ['celular', 390, 844]]) {
    await view(width, height);
    await send('Page.navigate', { url: base + '/qa.html' });
    await until('window.qaReady && /Nenhuma estampa ainda/.test(document.body.innerText)', 'lista vazia');
    await shot(`${name}-1-lista`);
    // Peças e posições: arrastar, 0,5 cm, nova posição, renomear, salvar.
    await click('[data-ls-tab="positions"]');
    await until('document.querySelector("#lsPosCanvas") && document.querySelector("#lsPosCanvas").width>100', 'mockup das posições');
    assert(/Peito esquerdo/.test(await evaluate('document.querySelector(".ls-pos-edit input").value')), 'primeira posição escolhida');
    await until('document.querySelector("#lsPosSvg g:last-of-type rect")', 'quadros das posições');
    await dragBy('#lsPosSvg g:last-of-type rect', 20, 0);
    await click('[data-ls-pnudge="0|0.5"]');
    await click('[data-ls-padd]');
    await type('[data-ls-pfield="name"]', 'Centro do peito');
    await until('/Alterações não salvas nas posições/.test(document.body.innerText)', 'aviso de não salvo');
    await shot(`${name}-2-posicoes`);
    await click('[data-ls="savepos"]');
    await until('window.qa.positions && /Posições salvas\\./.test(document.body.innerText)', 'posições salvas');
    const saved = await evaluate('window.qa.positions');
    assert.equal(saved.length, 4, 'nova posição gravada');
    const chest = saved.find(p => p.id === 'p1');
    assert(chest.x_cm > 9.5 && chest.y_cm === 7.5, `peito esquerdo arrastado e descido: ${chest.x_cm} × ${chest.y_cm}`);
    assert(saved.some(p => p.name === 'Centro do peito' && p.view_code === 'FRONT'), 'nome da nova posição');
    await click('[data-ls-posview="BACK"]');
    await until('/Em uso por 2 estampa/.test(document.body.innerText) && !document.querySelector("[data-ls-pdel]")', 'posição em uso não apaga');
    // Peça nova sem posições: posições padrão (peito na reta da quina da gola) e copiar de outra peça.
    await click('[data-ls-posmodel="m3"]');
    await until('document.querySelector("[data-ls-pseed]") && document.querySelector("[data-ls-pcopy=m1]")', 'começar pelas posições padrão ou copiar');
    assert(/Posições padrão da frente \(Peito esquerdo, Peito direito, Centro do peito, Frente grande\)/.test(await text()), 'posições padrão da camiseta');
    await click('[data-ls-pseed]');
    await until('/Alterações não salvas nas posições/.test(document.body.innerText) && document.querySelectorAll("#lsPosSvg g rect").length===4', 'padrão criado');
    assert(/14,2 cm para a direita na foto \(lado esquerdo de quem veste\)/.test(await text()), 'peito esquerdo na reta da quina da gola');
    await shot(`${name}-2b-padrao`);
    await click('[data-ls-posview="BACK"]');
    await until('document.querySelector("[data-ls-pcopy=m1]")', 'copiar costas');
    await click('[data-ls-pcopy="m1"]');
    await until('/Nuca/.test(document.querySelector(".ls-pos-edit input")?.value || "")', 'nuca copiada');
    await click('[data-ls="savepos"]');
    await until('window.qa.positions.length===5 && /Posições salvas\./.test(document.body.innerText)', 'posições da peça nova salvas');
    const m3 = await evaluate('window.qa.positions');
    assert(m3.find(p => p.name === 'Peito esquerdo').x_cm === 14.2 && m3.find(p => p.name === 'Nuca').y_cm === 4.5, 'padrão e cópia gravados');
    await click('[data-ls-tab="prints"]');
    // Nova estampa
    await click('[data-ls="new"]');
    await until('/Escolher a arte/.test(document.body.innerText)', 'nova estampa');
    // Arte grande com sobra transparente: corta a sobra, nome pelo arquivo.
    await setFile('[data-ls-file]', files['arte-grande']);
    await until('/sobra vazia cortada/.test(document.body.innerText)', 'arte aberta e cortada');
    const px = (await text()).match(/(\d+) × (\d+) px/);
    assert(Number(px[1]) <= 1800 + 4 && Number(px[1]) >= 1780 && Number(px[2]) <= 904, 'recorte até a arte (+2 px): ' + px[0]);
    assert.equal(await evaluate('document.querySelector("[data-ls-field=name]").value'), 'arte grande', 'nome pelo arquivo');
    await type('[data-ls-field=name]', 'Logo teste');
    await type('[data-ls-field=width]', '9');
    const h = await evaluate('document.querySelector("[data-ls-field=height]").value');
    assert(Math.abs(Number(h.replace(',', '.')) - 9 * Number(px[2]) / Number(px[1])) < 0.11, 'altura acompanha: ' + h);
    assert(/vai com os pixels do arquivo/.test(await text()), 'qualidade ótima');
    await type('[data-ls-field=price]', '15,00');
    // Categoria: obrigatória; Marca pede qual marca.
    await until('/Escolha a categoria da estampa/.test(document.querySelector(".ls-bar").innerText)', 'pede categoria');
    await click('[data-ls-catpick="Marca"]');
    await until('/Qual marca\?/.test(document.body.innerText) && /Diga qual é a marca/.test(document.querySelector(".ls-bar").innerText)', 'pede a marca');
    await type('[data-ls-field=subcategory]', 'Nike');
    // Camiseta: posições por botão e tocando no quadro da foto.
    await click('[data-ls-toggle="m1"]');
    await until('document.querySelector("#lsCanvas-m1") && document.querySelector("#lsCanvas-m1").width>100', 'peça desenhada');
    await click('[data-ls-ppick="m1|p1"]');
    await click('[data-ls-ppick="m1|p3"]');
    await until('document.querySelector("#lsCanvas-m1").width>100 && document.querySelectorAll("#lsSvg-m1 [data-ls-ptoggle]").length===1', 'mostra as costas (nuca)');
    const backTop = await evaluate("Number(document.querySelector('#lsSvg-m1 rect').getAttribute('y'))");
    assert(Math.abs(backTop - (166 + (4.5 - 7 * 0.75 / 2) * 8.115)) < 0.01, 'a borda de cima da arte acompanha o quadro da nuca');
    await click('[data-ls-pview="m1|FRONT"]');
    await until('document.querySelectorAll("#lsSvg-m1 [data-ls-ptoggle]").length===3', 'frente com 3 posições');
    await evaluate('document.querySelector("#lsSvg-m1 [data-ls-ptoggle=\\"m1|p2\\"]").dispatchEvent(new MouseEvent("click",{bubbles:true}))');
    await until('document.querySelectorAll(".ls-pos.on[data-ls-ppick]").length===3', 'peito direito pelo quadro');
    await click('[data-ls-ppick="m1|p2"]');
    await until('document.querySelectorAll(".ls-pos.on[data-ls-ppick]").length===2', 'tirou o peito direito');
    await shot(`${name}-3-posicoes-da-estampa`);
    // Bermuda sem mockup: avisa.
    await click('[data-ls-toggle="m2"]');
    await until('/não tem mockup com a medida marcada/.test(document.body.innerText)', 'bermuda sem mockup avisa');
    await click('[data-ls-toggle="m2"]');
    let overflow = await evaluate('document.documentElement.scrollWidth-innerWidth'); assert(overflow <= 1, 'rolagem lateral ' + overflow);
    // Salvar: arte (original + impressão), prévia e estampa.
    await until('/Tudo certo para salvar/.test(document.body.innerText)', 'pronto para salvar');
    await click('[data-ls="save"]');
    await until('window.qa.saved && /Estampa salva/.test(window.toasts.join("|"))', 'salvou');
    const savedPrint = await evaluate('window.qa.saved'), asset = await evaluate('window.qa.asset');
    assert.equal(savedPrint.category, 'Marca'); assert.equal(savedPrint.subcategory, 'Nike');
    assert.equal(savedPrint.name, 'Logo teste'); assert.equal(savedPrint.price, 15); assert.equal(savedPrint.width_cm, 9); assert.equal(savedPrint.active, true);
    assert.deepEqual(savedPrint.placements.map(p => p.position_id).sort(), ['p1', 'p3'], 'duas posições liberadas');
    assert(savedPrint.placements.every(p => p.model_id === 'm1' && p.width_cm === null), 'peça e largura padrão');
    assert(/^O\/loja-estampas\/[0-9a-f-]{36}\/original\.png$/.test(asset.p_original_path) && /print-[0-9a-f]{8}\.png$/.test(asset.p_processed_path), 'caminhos');
    assert(asset.p_source_dpi >= 300, 'DPI de origem ' + asset.p_source_dpi);
    assert.equal(asset.p_width_px, Number(px[1])); assert.equal(asset.p_height_px, Number(px[2]));
    // O arquivo de impressão tem exatamente os pixels do original recortado e o DPI gravado.
    const check = await evaluate(`(async()=>{const key=Object.keys(qa.uploads).find(k=>/print-/.test(k));const blob=qa.uploads[key];const bytes=new Uint8Array(await blob.arrayBuffer());
      const dv=new DataView(bytes.buffer);let at=8,dpi=null;while(at<bytes.length){const len=dv.getUint32(at),t=String.fromCharCode(...bytes.subarray(at+4,at+8));if(t==='pHYs')dpi=Math.round(dv.getUint32(at+8)*0.0254);at+=12+len;}
      const a=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'});const ca=new OffscreenCanvas(a.width,a.height).getContext('2d');ca.drawImage(a,0,0);const pa=ca.getImageData(0,0,a.width,a.height).data;
      const src=await createImageBitmap(await (await fetch('/foto/arte-grande.png')).blob(),{premultiplyAlpha:'none',colorSpaceConversion:'none'});const cs=new OffscreenCanvas(src.width,src.height).getContext('2d');cs.drawImage(src,0,0);
      const all=cs.getImageData(0,0,src.width,src.height).data;let x0=src.width,y0=src.height;for(let y=0;y<src.height;y++)for(let x=0;x<src.width;x++)if(all[(y*src.width+x)*4+3]>=8){if(x<x0)x0=x;if(y<y0)y0=y;}const ps=cs.getImageData(Math.max(0,x0-2),Math.max(0,y0-2),a.width,a.height).data;let diff=0;for(let i=0;i<pa.length;i++)if(Math.abs(pa[i]-ps[i])>1)diff++;
      return {w:a.width,h:a.height,dpi,diff,preview:Object.keys(qa.uploads).some(k=>/^product_images:T\\/studio\\/prints\\/[0-9a-f-]{36}-[0-9a-f]{8}\\.png$/.test(k))}})()`);
    assert.equal(check.dpi, Math.round(Number(px[1]) / (9 / 2.54)), 'DPI exato gravado');
    assert.equal(check.diff, 0, 'pixels exatos do original (recorte começa 2 px antes da arte)');
    assert(check.preview, 'prévia pública enviada');
    await until('/2 posição/.test(document.body.innerText)', 'volta à edição salva');
    await clickText('← Estampas');
    await until('document.querySelector("[data-ls-open]") && /No site e no PDV/.test(document.body.innerText)', 'cartão na lista');
    await shot(`${name}-4-lista`);
    // Arte pequena: ampliada para 300 DPI com aviso.
    await click('[data-ls="new"]');
    await setFile('[data-ls-file]', files['arte-pequena']);
    await until('/sobra vazia cortada/.test(document.body.innerText)', 'arte pequena aberta');
    await type('[data-ls-field=width]', '9');
    await until('/será ampliado para 300 DPI/.test(document.body.innerText)', 'avisa ampliação');
    await type('[data-ls-field=price]', '10');
    await click('[data-ls-catpick="Frases"]');
    await evaluate('document.querySelector("[data-ls-field=active]").click()');
    await until('/Desligada \\(não aparece\\)/.test(document.body.innerText)', 'desligada');
    await click('[data-ls="save"]');
    await until('window.qa.prints.length===2', 'salvou a pequena');
    const small = await evaluate('window.qa.asset');
    assert.equal(small.p_width_px, Math.round(9 / 2.54 * 300), 'ampliada para 300 DPI na medida');
    // Lista com filtro por categoria.
    await clickText('← Estampas');
    await until('document.querySelectorAll("[data-ls-cat]").length===3', 'filtro por categoria (Todas, Frases, Marca · Nike)');
    assert(/Marca · Nike · 1/.test(await text()) && /Frases · 1/.test(await text()), 'categorias com a contagem');
    await click('[data-ls-cat="Frases"]');
    await until('document.querySelectorAll("[data-ls-open]").length===1 && /Frases/.test(document.querySelector("[data-ls-open]").innerText)', 'só a categoria escolhida');
    await shot(`${name}-4b-categorias`);
    await click('[data-ls-open]');
    await until('document.querySelector("[data-ls=delete]")', 'abriu a pequena');
    // Medida maior que a arte aguenta: bloqueia com o motivo.
    await type('[data-ls-field=width]', '20');
    await until('/Grande demais para esta arte/.test(document.body.innerText) && document.querySelector("[data-ls=save]").disabled', 'bloqueia medida acima de 300 DPI');
    await type('[data-ls-field=width]', '9');
    // Excluir com confirmação.
    await click('[data-ls="delete"]');
    await until('document.querySelector("#lsConfirm")', 'confirmação');
    await clickText('Excluir', '#lsConfirm button');
    await until('window.qa.prints.length===1 && /Estampa excluída/.test(window.toasts.join("|"))', 'excluiu');
    overflow = await evaluate('document.documentElement.scrollWidth-innerWidth'); assert(overflow <= 1, 'rolagem lateral ' + overflow);
    await shot(`${name}-5-final`);
    console.log(name, 'ok');
  }
  assert.deepEqual(errors, [], 'erros de tela: ' + errors.join(' | '));
  console.log('PASS Estampas da loja: posições (arrastar, 0,5 cm, nova, renomear, salvar, em uso não apaga), corte da sobra, medida proporcional, preço, várias posições por peça (botões e quadros da foto), peça sem mockup avisa, arquivo com pixels exatos e DPI, arte pequena ampliada para 300 DPI, medida acima do limite bloqueada, excluir. Fotos em ' + output);
} finally { socket?.close(); child.kill(); server.close(); }
