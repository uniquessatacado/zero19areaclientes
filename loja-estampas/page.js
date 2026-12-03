// Estampas da loja · Monte sua peça (30/11 (2), regra no AGENTS.md; dono: "no 019 coloco as estampas disponíveis e crio as posições
// padrões já vendo como fica na camisa, e escolho em quais posições aquela estampa pode ficar").
// Subir: corta a sobra vazia (alfa ≥ 8, até 2 px de borda suave); na medida escolhida, arte com 300 DPI ou mais sai com os
// pixels EXATOS do arquivo (DPI exato gravado); abaixo de 300 DPI é ampliada para 300 DPI (avisa que pode perder nitidez).
// A arte vira uma arte normal da biblioteca ZERO19 (pasta "Estampas da loja", bucket z19p-assets como as outras, perfil de impressão pronto): ao vender vai direto
// para Aguardando produção. Aba "Peças e posições": as posições padrão de cada peça (produto liberado em Meus produtos), arrastando no
// mockup (sempre o MEIO da estampa, em cm a partir da referência). Na estampa: em quais posições de cada peça ela pode ficar (cada
// posição vira um item no site) e a largura naquela peça.
// Desenho da peça = loja-estampas/studio-core.js (o mesmo do site e do PDV, copiado do NovoVenduss).
import { decodeImage } from '../vetor/engine/browser.js?v=2.17.105';
import { readPngInfo } from '../vetor/engine/png.js?v=2.17.105';
import { createPngWriter } from '../png-split.js?v=2.17.105';
import { renderStudioScene, photoFor, printRect, pxToCm, cmText, parseCm, formatCm, wearerSide, newId, KIND_SEEDS } from './studio-core.js?v=2.17.105';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = value => (Number(value) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const priceParse = text => { const t = String(text || '').trim().replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (!/^\d+(\.\d{1,2})?$/.test(t)) return null; const v = Number(t); return v >= 0 && v <= 9999 ? v : null; };
const rand8 = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');
const MAX_PIXELS = 60_000_000, VISIBLE = 8, PAD = 2;
// Categoria da estampa (dono 30/11: "categoria é marca; se for marca, qual é a marca; pode ter outras categorias, como nichos").
const BASE_CATEGORIES = ['Marca', 'Times', 'Frases', 'Religião', 'Profissões', 'Desenhos'];
const isBrand = text => /^marcas?$/i.test(String(text || '').trim());
const catKey = p => `${p.category || 'Outras'}${p.subcategory ? ' · ' + p.subcategory : ''}`;
const qualityOf = dpi => dpi >= 300 ? ['Ótima', 'ok'] : dpi >= 200 ? ['Boa', 'mid'] : dpi >= 150 ? ['Regular', 'warn'] : ['Baixa', 'bad'];

export function createStorePrintsPage(ctx) {
  const { app, shell, bindCommon, toast, supabase } = ctx;
  let state = { loading: true, error: '', data: null, tab: 'prints', mode: 'list', search: '', cat: '', draft: null, busy: '', confirm: null, pos: { modelId: '', view: '', list: null, saved: '', selected: '' } };
  const renders = new Map(); // desenho em andamento por peça (só o último vale)
  const css = () => { if (!document.getElementById('lsStyles')) { const link = document.createElement('link'); link.id = 'lsStyles'; link.rel = 'stylesheet'; link.href = new URL('./loja-estampas.css?v=2.17.105', import.meta.url).href; document.head.appendChild(link); } };

  async function rpc(name, args = {}) {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw new Error(String(error.message || 'Não foi possível falar com o servidor.').replace(/^ERROR:\s*/i, ''));
    return data;
  }
  async function load() {
    state.loading = true; state.error = ''; draw();
    try { state.data = normalize(await rpc('zero19_studio_prints_admin')); }
    catch (error) { state.error = error.message; }
    state.loading = false; draw();
  }
  const normalize = data => ({ ...data, models: (data?.models || []).map(m => ({ ...m, positions: (m.positions || []).map(p => ({ ...p, x_cm: Number(p.x_cm), y_cm: Number(p.y_cm), sample_width_cm: Number(p.sample_width_cm) })),
    photos: (m.photos || []).map(f => ({ ...f, px_per_cm: f.px_per_cm === null ? null : Number(f.px_per_cm), ref_x: f.ref_x === null ? null : Number(f.ref_x), ref_y: f.ref_y === null ? null : Number(f.ref_y) })) })),
    prints: (data?.prints || []).map(p => ({ ...p, width_cm: Number(p.width_cm), height_cm: Number(p.height_cm), price: Number(p.price) })) });

  function render() { css(); app.innerHTML = shell('<main class="container ls-page" id="lsRoot"></main>', { back: true }); bindCommon(); void load(); }

  // ——— arte nova: corta a sobra e guarda os pixels exatos ———
  async function readArt(file) {
    if (!/^image\/(png|jpe?g|webp)$/i.test(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name || '')) throw new Error('Envie a estampa em PNG, JPG ou WEBP.');
    const image = await decodeImage(file);
    if (image.width * image.height > MAX_PIXELS) throw new Error(`Imagem muito grande (${image.width} × ${image.height} px). O limite é ${MAX_PIXELS / 1e6} milhões de pixels.`);
    let fileDpi = null;
    if (/png$/i.test(file.type) || /\.png$/i.test(file.name || '')) { try { fileDpi = readPngInfo(new Uint8Array(await file.arrayBuffer())).dpi; } catch { fileDpi = null; } }
    const { width, height, data } = image;
    let x0 = width, y0 = height, x1 = -1, y1 = -1, transparent = 0;
    for (let y = 0; y < height; y++) for (let x = 0, i = y * width * 4 + 3; x < width; x++, i += 4) {
      const a = data[i];
      if (a < VISIBLE) { if (a === 0) transparent++; continue; }
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) throw new Error('A imagem está toda transparente.');
    x0 = Math.max(0, x0 - PAD); y0 = Math.max(0, y0 - PAD); x1 = Math.min(width - 1, x1 + PAD); y1 = Math.min(height - 1, y1 + PAD);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, cropped = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) cropped.set(data.subarray(((y + y0) * width + x0) * 4, ((y + y0) * width + x0 + w) * 4), y * w * 4);
    const art = { file, width: w, height: h, data: cropped, fileDpi: fileDpi && fileDpi >= 30 ? fileDpi : null, hasBackground: transparent / (width * height) < 0.01, trimmed: w !== width || h !== height };
    art.previewBlob = await previewBlob(art);
    art.previewUrl = URL.createObjectURL(art.previewBlob);
    return art;
  }
  // Prévia leve (até 1000 px) para o site e para desenhar na peça.
  async function previewBlob(art) {
    const scale = Math.min(1, 1000 / Math.max(art.width, art.height));
    const full = new OffscreenCanvas(art.width, art.height); full.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(art.data), art.width, art.height), 0, 0);
    const out = new OffscreenCanvas(Math.max(1, Math.round(art.width * scale)), Math.max(1, Math.round(art.height * scale)));
    const g = out.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(full, 0, 0, out.width, out.height);
    return out.convertToBlob({ type: 'image/png' });
  }
  // Arquivo de impressão na medida: pixels exatos (≥ 300 DPI) ou ampliado para 300 DPI.
  async function printFile(art, widthCm) {
    const srcDpi = art.width / (widthCm / 2.54);
    if (srcDpi >= 300) {
      const writer = createPngWriter({ width: art.width, height: art.height, ppm: Math.round(srcDpi / 0.0254) });
      for (let y = 0; y < art.height; y++) await writer.addRow(art.data.subarray(y * art.width * 4, (y + 1) * art.width * 4));
      return { blob: await writer.finish(), width: art.width, height: art.height, dpi: srcDpi, upscaled: false };
    }
    const tw = Math.round(widthCm / 2.54 * 300), th = Math.max(1, Math.round(tw * art.height / art.width));
    const src = new OffscreenCanvas(art.width, art.height); src.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(art.data), art.width, art.height), 0, 0);
    const out = new OffscreenCanvas(tw, th), g = out.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, tw, th);
    const pixels = g.getImageData(0, 0, tw, th).data, writer = createPngWriter({ width: tw, height: th, ppm: Math.round(300 / 0.0254) });
    for (let y = 0; y < th; y++) await writer.addRow(pixels.subarray(y * tw * 4, (y + 1) * tw * 4));
    return { blob: await writer.finish(), width: tw, height: th, dpi: tw / (widthCm / 2.54), upscaled: true };
  }

  // ——— dados ———
  const models = () => state.data?.models || [];
  const modelById = id => models().find(m => m.id === id);
  const colorOf = model => model?.colors?.[0] || null;
  const viewPhoto = (model, view) => { const c = colorOf(model); return c ? photoFor(model, c.id, view) : null; };
  const positionsOf = (model, view) => (model?.positions || []).filter(p => !view || p.view_code === view);
  const ratioOf = d => d.art ? d.art.width / d.art.height : d.assetW && d.assetH ? d.assetW / d.assetH : 0;
  const widthOf = d => { const v = parseCm(d.widthText); return Number.isFinite(v) && v > 0 ? v : null; };
  const printPxWidth = d => { const w = widthOf(d); if (d.art) { if (!w) return d.art.width; return d.art.width / (w / 2.54) >= 300 ? d.art.width : Math.round(w / 2.54 * 300); } return d.assetW || 0; };
  const dpiAt = (d, widthCm) => widthCm > 0 ? printPxWidth(d) / (widthCm / 2.54) : 0;
  const maxWidth = d => Math.floor(printPxWidth(d) / 300 * 2.54 * 10) / 10;
  const pieceWidth = (d, entry) => { const v = parseCm(entry.widthText); return Number.isFinite(v) && v > 0 ? v : widthOf(d); };

  function newDraft() {
    return { id: newId(), isNew: true, name: '', category: state.cat ? state.cat.split(' · ')[0] : '', subcategory: state.cat ? (state.cat.split(' · ')[1] || '') : '', priceText: '', widthText: '', heightText: '', active: true, asset_id: null, preview_url: '', preview_path: '', art: null, assetW: 0, assetH: 0, pieces: {}, open: '' };
  }
  function draftFrom(print) {
    const pieces = {};
    for (const p of print.placements || []) {
      const entry = pieces[p.model_id] || (pieces[p.model_id] = { positions: new Set(), widthText: p.width_cm ? cmText(Number(p.width_cm)) : '', view: '' });
      entry.positions.add(p.position_id);
    }
    return { id: print.id, isNew: false, name: print.name, category: print.category || '', subcategory: print.subcategory || '', priceText: String(print.price.toFixed(2)).replace('.', ','), widthText: cmText(print.width_cm), heightText: cmText(print.height_cm),
      active: print.active, asset_id: print.asset_id, preview_url: print.preview_url, preview_path: print.preview_path, art: null, assetW: Number(print.asset?.width) || 0, assetH: Number(print.asset?.height) || 0,
      pieces, open: Object.keys(pieces)[0] || '' };
  }

  function problems(d) {
    const out = [];
    if (!d.art && !d.asset_id) out.push('Escolha a arte da estampa.');
    if (!d.name.trim()) out.push('Dê um nome para a estampa.');
    if (!String(d.category || '').trim()) out.push('Escolha a categoria da estampa (ex.: Marca, Times, Frases).');
    else if (isBrand(d.category) && !String(d.subcategory || '').trim()) out.push('Diga qual é a marca (ex.: Nike).');
    const w = widthOf(d), h = parseCm(d.heightText);
    if (!w || !(w >= 0.5 && w <= 60)) out.push('Informe a largura (0,5 a 60 cm).');
    else if (!(h >= 0.5 && h <= 100)) out.push('A altura passa de 100 cm. Diminua a largura.');
    else if (!d.art && dpiAt(d, w) < 290) out.push(`Nessa largura a arte fica com ${Math.round(dpiAt(d, w))} DPI. Diminua para até ${cmText(maxWidth(d))} cm ou troque a arte.`);
    if (priceParse(d.priceText) === null) out.push('Informe o preço da estampa (ex.: 15,00).');
    let chosen = 0;
    for (const [modelId, entry] of Object.entries(d.pieces)) {
      const model = modelById(modelId);
      if (!model) continue;
      chosen += entry.positions.size;
      const pw = pieceWidth(d, entry);
      if (entry.widthText && !(pw >= 0.5 && pw <= 60)) out.push(`${model.name}: a largura vai de 0,5 a 60 cm.`);
      else if (pw && dpiAt(d, pw) < 290) out.push(`${model.name}: nessa largura a arte fica com ${Math.round(dpiAt(d, pw))} DPI (até ${cmText(maxWidth(d))} cm).`);
    }
    if (d.active && !chosen) out.push('Escolha pelo menos uma posição em alguma peça (ou desligue "Mostrar para o cliente").');
    return out;
  }

  // ——— desenho ———
  function draw() {
    const root = document.getElementById('lsRoot');
    if (!root) return;
    root.innerHTML = state.mode === 'edit' && state.draft ? editHTML(state.draft) : listHTML();
    bind(root);
    if (state.mode === 'edit' && state.draft && state.draft.open) void paintPrint(state.draft.open);
    if (state.mode !== 'edit' && state.tab === 'positions' && state.pos.modelId) void paintPositions();
    if (state.confirm) drawConfirm();
  }
  const tabs = () => `<div class="ls-tabs" role="tablist"><button type="button" role="tab" aria-selected="${state.tab === 'prints'}" data-ls-tab="prints">Estampas</button><button type="button" role="tab" aria-selected="${state.tab === 'positions'}" data-ls-tab="positions">Peças e posições</button></div>`;
  function listHTML() {
    const head = `<section class="ls-hero"><div><div class="eyebrow">MONTE SUA PEÇA · SITE E PDV</div><h1>Estampas da loja</h1><p>Crie as posições de cada peça e suba as estampas com medida, preço e as posições onde cada uma pode ficar. O cliente monta no site e no PDV; ao vender, a estampa vai pronta para Aguardando produção.</p></div>${state.tab === 'prints' ? '<button class="btn primary" type="button" data-ls="new">＋ Nova estampa</button>' : ''}</section>`;
    if (state.loading) return head + '<p class="ls-note">Carregando…</p>';
    if (state.error) return head + `<p class="ls-alert">${esc(state.error)} <button class="btn small" type="button" data-ls="reload">Tentar de novo</button></p>`;
    const noModels = !models().length ? '<p class="ls-alert">Ainda não há peças liberadas. No painel da loja, em <b>Meus produtos</b>, abra o menu do produto e toque em <b>Monte sua peça (mockup)</b> para subir o mockup oficial.</p>' : '';
    if (state.tab === 'positions') return head + tabs() + noModels + positionsHTML();
    const prints = state.data.prints, term = state.search.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const cats = [...new Set(prints.map(catKey))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    if (state.cat && !cats.includes(state.cat)) state.cat = '';
    const shown = prints.filter(p => (!state.cat || catKey(p) === state.cat) && (!term || `${p.name} ${catKey(p)}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(term)));
    const catChips = cats.length > 1 ? `<div class="ls-pos-group ls-cats" role="radiogroup" aria-label="Categoria"><button type="button" class="ls-pos ${state.cat ? '' : 'on'}" data-ls-cat="">Todas · ${prints.length}</button>${cats.map(c => `<button type="button" class="ls-pos ${state.cat === c ? 'on' : ''}" data-ls-cat="${esc(c)}">${esc(c)} · ${prints.filter(p => catKey(p) === c).length}</button>`).join('')}</div>` : '';
    const search = prints.length ? `<input class="ls-search" type="search" placeholder="Buscar estampa pelo nome ou categoria" value="${esc(state.search)}" data-ls-search aria-label="Buscar estampa">` : '';
    const cards = shown.map(p => {
      const where = [...new Set((p.placements || []).map(pl => modelById(pl.model_id)?.name).filter(Boolean))];
      return `<button class="ls-card" type="button" data-ls-open="${p.id}">
      <span class="ls-thumb"><img src="${esc(p.preview_url)}" alt="" loading="lazy"></span>
      <span class="ls-card-body"><b>${esc(p.name)}</b><small class="ls-card-cat">${esc(catKey(p))}</small><small>${esc(cmText(p.width_cm))} × ${esc(cmText(p.height_cm))} cm · ${esc(money(p.price))}</small>
      <small>${where.length ? `${esc(where.join(' · '))} · ${p.placements.length} posição(ões)` : 'Sem posição escolhida'}</small>
      <i class="ls-chip ${p.active ? 'ok' : 'off'}">${p.active ? 'No site e no PDV' : 'Desligada'}</i></span></button>`;
    }).join('');
    const empty = !prints.length ? '<p class="ls-note">Nenhuma estampa ainda. Toque em "Nova estampa".</p>' : !shown.length ? '<p class="ls-note">Nenhuma estampa com esse nome nesta categoria.</p>' : '';
    return head + tabs() + noModels + search + catChips + `<div class="ls-grid">${cards}</div>` + empty;
  }

  // ——— Peças e posições ———
  const posDirty = () => state.pos.list && JSON.stringify(state.pos.list) !== state.pos.saved;
  function openPosModel(modelId) {
    const model = modelById(modelId);
    state.pos.modelId = model ? model.id : '';
    state.pos.list = model ? JSON.parse(JSON.stringify((model.positions || []).map(p => ({ id: p.id, view_code: p.view_code, name: p.name, x_cm: Number(p.x_cm), y_cm: Number(p.y_cm), sample_width_cm: Number(p.sample_width_cm) || 10, in_use: Number(p.in_use) || 0 })))) : null;
    state.pos.saved = JSON.stringify(state.pos.list);
    state.pos.view = model?.views?.[0]?.code || 'FRONT';
    state.pos.selected = state.pos.list?.find(p => p.view_code === state.pos.view)?.id || '';
  }
  function positionsHTML() {
    if (!models().length) return '';
    if (!state.pos.modelId || !modelById(state.pos.modelId)) openPosModel(models()[0].id);
    const model = modelById(state.pos.modelId), list = state.pos.list || [], view = state.pos.view;
    const mine = list.filter(p => p.view_code === view), sel = list.find(p => p.id === state.pos.selected && p.view_code === view) || mine[0];
    if (sel) state.pos.selected = sel.id;
    const ref = (model.views.find(v => v.code === view)?.ref_label || 'referência').toLowerCase();
    const chips = models().map(m => `<button type="button" class="ls-pos ${m.id === model.id ? 'on' : ''}" data-ls-posmodel="${m.id}">${esc(m.name)}${m.active ? '' : ' · desligada'}</button>`).join('');
    const views = model.views.map(v => `<button type="button" class="ls-pos ${v.code === view ? 'on' : ''}" data-ls-posview="${v.code}">${esc(v.label)} · ${list.filter(p => p.view_code === v.code).length}</button>`).join('');
    const photo = viewPhoto(model, view);
    const seeds = (KIND_SEEDS[model.kind]?.positions || []).filter(p => p.view_code === view && !list.some(o => o.name.toLowerCase() === p.name.toLowerCase()));
    const donors = models().filter(m => m.id !== model.id && (m.positions || []).some(p => p.view_code === view)).sort((a, b) => (b.kind === model.kind) - (a.kind === model.kind));
    const starters = !mine.length && (seeds.length || donors.length) ? `<div class="ls-starters"><p class="ls-note">Nenhuma posição nesta vista ainda. Comece pelas posições padrão (no lugar certo do molde) ou copie de outra peça; depois arraste se quiser.</p>
      ${seeds.length ? `<button type="button" class="btn primary small" data-ls-pseed>＋ Posições padrão da ${esc((model.views.find(v => v.code === view)?.label || 'vista').toLowerCase())} (${esc(seeds.map(p => p.name).join(', '))})</button>` : ''}
      ${donors.map(m => `<button type="button" class="btn small" data-ls-pcopy="${m.id}">Copiar de ${esc(m.name)} (${(m.positions || []).filter(p => p.view_code === view).length})</button>`).join('')}</div>` : '';
    const side = !sel ? (starters || '<p class="ls-note">Nenhuma posição nesta vista. Toque em "Nova posição".</p>') : `<div class="ls-pos-edit">
      <label class="ls-inline">Nome da posição (sai no site e no cupom)<input value="${esc(sel.name)}" maxlength="40" data-ls-pfield="name"></label>
      <p class="ls-where">Meio da estampa: <b>${Math.abs(sel.x_cm) < 0.05 ? 'no meio' : `${esc(formatCm(sel.x_cm))} para a ${sel.x_cm > 0 ? 'direita' : 'esquerda'} na foto (${esc(wearerSide(view, sel.x_cm))})`}</b> · <b>${esc(formatCm(sel.y_cm))} ${sel.y_cm >= 0 ? 'abaixo' : 'acima'}</b> do ${esc(ref)}</p>
      <div class="ls-row ls-3"><label>Para o lado (cm)<input value="${esc(cmText(sel.x_cm))}" inputmode="decimal" data-ls-pfield="x"></label><label>Para baixo (cm)<input value="${esc(cmText(sel.y_cm))}" inputmode="decimal" data-ls-pfield="y"></label><label>Quadro de exemplo (cm)<input value="${esc(cmText(sel.sample_width_cm))}" inputmode="decimal" data-ls-pfield="w"></label></div>
      <p class="ls-note">Para o lado: − é para a esquerda da foto. O quadro é só um tamanho de exemplo; a estampa usa a medida dela.</p>
      <div class="ls-nudge"><button type="button" data-ls-pnudge="0|-0.5" aria-label="Subir 0,5 cm">↑</button><button type="button" data-ls-pnudge="-0.5|0" aria-label="Para a esquerda 0,5 cm">←</button><button type="button" data-ls-pnudge="0|0.5" aria-label="Descer 0,5 cm">↓</button><button type="button" data-ls-pnudge="0.5|0" aria-label="Para a direita 0,5 cm">→</button><button type="button" data-ls-pnudge="center|0">Centralizar</button></div>
      ${sel.in_use ? `<p class="ls-q warn">Em uso por ${sel.in_use} estampa(s): mexer aqui move essas estampas também. Para apagar, tire a posição das estampas antes.</p>` : '<button type="button" class="btn danger small" data-ls-pdel>Apagar esta posição</button>'}
    </div>`;
    return `<section class="ls-box"><h2><i>1</i>Peça</h2><div class="ls-pos-group">${chips}</div></section>
      <section class="ls-box"><h2><i>2</i>Posições · arraste na foto</h2><div class="ls-pos-group">${views}</div>
      ${!photo ? '<p class="ls-alert">Esta vista ainda não tem mockup com a medida marcada. Suba no painel da loja (Meus produtos → Monte sua peça).</p>' : `<div class="ls-model-grid"><div class="ls-preview"><div class="ls-stage" id="lsPosStage"><canvas id="lsPosCanvas"></canvas><svg id="lsPosSvg"></svg></div><p class="ls-note">Toque num quadro para escolher e arraste. A cruz azul é o ${esc(ref)}.</p></div>
      <div class="ls-model-side"><div class="ls-pos-group">${mine.map(p => `<button type="button" class="ls-pos ${p.id === sel?.id ? 'on' : ''}" data-ls-psel="${p.id}">${esc(p.name)}</button>`).join('')}<button type="button" class="ls-pos" data-ls-padd>＋ Nova posição</button></div>${side}</div></div>`}</section>
      <div class="ls-bar">${posDirty() ? '<p class="ls-q warn">Alterações não salvas nas posições.</p>' : '<p class="ls-q ok">Posições salvas.</p>'}<div class="ls-bar-actions"><button class="btn primary" type="button" data-ls="savepos" ${!posDirty() || state.busy ? 'disabled' : ''}>${state.busy ? esc(state.busy) : 'Salvar posições'}</button></div></div>`;
  }
  async function paintPositions() {
    const model = modelById(state.pos.modelId), canvas = document.getElementById('lsPosCanvas'), svg = document.getElementById('lsPosSvg');
    if (!model || !canvas || !svg) return;
    const shown = viewPhoto(model, state.pos.view);
    if (!shown) return;
    const photo = shown.photo, ticket = {}; renders.set('pos', ticket);
    canvas.parentElement.style.aspectRatio = `${photo.width} / ${photo.height}`;
    svg.setAttribute('viewBox', `0 0 ${photo.width} ${photo.height}`);
    const work = document.createElement('canvas');
    await renderStudioScene(work, { photo, tintHex: shown.tint ? colorOf(model)?.hex : null, layers: [] }, 1200).catch(() => null);
    if (renders.get('pos') !== ticket) return;
    canvas.width = work.width; canvas.height = work.height; canvas.getContext('2d').drawImage(work, 0, 0);
    drawPosOverlay(photo);
  }
  function drawPosOverlay(photo) {
    const svg = document.getElementById('lsPosSvg');
    if (!svg) return;
    const unit = Math.max(photo.width, photo.height) / 100, ref = { x: Number(photo.ref_x), y: Number(photo.ref_y) };
    const mine = (state.pos.list || []).filter(p => p.view_code === state.pos.view).sort((a, b) => Number(a.id === state.pos.selected) - Number(b.id === state.pos.selected));
    svg.innerHTML = `<line x1="${ref.x - unit * 1.6}" x2="${ref.x + unit * 1.6}" y1="${ref.y}" y2="${ref.y}" stroke="#2563eb" stroke-width="${unit * 0.35}" pointer-events="none"/><line x1="${ref.x}" x2="${ref.x}" y1="${ref.y - unit * 1.6}" y2="${ref.y + unit * 1.6}" stroke="#2563eb" stroke-width="${unit * 0.35}" pointer-events="none"/>`
      + mine.map(p => { const r = printRect(photo, p.x_cm, p.y_cm, p.sample_width_cm, p.sample_width_cm * 0.75), on = p.id === state.pos.selected;
        return `<g data-ls-pdrag="${p.id}" style="cursor:grab;touch-action:none"><rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${unit * 0.6}" fill="${on ? 'rgba(234,88,12,0.22)' : 'rgba(255,255,255,0.35)'}" stroke="${on ? '#ea580c' : '#334155'}" stroke-width="${unit * (on ? 0.45 : 0.3)}" ${on ? '' : `stroke-dasharray="${unit} ${unit * 0.6}"`}/>`
          + `<line x1="${r.cx - unit}" x2="${r.cx + unit}" y1="${r.cy}" y2="${r.cy}" stroke="${on ? '#ea580c' : '#334155'}" stroke-width="${unit * 0.3}"/><line x1="${r.cx}" x2="${r.cx}" y1="${r.cy - unit}" y2="${r.cy + unit}" stroke="${on ? '#ea580c' : '#334155'}" stroke-width="${unit * 0.3}"/>`
          + (on ? `<text x="${r.cx}" y="${r.y - unit * 0.8}" text-anchor="middle" font-size="${unit * 2}" font-weight="900" fill="#9a3412" stroke="#fff" stroke-width="${unit * 0.5}" paint-order="stroke" pointer-events="none">${esc(p.name)}</text>` : '') + '</g>'; }).join('');
    svg.querySelectorAll('[data-ls-pdrag]').forEach(g => g.addEventListener('pointerdown', event => {
      event.preventDefault();
      const p = state.pos.list.find(item => item.id === g.dataset.lsPdrag); if (!p) return;
      const changedSel = state.pos.selected !== p.id; state.pos.selected = p.id;
      const toPhoto = e => { const m = svg.getScreenCTM(); const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(m.inverse()); };
      const at = pxToCm(photo, toPhoto(event)), off = { x: at.x - p.x_cm, y: at.y - p.y_cm };
      svg.setPointerCapture?.(event.pointerId);
      const move = e => { const cm = pxToCm(photo, toPhoto(e)); p.x_cm = clampX(cm.x - off.x); p.y_cm = clampY(cm.y - off.y); drawPosOverlayOnly(photo); };
      const up = () => { svg.removeEventListener('pointermove', move); svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up); draw(); };
      svg.addEventListener('pointermove', move); svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
      if (changedSel) drawPosOverlayOnly(photo);
    }));
  }
  // Durante o arraste só o desenho dos quadros muda (sem refazer a página).
  function drawPosOverlayOnly(photo) {
    const svg = document.getElementById('lsPosSvg'); if (!svg) return;
    const p = state.pos.list.find(item => item.id === state.pos.selected); if (!p) return;
    const g = svg.querySelector(`[data-ls-pdrag="${p.id}"]`); if (!g) return drawPosOverlay(photo);
    const unit = Math.max(photo.width, photo.height) / 100, r = printRect(photo, p.x_cm, p.y_cm, p.sample_width_cm, p.sample_width_cm * 0.75);
    const [rect] = g.querySelectorAll('rect'), [l1, l2] = g.querySelectorAll('line'), text = g.querySelector('text');
    rect.setAttribute('x', r.x); rect.setAttribute('y', r.y); rect.setAttribute('fill', 'rgba(234,88,12,0.22)'); rect.setAttribute('stroke', '#ea580c'); rect.removeAttribute('stroke-dasharray');
    l1.setAttribute('x1', r.cx - unit); l1.setAttribute('x2', r.cx + unit); l1.setAttribute('y1', r.cy); l1.setAttribute('y2', r.cy);
    l2.setAttribute('x1', r.cx); l2.setAttribute('x2', r.cx); l2.setAttribute('y1', r.cy - unit); l2.setAttribute('y2', r.cy + unit);
    if (text) { text.setAttribute('x', r.cx); text.setAttribute('y', r.y - unit * 0.8); }
  }
  const clampX = v => Math.max(-80, Math.min(80, Math.round(v * 10) / 10));
  const clampY = v => Math.max(-40, Math.min(160, Math.round(v * 10) / 10));
  async function savePositions() {
    const list = state.pos.list || [];
    if (list.some(p => !p.name.trim())) return toast('Dê um nome a cada posição.', 'err');
    state.busy = 'Salvando…'; draw();
    try {
      state.data = normalize(await rpc('zero19_studio_save_positions', { p_model_id: state.pos.modelId, p_positions: list.map(p => ({ id: p.id, view_code: p.view_code, name: p.name.trim(), x_cm: p.x_cm, y_cm: p.y_cm, sample_width_cm: p.sample_width_cm })) }));
      const keep = state.pos.selected, view = state.pos.view; openPosModel(state.pos.modelId); state.pos.view = view; state.pos.selected = keep;
      toast('Posições salvas. Agora escolha em quais posições cada estampa pode ficar.', 'ok');
    } catch (error) { toast(error.message, 'err'); }
    state.busy = ''; draw();
  }

  // ——— edição da estampa ———
  // Categoria e marca (ou subcategoria): o site mostra uma fileira por categoria/marca.
  function categoryHTML(d) {
    const prints = state.data?.prints || [], cats = [...new Set([...BASE_CATEGORIES, ...prints.map(p => p.category).filter(Boolean)])];
    const subs = [...new Set(prints.filter(p => (p.category || '').toLowerCase() === String(d.category || '').trim().toLowerCase()).map(p => p.subcategory).filter(Boolean))];
    const brand = isBrand(d.category);
    return `<div class="ls-row ls-2"><label>Categoria<input value="${esc(d.category)}" maxlength="40" list="lsCats" data-ls-field="category" placeholder="ex.: Marca, Times, Frases"></label>
        <label>${brand ? 'Qual marca?' : 'Subcategoria (opcional)'}<input value="${esc(d.subcategory)}" maxlength="40" list="lsSubs" data-ls-field="subcategory" placeholder="${brand ? 'ex.: Nike' : 'ex.: Futebol'}"></label></div>
      <datalist id="lsCats">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist><datalist id="lsSubs">${subs.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
      <div class="ls-pos-group ls-cat-quick">${cats.slice(0, 10).map(c => `<button type="button" class="ls-pos ${String(d.category || '').trim().toLowerCase() === c.toLowerCase() ? 'on' : ''}" data-ls-catpick="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      <p class="ls-note">No site, cada categoria vira uma fileira de estampas (na Marca, uma fileira para cada marca).</p>`;
  }
  function editHTML(d) {
    const w = widthOf(d), probs = problems(d), ratio = ratioOf(d), artImg = d.art ? d.art.previewUrl : d.preview_url;
    let quality = '';
    if (w && ratio) {
      if (d.art) {
        const src = d.art.width / (w / 2.54), [label, tone] = qualityOf(src);
        quality = src >= 300 ? `<p class="ls-q ok">${label} · ${Math.round(src)} DPI nesta medida: vai com os pixels do arquivo.</p>`
          : `<p class="ls-q ${tone}">${label} · o arquivo tem ${Math.round(src)} DPI nesta medida: será ampliado para 300 DPI e pode perder nitidez. Para ficar perfeita, use até ${cmText(Math.floor(d.art.width / 300 * 2.54 * 10) / 10)} cm ou uma arte maior.</p>`;
      } else {
        const dpi = dpiAt(d, w);
        quality = dpi >= 290 ? `<p class="ls-q ok">${Math.round(dpi)} DPI nesta medida (boa até ${cmText(maxWidth(d))} cm).</p>` : `<p class="ls-q bad">Grande demais para esta arte: até ${cmText(maxWidth(d))} cm de largura. Para maior, troque a arte.</p>`;
      }
    }
    const artBlock = `<section class="ls-box"><h2><i>1</i>Arte</h2>
      ${artImg ? `<div class="ls-art"><span class="ls-thumb big"><img src="${esc(artImg)}" alt="Prévia da estampa"></span><div>
        ${d.art ? `<p><b>${esc(d.art.width)} × ${esc(d.art.height)} px</b>${d.art.trimmed ? ' · sobra vazia cortada' : ''}${d.art.fileDpi ? ` · arquivo com ${d.art.fileDpi} DPI` : ''}</p>${d.art.hasBackground ? '<p class="ls-q warn">Esta arte tem fundo (não é transparente): o fundo também vai ser impresso.</p>' : ''}` : `<p><b>${esc(d.assetW)} × ${esc(d.assetH)} px</b> · arte na biblioteca ZERO19 (Estampas da loja)</p>`}
        <label class="btn small ls-file">Trocar arte<input type="file" accept="image/png,image/jpeg,image/webp" data-ls-file hidden></label></div></div>`
        : `<label class="ls-drop" data-ls-dropzone><input type="file" accept="image/png,image/jpeg,image/webp" data-ls-file hidden><b>Escolher a arte</b><span>PNG com fundo transparente (ou JPG/WEBP). A sobra vazia é cortada sozinha.</span></label>`}
    </section>`;
    const sizeBlock = `<section class="ls-box"><h2><i>2</i>Medida e preço</h2>
      <div class="ls-row"><label>Nome da estampa<input value="${esc(d.name)}" maxlength="80" data-ls-field="name" placeholder="ex.: Logo Nike"></label></div>
      ${categoryHTML(d)}
      <div class="ls-row ls-3"><label>Largura (cm)<input value="${esc(d.widthText)}" inputmode="decimal" data-ls-field="width" placeholder="ex.: 9"></label>
        <label>Altura (cm)<input value="${esc(d.heightText)}" inputmode="decimal" data-ls-field="height" ${ratio ? '' : 'disabled'} placeholder="acompanha"></label>
        <label>Preço da estampa (R$)<input value="${esc(d.priceText)}" inputmode="decimal" data-ls-field="price" placeholder="ex.: 15,00"></label></div>
      <p class="ls-note">Digite a largura ou a altura: a outra acompanha a proporção da arte. O preço soma com o da peça (em cada posição escolhida pelo cliente).</p>${quality}
    </section>`;
    const rows = models().map(model => pieceHTML(d, model)).join('') || '<p class="ls-alert">Ainda não há peças liberadas. No painel da loja, em Meus produtos → Monte sua peça, suba o mockup oficial.</p>';
    const placeBlock = `<section class="ls-box"><h2><i>3</i>Em quais posições ela pode ficar</h2><p class="ls-note">Toque nas posições de cada peça. Cada posição escolhida vira um item na lista do cliente (ex.: "${esc(d.name || 'Logo')} · Peito esquerdo").</p>${rows}</section>`;
    const activeBlock = `<section class="ls-box"><h2><i>4</i>Mostrar para o cliente</h2><label class="ls-switch"><input type="checkbox" data-ls-field="active" ${d.active ? 'checked' : ''}><span>${d.active ? 'Aparece no site e no PDV' : 'Desligada (não aparece)'}</span></label></section>`;
    const bar = `<div class="ls-bar">${probs.length ? `<p class="ls-q warn">${esc(probs[0])}${probs.length > 1 ? ` (+${probs.length - 1})` : ''}</p>` : '<p class="ls-q ok">Tudo certo para salvar.</p>'}
      <div class="ls-bar-actions">${d.isNew ? '' : '<button class="btn danger" type="button" data-ls="delete">Excluir</button>'}<button class="btn" type="button" data-ls="cancel">Cancelar</button>
      <button class="btn primary" type="button" data-ls="save" ${probs.length || state.busy ? 'disabled' : ''}>${state.busy ? esc(state.busy) : 'Salvar estampa'}</button></div></div>`;
    return `<section class="ls-hero"><div><div class="eyebrow">ESTAMPAS DA LOJA</div><h1>${d.isNew ? 'Nova estampa' : esc(d.name || 'Estampa')}</h1></div><button class="btn" type="button" data-ls="cancel">← Estampas</button></section>`
      + artBlock + sizeBlock + placeBlock + activeBlock + bar;
  }

  function pieceHTML(d, model) {
    const entry = d.pieces[model.id], count = entry ? entry.positions.size : 0, open = d.open === model.id, all = model.positions || [];
    const head = `<div class="ls-model-head"><span class="ls-model-name"><b>${esc(model.name)}</b>${model.active ? '' : ' <i class="ls-chip off">desligada no site</i>'}</span>
      <small>${count ? `${count} posição(ões)${entry.widthText ? ` · ${esc(entry.widthText)} cm` : ''}` : all.length ? 'Nenhuma posição escolhida' : 'Sem posições criadas'}</small><button class="btn small" type="button" data-ls-toggle="${model.id}">${open ? 'Fechar' : 'Escolher'}</button></div>`;
    if (!open) return `<div class="ls-model">${head}</div>`;
    if (!all.length) return `<div class="ls-model open">${head}<div class="ls-model-body"><p class="ls-alert">Esta peça ainda não tem posições. Crie na aba <b>Peças e posições</b> (salve esta estampa antes, para não perder o que já preencheu).</p></div></div>`;
    const view = entry?.view && model.views.some(v => v.code === entry.view) ? entry.view : (all.find(p => entry?.positions.has(p.id))?.view_code || model.views[0]?.code);
    const groups = model.views.map(v => {
      const list = all.filter(p => p.view_code === v.code);
      return list.length ? `<div class="ls-pos-group"><span>${esc(v.label)}</span>${list.map(p => `<button type="button" class="ls-pos ${entry?.positions.has(p.id) ? 'on' : ''}" aria-pressed="${!!entry?.positions.has(p.id)}" data-ls-ppick="${model.id}|${p.id}">${entry?.positions.has(p.id) ? '✓ ' : ''}${esc(p.name)}</button>`).join('')}</div>` : '';
    }).join('');
    const views = model.views.length > 1 ? `<div class="ls-pos-group">${model.views.map(v => `<button type="button" class="ls-pos ${v.code === view ? 'on' : ''}" data-ls-pview="${model.id}|${v.code}">Ver ${esc(v.label.toLowerCase())}</button>`).join('')}</div>` : '';
    return `<div class="ls-model open">${head}<div class="ls-model-body">${groups}
      <div class="ls-model-grid"><div class="ls-preview">${views}<div class="ls-stage"><canvas id="lsCanvas-${model.id}"></canvas><svg id="lsSvg-${model.id}"></svg><p class="ls-stage-msg" id="lsMsg-${model.id}"></p></div><p class="ls-note">Toque num quadro para pôr ou tirar a estampa daquela posição.</p></div>
      <div class="ls-model-side"><label class="ls-inline">Largura nesta peça (cm)<input value="${esc(entry?.widthText || '')}" inputmode="decimal" placeholder="${esc(d.widthText || 'igual')}" data-ls-pwidth="${model.id}"></label>
      <p class="ls-note">Vazio = a medida da estampa (${esc(d.widthText || '—')} cm). A altura acompanha.</p></div></div></div></div>`;
  }
  // Prévia da peça com a estampa em cada posição escolhida (quadros tracejados = posições livres; tocar põe/tira).
  async function paintPrint(modelId) {
    const d = state.draft, model = modelById(modelId), entry = d?.pieces[modelId] || { positions: new Set(), widthText: '', view: '' };
    const canvas = document.getElementById('lsCanvas-' + modelId), svg = document.getElementById('lsSvg-' + modelId), msg = document.getElementById('lsMsg-' + modelId);
    if (!d || !model || !canvas || !svg) return;
    const all = model.positions || [];
    const view = entry.view && model.views.some(v => v.code === entry.view) ? entry.view : (all.find(p => entry.positions.has(p.id))?.view_code || model.views[0]?.code);
    const shown = viewPhoto(model, view);
    if (!shown) { canvas.style.display = 'none'; svg.innerHTML = ''; msg.textContent = 'Esta vista não tem mockup com a medida marcada. Suba no painel da loja (Meus produtos → Monte sua peça).'; return; }
    canvas.style.display = ''; msg.textContent = '';
    const photo = shown.photo, ratio = ratioOf(d), w = pieceWidth(d, entry) || 10, h = ratio ? w / ratio : w, url = d.art ? d.art.previewUrl : d.preview_url;
    const here = all.filter(p => p.view_code === view);
    // O editor move o centro do quadro de exemplo (altura = 75% da largura).
    // Na prévia, use a mesma borda fixa da posição que a produção usa.
    const centerY = p => {
      const offset = (h - p.sample_width_cm * 0.75) / 2;
      if (p.vertical_anchor === 'top') return p.y_cm + offset;
      if (p.vertical_anchor === 'bottom') return p.y_cm - offset;
      return p.y_cm;
    };
    svg.setAttribute('viewBox', `0 0 ${photo.width} ${photo.height}`);
    canvas.parentElement.style.aspectRatio = `${photo.width} / ${photo.height}`;
    const ticket = {}; renders.set(modelId, ticket);
    const work = document.createElement('canvas');
    const layers = url ? here.filter(p => entry.positions.has(p.id)).map(p => ({ url, xCm: p.x_cm, yCm: centerY(p), widthCm: w, heightCm: h })) : [];
    await renderStudioScene(work, { photo, tintHex: shown.tint ? colorOf(model)?.hex : null, layers }, 1200).catch(() => null);
    if (renders.get(modelId) !== ticket) return;
    canvas.width = work.width; canvas.height = work.height; canvas.getContext('2d').drawImage(work, 0, 0);
    const unit = Math.max(photo.width, photo.height) / 100;
    svg.innerHTML = here.map(p => { const on = entry.positions.has(p.id), r = printRect(photo, p.x_cm, centerY(p), w, h);
      return `<g data-ls-ptoggle="${modelId}|${p.id}" style="cursor:pointer"><rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${on ? 'transparent' : 'rgba(255,255,255,0.3)'}" stroke="${on ? '#16a34a' : '#334155'}" stroke-width="${unit * 0.3}" ${on ? '' : `stroke-dasharray="${unit} ${unit * 0.6}"`}/>`
        + `<text x="${r.cx}" y="${r.y - unit * 0.6}" text-anchor="middle" font-size="${unit * 1.8}" font-weight="900" fill="${on ? '#166534' : '#0f172a'}" stroke="#fff" stroke-width="${unit * 0.45}" paint-order="stroke" pointer-events="none">${on ? '✓ ' : ''}${esc(p.name)}</text></g>`; }).join('');
    svg.querySelectorAll('[data-ls-ptoggle]').forEach(g => g.addEventListener('click', () => { const [mid, pid] = g.dataset.lsPtoggle.split('|'); togglePick(mid, pid); }));
  }
  function togglePick(modelId, positionId) {
    const d = state.draft, model = modelById(modelId), pos = model?.positions?.find(p => p.id === positionId);
    if (!pos) return;
    const entry = d.pieces[modelId] || (d.pieces[modelId] = { positions: new Set(), widthText: '', view: '' });
    if (entry.positions.has(positionId)) entry.positions.delete(positionId); else entry.positions.add(positionId);
    entry.view = pos.view_code;
    if (!entry.positions.size && !entry.widthText) delete d.pieces[modelId];
    draw();
  }

  // ——— eventos ———
  function bind(root) {
    root.querySelectorAll('[data-ls]').forEach(el => el.addEventListener('click', () => action(el.dataset.ls)));
    root.querySelectorAll('[data-ls-tab]').forEach(el => el.addEventListener('click', () => switchTab(el.dataset.lsTab)));
    root.querySelector('[data-ls-search]')?.addEventListener('input', event => { state.search = event.target.value; const pos = event.target.selectionStart; draw(); const input = document.querySelector('[data-ls-search]'); input?.focus(); input?.setSelectionRange(pos, pos); });
    root.querySelectorAll('[data-ls-cat]').forEach(el => el.addEventListener('click', () => { state.cat = el.dataset.lsCat; draw(); }));
    root.querySelectorAll('[data-ls-open]').forEach(el => el.addEventListener('click', () => { const print = state.data.prints.find(p => p.id === el.dataset.lsOpen); if (print) { state.draft = draftFrom(print); state.mode = 'edit'; draw(); window.scrollTo(0, 0); } }));
    // Peças e posições
    root.querySelectorAll('[data-ls-posmodel]').forEach(el => el.addEventListener('click', () => guardPositions(() => { openPosModel(el.dataset.lsPosmodel); draw(); })));
    root.querySelectorAll('[data-ls-posview]').forEach(el => el.addEventListener('click', () => { state.pos.view = el.dataset.lsPosview; state.pos.selected = (state.pos.list || []).find(p => p.view_code === state.pos.view)?.id || ''; draw(); }));
    root.querySelectorAll('[data-ls-psel]').forEach(el => el.addEventListener('click', () => { state.pos.selected = el.dataset.lsPsel; draw(); }));
    root.querySelector('[data-ls-padd]')?.addEventListener('click', () => {
      const n = (state.pos.list || []).filter(p => p.view_code === state.pos.view).length + 1;
      const created = { id: newId(), view_code: state.pos.view, name: `Posição ${n}`, x_cm: 0, y_cm: 12, sample_width_cm: 10, in_use: 0 };
      state.pos.list = [...(state.pos.list || []), created]; state.pos.selected = created.id; draw();
    });
    root.querySelector('[data-ls-pseed]')?.addEventListener('click', () => {
      const model = modelById(state.pos.modelId), list = state.pos.list || [];
      const seeds = (KIND_SEEDS[model?.kind]?.positions || []).filter(p => p.view_code === state.pos.view && !list.some(o => o.name.toLowerCase() === p.name.toLowerCase()));
      const created = seeds.map(p => ({ id: newId(), view_code: p.view_code, name: p.name, x_cm: p.x_cm, y_cm: p.y_cm, sample_width_cm: p.sample_width_cm, in_use: 0 }));
      state.pos.list = [...list, ...created]; state.pos.selected = created[0]?.id || ''; draw(); toast('Posições padrão criadas. Confira na foto e salve.', 'ok');
    });
    root.querySelectorAll('[data-ls-pcopy]').forEach(el => el.addEventListener('click', () => {
      const donor = modelById(el.dataset.lsPcopy), list = state.pos.list || [];
      const created = (donor?.positions || []).filter(p => p.view_code === state.pos.view && !list.some(o => o.name.toLowerCase() === p.name.toLowerCase()))
        .map(p => ({ id: newId(), view_code: p.view_code, name: p.name, x_cm: Number(p.x_cm), y_cm: Number(p.y_cm), sample_width_cm: Number(p.sample_width_cm) || 10, in_use: 0 }));
      state.pos.list = [...list, ...created]; state.pos.selected = created[0]?.id || ''; draw(); toast(`Posições copiadas de ${donor?.name || 'outra peça'}. Confira na foto e salve.`, 'ok');
    }));
    root.querySelector('[data-ls-pdel]')?.addEventListener('click', () => { state.pos.list = state.pos.list.filter(p => p.id !== state.pos.selected); state.pos.selected = ''; draw(); });
    root.querySelectorAll('[data-ls-pfield]').forEach(input => {
      const field = input.dataset.lsPfield, sel = () => state.pos.list.find(p => p.id === state.pos.selected);
      if (field === 'name') return input.addEventListener('input', () => { const p = sel(); if (p) { p.name = input.value.slice(0, 40); refreshPosBar(); } });
      input.addEventListener('change', () => { const p = sel(), v = parseCm(input.value); if (!p || !Number.isFinite(v)) return draw();
        if (field === 'x') p.x_cm = clampX(v); if (field === 'y') p.y_cm = clampY(v); if (field === 'w') p.sample_width_cm = Math.max(0.5, Math.min(60, Math.round(v * 10) / 10)); draw(); });
      input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); input.blur(); } });
    });
    root.querySelectorAll('[data-ls-pnudge]').forEach(el => el.addEventListener('click', () => { const p = state.pos.list.find(item => item.id === state.pos.selected); if (!p) return; const [dx, dy] = el.dataset.lsPnudge.split('|');
      if (dx === 'center') p.x_cm = 0; else { p.x_cm = clampX(p.x_cm + Number(dx)); p.y_cm = clampY(p.y_cm + Number(dy)); } draw(); }));
    const d = state.draft;
    if (!d || state.mode !== 'edit') return;
    root.querySelectorAll('[data-ls-file]').forEach(input => input.addEventListener('change', () => { const file = input.files?.[0]; input.value = ''; if (file) void pickFile(file); }));
    const zone = root.querySelector('[data-ls-dropzone]');
    if (zone) { zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('over'); }); zone.addEventListener('dragleave', () => zone.classList.remove('over')); zone.addEventListener('drop', e => { e.preventDefault(); zone.classList.remove('over'); const file = e.dataTransfer?.files?.[0]; if (file) void pickFile(file); }); }
    root.querySelectorAll('[data-ls-field]').forEach(input => {
      const field = input.dataset.lsField;
      if (field === 'active') return input.addEventListener('change', () => { d.active = input.checked; draw(); });
      input.addEventListener('input', () => {
        const ratio = ratioOf(d);
        if (field === 'name') d.name = input.value;
        if (field === 'category') { d.category = input.value.slice(0, 40); }
        if (field === 'subcategory') d.subcategory = input.value.slice(0, 40);
        if (field === 'price') d.priceText = input.value.replace(/[^\d,.]/g, '').slice(0, 9);
        if (field === 'width') { d.widthText = input.value.replace(/[^\d,.]/g, '').slice(0, 6); const v = parseCm(d.widthText); d.heightText = ratio && v > 0 ? cmText(v / ratio) : ''; }
        if (field === 'height') { d.heightText = input.value.replace(/[^\d,.]/g, '').slice(0, 6); const v = parseCm(d.heightText); d.widthText = ratio && v > 0 ? cmText(v * ratio) : ''; }
        refreshSoft(field);
      });
      input.addEventListener('change', () => draw());
    });
    root.querySelectorAll('[data-ls-catpick]').forEach(el => el.addEventListener('click', () => { if (d.category.trim().toLowerCase() !== el.dataset.lsCatpick.toLowerCase()) d.subcategory = ''; d.category = el.dataset.lsCatpick; draw(); if (isBrand(d.category)) document.querySelector('[data-ls-field="subcategory"]')?.focus(); }));
    root.querySelectorAll('[data-ls-toggle]').forEach(el => el.addEventListener('click', () => { d.open = d.open === el.dataset.lsToggle ? '' : el.dataset.lsToggle; draw(); }));
    root.querySelectorAll('[data-ls-ppick]').forEach(el => el.addEventListener('click', () => { const [mid, pid] = el.dataset.lsPpick.split('|'); togglePick(mid, pid); }));
    root.querySelectorAll('[data-ls-pview]').forEach(el => el.addEventListener('click', () => { const [mid, code] = el.dataset.lsPview.split('|'); const entry = d.pieces[mid] || (d.pieces[mid] = { positions: new Set(), widthText: '', view: '' }); entry.view = code; draw(); }));
    root.querySelectorAll('[data-ls-pwidth]').forEach(input => { input.addEventListener('input', () => { const entry = d.pieces[input.dataset.lsPwidth] || (d.pieces[input.dataset.lsPwidth] = { positions: new Set(), widthText: '', view: '' }); entry.widthText = input.value.replace(/[^\d,.]/g, '').slice(0, 6); refreshSoft(); }); input.addEventListener('change', () => draw()); });
  }
  function refreshSoft(field) {
    const d = state.draft, root = document.getElementById('lsRoot');
    if (field === 'width') { const h = root.querySelector('[data-ls-field="height"]'); if (h) h.value = d.heightText; }
    if (field === 'height') { const w = root.querySelector('[data-ls-field="width"]'); if (w) w.value = d.widthText; }
    const bar = root.querySelector('.ls-bar'); if (!bar) return;
    const probs = problems(d), status = bar.querySelector('.ls-q'), save = bar.querySelector('[data-ls="save"]');
    status.className = 'ls-q ' + (probs.length ? 'warn' : 'ok'); status.textContent = probs.length ? probs[0] + (probs.length > 1 ? ` (+${probs.length - 1})` : '') : 'Tudo certo para salvar.';
    if (save) save.disabled = !!probs.length || !!state.busy;
  }
  function refreshPosBar() {
    const bar = document.querySelector('#lsRoot .ls-bar'); if (!bar) return;
    const status = bar.querySelector('.ls-q'), save = bar.querySelector('[data-ls="savepos"]'), dirty = posDirty();
    status.className = 'ls-q ' + (dirty ? 'warn' : 'ok'); status.textContent = dirty ? 'Alterações não salvas nas posições.' : 'Posições salvas.';
    if (save) save.disabled = !dirty || !!state.busy;
  }
  function guardPositions(next) {
    if (!posDirty()) return next();
    state.confirm = { title: 'Sair sem salvar as posições?', text: 'As mudanças nas posições desta peça vão se perder.', action: 'Sair sem salvar', run: async () => { openPosModel(state.pos.modelId); next(); } };
    drawConfirm();
  }
  function switchTab(tab) {
    if (tab === state.tab) return;
    if (state.tab === 'positions') return guardPositions(() => { state.tab = tab; draw(); });
    state.tab = tab; draw();
  }

  async function pickFile(file) {
    const d = state.draft;
    state.busy = 'Abrindo a arte…'; draw();
    try {
      const art = await readArt(file);
      if (d.art?.previewUrl) URL.revokeObjectURL(d.art.previewUrl);
      d.art = art;
      if (!d.name.trim()) d.name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80);
      const keep = widthOf(d);
      if (keep) d.heightText = cmText(keep * art.height / art.width);
      else if (art.fileDpi) { const wcm = art.width / art.fileDpi * 2.54; if (wcm >= 0.5 && wcm <= 60) { d.widthText = cmText(wcm); d.heightText = cmText(wcm * art.height / art.width); } }
      toast(art.trimmed ? 'Arte aberta. A sobra vazia foi cortada.' : 'Arte aberta.', 'ok');
    } catch (error) { toast(error.message, 'err'); }
    state.busy = ''; draw();
  }

  async function action(name) {
    if (name === 'reload') return load();
    if (name === 'new') { state.draft = newDraft(); state.mode = 'edit'; draw(); window.scrollTo(0, 0); return; }
    if (name === 'cancel') { if (state.draft?.art?.previewUrl) URL.revokeObjectURL(state.draft.art.previewUrl); state.draft = null; state.mode = 'list'; draw(); return; }
    if (name === 'delete') { state.confirm = { title: `Excluir a estampa ${state.draft.name}?`, text: 'Ela some do site e do PDV. Pedidos já feitos continuam com a arte (ela fica na biblioteca do 019).', action: 'Excluir', run: remove }; drawConfirm(); return; }
    if (name === 'save') return save();
    if (name === 'savepos') return savePositions();
  }
  async function remove() {
    state.busy = 'Excluindo…'; draw();
    try { state.data = normalize(await rpc('zero19_studio_delete_print', { p_print_id: state.draft.id })); state.draft = null; state.mode = 'list'; toast('Estampa excluída.', 'ok'); }
    catch (error) { toast(error.message, 'err'); }
    state.busy = ''; draw();
  }
  function drawConfirm() {
    document.getElementById('lsConfirm')?.remove();
    const c = state.confirm; if (!c) return;
    const box = document.createElement('div'); box.id = 'lsConfirm'; box.className = 'ls-modal-back';
    box.innerHTML = `<div class="ls-modal" role="alertdialog" aria-modal="true" aria-labelledby="lsConfirmTitle"><h2 id="lsConfirmTitle">${esc(c.title)}</h2><p>${esc(c.text)}</p><div><button class="btn" type="button" data-c="no">Voltar</button><button class="btn danger" type="button" data-c="yes">${esc(c.action)}</button></div></div>`;
    document.body.appendChild(box);
    box.querySelector('[data-c="no"]').onclick = () => { state.confirm = null; box.remove(); };
    box.querySelector('[data-c="yes"]').onclick = () => { const run = c.run; state.confirm = null; box.remove(); void run(); };
  }

  async function save() {
    const d = state.draft, probs = problems(d);
    if (probs.length) return toast(probs[0], 'err');
    const owner = state.data.owner_id, tenant = state.data.tenant_id, w = widthOf(d);
    try {
      let assetId = d.asset_id, previewPath = d.preview_path, previewUrl = d.preview_url;
      if (d.art) {
        state.busy = 'Preparando a arte…'; draw();
        const file = await printFile(d.art, w), ext = (d.art.file.name.match(/\.(png|jpe?g|webp)$/i)?.[1] || (d.art.file.type.split('/')[1] || 'png')).toLowerCase().replace('jpeg', 'jpg');
        const base = `${owner}/loja-estampas/${d.id}/`, original = `${base}original.${ext}`, processed = `${base}print-${rand8()}.png`;
        state.busy = 'Enviando a arte…'; draw();
        const up1 = await supabase.storage.from('z19p-assets').upload(original, d.art.file, { contentType: d.art.file.type || 'image/png', upsert: true });
        if (up1.error) throw new Error('A arte não subiu: ' + up1.error.message);
        const up2 = await supabase.storage.from('z19p-assets').upload(processed, file.blob, { contentType: 'image/png', upsert: false });
        if (up2.error) throw new Error('O arquivo de impressão não subiu: ' + up2.error.message);
        assetId = await rpc('zero19_studio_create_asset', { p_print_id: d.id, p_name: d.name.trim(), p_original_path: original, p_processed_path: processed, p_width_px: file.width, p_height_px: file.height,
          p_width_cm: Math.round(w * 100) / 100, p_height_cm: Math.round(w * file.height / file.width * 100) / 100, p_source_dpi: Math.round(d.art.width / (w / 2.54)) });
        previewPath = `${tenant}/studio/prints/${d.id}-${rand8()}.png`;
        const up3 = await supabase.storage.from('product_images').upload(previewPath, d.art.previewBlob, { contentType: 'image/png', upsert: false, cacheControl: '31536000' });
        if (up3.error) throw new Error('A prévia não subiu: ' + up3.error.message);
        previewUrl = supabase.storage.from('product_images').getPublicUrl(previewPath).data.publicUrl;
        d.asset_id = assetId; d.preview_path = previewPath; d.preview_url = previewUrl; d.assetW = file.width; d.assetH = file.height;
        URL.revokeObjectURL(d.art.previewUrl); d.art = null;
      }
      state.busy = 'Salvando…'; draw();
      const ratio = d.assetW / d.assetH;
      const placements = Object.entries(d.pieces).flatMap(([modelId, entry]) => [...entry.positions].map(positionId => ({ model_id: modelId, position_id: positionId,
        width_cm: entry.widthText ? Math.round(parseCm(entry.widthText) * 100) / 100 : null })));
      const body = { id: d.id, asset_id: assetId, name: d.name.trim(), width_cm: Math.round(w * 100) / 100, height_cm: Math.round(w / ratio * 100) / 100, price: priceParse(d.priceText), active: d.active,
        preview_url: previewUrl, preview_path: previewPath, placements, category: d.category.trim(), subcategory: d.subcategory.trim() };
      state.data = normalize(await rpc('zero19_studio_save_print', { p_print: body }));
      toast(d.active ? 'Estampa salva e aparecendo no site e no PDV.' : 'Estampa salva (desligada).', 'ok');
      const fresh = state.data.prints.find(p => p.id === d.id), open = d.open;
      state.draft = fresh ? draftFrom(fresh) : null; if (!fresh) state.mode = 'list';
      if (state.draft) state.draft.open = open;
    } catch (error) { toast(error.message, 'err'); }
    state.busy = ''; draw();
  }

  return { render };
}
