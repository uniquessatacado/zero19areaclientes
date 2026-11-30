// Estampas da loja · Monte sua peça (30/11 (2), regra no AGENTS.md; dono: "a estampa posso subir como subimos no 019 e escolher
// tamanho, preço da estampa, e posicionar na camisa: escolher posição já salva ou mover ela e salvar").
// Subir: corta a sobra vazia (alfa ≥ 8, até 2 px de borda suave); na medida escolhida, arte com 300 DPI ou mais sai com os
// pixels EXATOS do arquivo (DPI exato gravado); abaixo de 300 DPI é ampliada para 300 DPI (avisa que pode perder nitidez).
// A arte vira uma arte normal da biblioteca ZERO19 (pasta "Estampas da loja", perfil de impressão pronto): ao vender vai direto
// para Aguardando produção. Cada modelo (camiseta, bermuda…) tem UMA posição para a estampa: posição salva do modelo ou
// posição própria arrastada (sempre o MEIO da estampa, em cm a partir da referência), largura própria e cores liberadas.
// Desenho da peça = loja-estampas/studio-core.js (o mesmo do site e do PDV, copiado do NovoVenduss).
import { decodeImage } from '../vetor/engine/browser.js?v=2.17.105';
import { readPngInfo } from '../vetor/engine/png.js?v=2.17.105';
import { createPngWriter } from '../png-split.js?v=2.17.105';
import { renderStudioScene, photoFor, printRect, pxToCm, cmText, parseCm, formatCm, wearerSide, newId } from './studio-core.js?v=2.17.105';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = value => (Number(value) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const priceParse = text => { const t = String(text || '').trim().replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); if (!/^\d+(\.\d{1,2})?$/.test(t)) return null; const v = Number(t); return v >= 0 && v <= 9999 ? v : null; };
const rand8 = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');
const MAX_PIXELS = 60_000_000, VISIBLE = 8, PAD = 2;
const qualityOf = dpi => dpi >= 300 ? ['Ótima', 'ok'] : dpi >= 200 ? ['Boa', 'mid'] : dpi >= 150 ? ['Regular', 'warn'] : ['Baixa', 'bad'];

export function createStorePrintsPage(ctx) {
  const { app, shell, bindCommon, toast, supabase } = ctx;
  let state = { loading: true, error: '', data: null, mode: 'list', search: '', draft: null, busy: '', confirm: null };
  const renders = new Map(); // modelId → pedido de desenho (só o último vale)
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

  // ——— estado da edição ———
  const models = () => state.data?.models || [];
  const ratioOf = d => d.art ? d.art.width / d.art.height : d.assetW && d.assetH ? d.assetW / d.assetH : 0;
  const widthOf = d => { const v = parseCm(d.widthText); return Number.isFinite(v) && v > 0 ? v : null; };
  // Pixels de largura do arquivo de impressão na medida da estampa (para saber o DPI em outra largura).
  const printPxWidth = d => { const w = widthOf(d); if (d.art) { if (!w) return d.art.width; return d.art.width / (w / 2.54) >= 300 ? d.art.width : Math.round(w / 2.54 * 300); } return d.assetW || 0; };
  const dpiAt = (d, widthCm) => widthCm > 0 ? printPxWidth(d) / (widthCm / 2.54) : 0;

  function newDraft() {
    return { id: newId(), isNew: true, name: '', priceText: '', widthText: '', heightText: '', active: true, asset_id: null, preview_url: '', preview_path: '', art: null, assetW: 0, assetH: 0, placements: {}, open: '' };
  }
  function draftFrom(print) {
    const placements = {};
    for (const p of print.placements || []) placements[p.model_id] = { model_id: p.model_id, view_code: p.view_code, position_id: p.position_id, x_cm: p.x_cm === null ? null : Number(p.x_cm), y_cm: p.y_cm === null ? null : Number(p.y_cm),
      widthText: p.width_cm ? cmText(Number(p.width_cm)) : '', label: p.label || '', all_colors: p.all_colors !== false, color_ids: new Set(p.color_ids || []), previewColor: '' };
    return { id: print.id, isNew: false, name: print.name, priceText: String(print.price.toFixed(2)).replace('.', ','), widthText: cmText(print.width_cm), heightText: cmText(print.height_cm),
      active: print.active, asset_id: print.asset_id, preview_url: print.preview_url, preview_path: print.preview_path, art: null, assetW: Number(print.asset?.width) || 0, assetH: Number(print.asset?.height) || 0,
      placements, open: Object.keys(placements)[0] || '' };
  }
  const placementPoint = (model, p) => { if (p.position_id) { const pos = model.positions.find(o => o.id === p.position_id); if (pos) return { x: pos.x_cm, y: pos.y_cm, view: pos.view_code, label: pos.name }; } return { x: Number(p.x_cm) || 0, y: Number(p.y_cm) || 0, view: p.view_code, label: p.label }; };
  const placementWidth = (d, p) => { const v = parseCm(p.widthText); return Number.isFinite(v) && v > 0 ? v : widthOf(d); };

  // ——— problemas antes de salvar ———
  function problems(d) {
    const out = [];
    if (!d.art && !d.asset_id) out.push('Escolha a arte da estampa.');
    if (!d.name.trim()) out.push('Dê um nome para a estampa.');
    const w = widthOf(d), h = parseCm(d.heightText);
    if (!w || !(w >= 0.5 && w <= 60)) out.push('Informe a largura (0,5 a 60 cm).');
    else if (!(h >= 0.5 && h <= 100)) out.push('A altura passa de 100 cm. Diminua a largura.');
    else if (!d.art && dpiAt(d, w) < 290) out.push(`Nessa largura a arte fica com ${Math.round(dpiAt(d, w))} DPI. Diminua para até ${cmText(maxWidth(d))} cm ou troque a arte.`);
    if (priceParse(d.priceText) === null) out.push('Informe o preço da estampa (ex.: 15,00).');
    for (const [modelId, p] of Object.entries(d.placements)) {
      const model = models().find(m => m.id === modelId);
      if (!model) continue;
      if (!p.position_id && !String(p.label || '').trim()) out.push(`${model.name}: dê um nome para a posição arrastada.`);
      if (!p.position_id && (p.x_cm === null || p.y_cm === null)) out.push(`${model.name}: escolha a posição.`);
      const pw = placementWidth(d, p);
      if (p.widthText && !(pw >= 0.5 && pw <= 60)) out.push(`${model.name}: a largura vai de 0,5 a 60 cm.`);
      else if (pw && dpiAt(d, pw) < 290) out.push(`${model.name}: nessa largura a arte fica com ${Math.round(dpiAt(d, pw))} DPI (até ${cmText(maxWidth(d))} cm).`);
      if (!p.all_colors && !p.color_ids.size) out.push(`${model.name}: escolha pelo menos uma cor (ou Todas as cores).`);
    }
    if (d.active && !Object.keys(d.placements).length) out.push('Escolha pelo menos um modelo onde a estampa vai (ou desligue "Mostrar no site").');
    return out;
  }
  const maxWidth = d => Math.floor(printPxWidth(d) / 300 * 2.54 * 10) / 10;

  // ——— desenho ———
  function draw() {
    const root = document.getElementById('lsRoot');
    if (!root) return;
    root.innerHTML = state.mode === 'edit' && state.draft ? editHTML(state.draft) : listHTML();
    bind(root);
    if (state.mode === 'edit' && state.draft) for (const modelId of Object.keys(state.draft.placements)) if (state.draft.open === modelId) void paint(modelId);
    if (state.confirm) drawConfirm();
  }
  function listHTML() {
    const head = '<section class="ls-hero"><div><div class="eyebrow">MONTE SUA PEÇA · SITE E PDV</div><h1>Estampas da loja</h1><p>Suba a estampa, escolha a medida e o preço e posicione em cada peça. O cliente monta a peça no site e no PDV; ao vender, a estampa vai pronta para Aguardando produção.</p></div><button class="btn primary" type="button" data-ls="new">＋ Nova estampa</button></section>';
    if (state.loading) return head + '<p class="ls-note">Carregando…</p>';
    if (state.error) return head + `<p class="ls-alert">${esc(state.error)} <button class="btn small" type="button" data-ls="reload">Tentar de novo</button></p>`;
    const prints = state.data.prints, term = state.search.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const shown = prints.filter(p => !term || p.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').includes(term));
    const noModels = !models().length ? '<p class="ls-alert">Ainda não há peças cadastradas. Cadastre no painel da loja: menu <b>Monte sua peça · modelos</b> (cores, fotos com a medida e posições).</p>' : '';
    const search = prints.length ? `<input class="ls-search" type="search" placeholder="Buscar estampa pelo nome" value="${esc(state.search)}" data-ls-search aria-label="Buscar estampa">` : '';
    const cards = shown.map(p => `<button class="ls-card" type="button" data-ls-open="${p.id}">
      <span class="ls-thumb"><img src="${esc(p.preview_url)}" alt="" loading="lazy"></span>
      <span class="ls-card-body"><b>${esc(p.name)}</b><small>${esc(cmText(p.width_cm))} × ${esc(cmText(p.height_cm))} cm · ${esc(money(p.price))}</small>
      <small>${p.placements.length ? p.placements.map(pl => esc(models().find(m => m.id === pl.model_id)?.name || 'Modelo')).join(' · ') : 'Sem peça escolhida'}</small>
      <i class="ls-chip ${p.active ? 'ok' : 'off'}">${p.active ? 'No site e no PDV' : 'Desligada'}</i></span></button>`).join('');
    const empty = !prints.length ? '<p class="ls-note">Nenhuma estampa ainda. Toque em "Nova estampa".</p>' : !shown.length ? '<p class="ls-note">Nenhuma estampa com esse nome.</p>' : '';
    return head + noModels + search + `<div class="ls-grid">${cards}</div>` + empty;
  }

  function editHTML(d) {
    const w = widthOf(d), probs = problems(d), ratio = ratioOf(d);
    const artImg = d.art ? d.art.previewUrl : d.preview_url;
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
      <div class="ls-row ls-3"><label>Largura (cm)<input value="${esc(d.widthText)}" inputmode="decimal" data-ls-field="width" placeholder="ex.: 9"></label>
        <label>Altura (cm)<input value="${esc(d.heightText)}" inputmode="decimal" data-ls-field="height" ${ratio ? '' : 'disabled'} placeholder="acompanha"></label>
        <label>Preço da estampa (R$)<input value="${esc(d.priceText)}" inputmode="decimal" data-ls-field="price" placeholder="ex.: 15,00"></label></div>
      <p class="ls-note">Digite a largura ou a altura: a outra acompanha a proporção da arte. O preço soma com o da peça.</p>${quality}
    </section>`;
    const modelRows = models().map(model => placementHTML(d, model)).join('') || '<p class="ls-alert">Cadastre as peças no painel da loja: menu <b>Monte sua peça · modelos</b>.</p>';
    const placeBlock = `<section class="ls-box"><h2><i>3</i>Em quais peças e onde</h2><p class="ls-note">Cada peça tem um lugar para esta estampa: escolha uma posição salva ou arraste na foto. O ponto é sempre o meio da estampa.</p>${modelRows}</section>`;
    const activeBlock = `<section class="ls-box"><h2><i>4</i>Mostrar para o cliente</h2><label class="ls-switch"><input type="checkbox" data-ls-field="active" ${d.active ? 'checked' : ''}><span>${d.active ? 'Aparece no site e no PDV' : 'Desligada (não aparece)'}</span></label></section>`;
    const bar = `<div class="ls-bar">${probs.length ? `<p class="ls-q warn">${esc(probs[0])}${probs.length > 1 ? ` (+${probs.length - 1})` : ''}</p>` : '<p class="ls-q ok">Tudo certo para salvar.</p>'}
      <div class="ls-bar-actions">${d.isNew ? '' : '<button class="btn danger" type="button" data-ls="delete">Excluir</button>'}<button class="btn" type="button" data-ls="cancel">Cancelar</button>
      <button class="btn primary" type="button" data-ls="save" ${probs.length || state.busy ? 'disabled' : ''}>${state.busy ? esc(state.busy) : 'Salvar estampa'}</button></div></div>`;
    return `<section class="ls-hero"><div><div class="eyebrow">ESTAMPAS DA LOJA</div><h1>${d.isNew ? 'Nova estampa' : esc(d.name || 'Estampa')}</h1></div><button class="btn" type="button" data-ls="cancel">← Estampas</button></section>`
      + artBlock + sizeBlock + placeBlock + activeBlock + bar;
  }

  function placementHTML(d, model) {
    const p = d.placements[model.id], on = !!p, open = on && d.open === model.id;
    const colors = model.colors.filter(c => c.active);
    const head = `<div class="ls-model-head"><label class="ls-check"><input type="checkbox" data-ls-model="${model.id}" ${on ? 'checked' : ''}><span><b>${esc(model.name)}</b>${model.active ? '' : ' <i class="ls-chip off">desligado no site</i>'}</span></label>
      ${on ? `<small>${esc(placementPoint(model, p).label || 'Posição própria')} · ${esc(cmText(placementWidth(d, p) || 0))} cm</small><button class="btn small" type="button" data-ls-toggle="${model.id}">${open ? 'Fechar' : 'Ajustar'}</button>` : ''}</div>`;
    if (!open) return `<div class="ls-model">${head}</div>`;
    const point = placementPoint(model, p), views = model.views;
    const chips = views.map(v => {
      const list = model.positions.filter(o => o.view_code === v.code);
      return list.length ? `<div class="ls-pos-group"><span>${esc(v.label)}</span>${list.map(o => `<button type="button" class="ls-pos ${p.position_id === o.id ? 'on' : ''}" data-ls-pos="${model.id}|${o.id}">${esc(o.name)}</button>`).join('')}</div>` : '';
    }).join('');
    const custom = !p.position_id;
    const colorRow = `<div class="ls-colors"><label class="ls-check small"><input type="checkbox" data-ls-allcolors="${model.id}" ${p.all_colors ? 'checked' : ''}><span>Todas as cores</span></label>
      ${p.all_colors ? '' : colors.map(c => `<button type="button" class="ls-swatch ${p.color_ids.has(c.id) ? 'on' : ''}" data-ls-color="${model.id}|${c.id}" aria-pressed="${p.color_ids.has(c.id)}"><i style="background:${esc(c.hex)}"></i>${esc(c.name)}</button>`).join('')}</div>`;
    const allowed = p.all_colors ? colors : colors.filter(c => p.color_ids.has(c.id));
    const previewColor = p.previewColor && allowed.some(c => c.id === p.previewColor) ? p.previewColor : allowed[0]?.id || '';
    const preview = `<div class="ls-preview"><div class="ls-stage" data-ls-stage="${model.id}"><canvas id="lsCanvas-${model.id}"></canvas><svg id="lsSvg-${model.id}"></svg><p class="ls-stage-msg" id="lsMsg-${model.id}"></p></div>
      <div class="ls-mini-colors">${allowed.map(c => `<button type="button" class="ls-dot ${c.id === previewColor ? 'on' : ''}" title="Ver na cor ${esc(c.name)}" aria-label="Ver na cor ${esc(c.name)}" data-ls-preview="${model.id}|${c.id}" style="background:${esc(c.hex)}"></button>`).join('')}</div></div>`;
    const side = wearerSide(point.view, point.x), viewLabel = views.find(v => v.code === point.view)?.label || '', refLabel = (views.find(v => v.code === point.view)?.ref_label || 'referência').toLowerCase();
    const info = `<p class="ls-where"><b>${esc(viewLabel)}</b> · meio da estampa ${Math.abs(point.x) < 0.05 ? 'no meio' : `${esc(formatCm(point.x))} para a ${point.x > 0 ? 'direita' : 'esquerda'} na foto (${esc(side)})`} · <b>${esc(formatCm(point.y))} ${point.y >= 0 ? 'abaixo' : 'acima'}</b> do ${esc(refLabel)}</p>`;
    const nudge = `<div class="ls-nudge" aria-label="Mover 0,5 cm"><button type="button" data-ls-nudge="${model.id}|0|-0.5" aria-label="Subir 0,5 cm">↑</button><button type="button" data-ls-nudge="${model.id}|-0.5|0" aria-label="Para a esquerda 0,5 cm">←</button><button type="button" data-ls-nudge="${model.id}|0|0.5" aria-label="Descer 0,5 cm">↓</button><button type="button" data-ls-nudge="${model.id}|0.5|0" aria-label="Para a direita 0,5 cm">→</button><button type="button" data-ls-nudge="${model.id}|center|0">Centralizar</button></div>`;
    const width = `<label class="ls-inline">Largura nesta peça (cm)<input value="${esc(p.widthText)}" inputmode="decimal" placeholder="${esc(d.widthText || 'igual')}" data-ls-pwidth="${model.id}"></label>`;
    const label = custom ? `<label class="ls-inline">Nome da posição (sai no cupom)<input value="${esc(p.label)}" maxlength="40" data-ls-label="${model.id}" placeholder="ex.: Peito esquerdo · mais alto"></label>` : '';
    return `<div class="ls-model open">${head}<div class="ls-model-body"><div>${chips}<button type="button" class="ls-pos ${custom ? 'on' : ''}" data-ls-custom="${model.id}">✋ Posição própria (arrastar)</button></div>
      <div class="ls-model-grid">${preview}<div class="ls-model-side">${info}${nudge}${label}${width}${colorRow}</div></div></div></div>`;
  }

  // Desenha a peça com a estampa (mesmo desenho do site). Durante o arraste, a estampa segue o dedo por cima.
  async function paint(modelId, { dragging = false } = {}) {
    const d = state.draft, model = models().find(m => m.id === modelId), p = d?.placements[modelId];
    const canvas = document.getElementById('lsCanvas-' + modelId), svg = document.getElementById('lsSvg-' + modelId), msg = document.getElementById('lsMsg-' + modelId);
    if (!d || !model || !p || !canvas || !svg) return;
    const colors = model.colors.filter(c => c.active);
    const allowed = p.all_colors ? colors : colors.filter(c => p.color_ids.has(c.id));
    const colorId = p.previewColor && allowed.some(c => c.id === p.previewColor) ? p.previewColor : allowed[0]?.id || null;
    const color = model.colors.find(c => c.id === colorId), point = placementPoint(model, p), shown = photoFor(model, colorId, point.view);
    if (!shown) { canvas.style.display = 'none'; svg.innerHTML = ''; msg.textContent = 'Esta peça ainda não tem foto com a medida marcada nesta vista. Complete no painel da loja (Monte sua peça · modelos).'; return; }
    canvas.style.display = ''; msg.textContent = '';
    const photo = shown.photo, ratio = ratioOf(d), w = placementWidth(d, p) || 10, h = ratio ? w / ratio : w;
    const url = d.art ? d.art.previewUrl : d.preview_url;
    svg.setAttribute('viewBox', `0 0 ${photo.width} ${photo.height}`);
    canvas.parentElement.style.aspectRatio = `${photo.width} / ${photo.height}`;
    const ticket = {}; renders.set(modelId, ticket);
    const work = document.createElement('canvas');
    await renderStudioScene(work, { photo, tintHex: shown.tint ? color?.hex : null, layers: dragging || !url ? [] : [{ url, xCm: point.x, yCm: point.y, widthCm: w, heightCm: h }] }, 1200).catch(() => null);
    if (renders.get(modelId) !== ticket) return;
    canvas.width = work.width; canvas.height = work.height; canvas.getContext('2d').drawImage(work, 0, 0);
    const r = printRect(photo, point.x, point.y, w, h), unit = Math.max(photo.width, photo.height) / 100;
    svg.innerHTML = `${dragging && url ? `<image href="${esc(url)}" x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" preserveAspectRatio="none" opacity="0.9"/>` : ''}
      <rect class="ls-handle" x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="transparent" stroke="#ea580c" stroke-width="${unit * 0.35}" stroke-dasharray="${unit} ${unit * 0.6}" style="cursor:grab;touch-action:none"/>
      <line x1="${r.cx - unit}" x2="${r.cx + unit}" y1="${r.cy}" y2="${r.cy}" stroke="#ea580c" stroke-width="${unit * 0.3}" pointer-events="none"/><line x1="${r.cx}" x2="${r.cx}" y1="${r.cy - unit}" y2="${r.cy + unit}" stroke="#ea580c" stroke-width="${unit * 0.3}" pointer-events="none"/>`;
    bindDrag(modelId, svg, photo);
  }
  function bindDrag(modelId, svg, photo) {
    const handle = svg.querySelector('.ls-handle');
    if (!handle) return;
    const toPhoto = event => { const m = svg.getScreenCTM(); const pt = svg.createSVGPoint(); pt.x = event.clientX; pt.y = event.clientY; return pt.matrixTransform(m.inverse()); };
    handle.addEventListener('pointerdown', event => {
      event.preventDefault();
      const d = state.draft, model = models().find(m => m.id === modelId), p = d.placements[modelId], start = placementPoint(model, p), at = pxToCm(photo, toPhoto(event));
      const offset = { x: at.x - start.x, y: at.y - start.y };
      toCustom(model, p);
      handle.setPointerCapture(event.pointerId);
      void paint(modelId, { dragging: true }).then(() => {
        const h2 = svg.querySelector('.ls-handle');
        h2?.setPointerCapture?.(event.pointerId);
        const move = e => { const cm = pxToCm(photo, toPhoto(e)); p.x_cm = clampX(cm.x - offset.x); p.y_cm = clampY(cm.y - offset.y); moveOverlay(modelId, photo); };
        const up = () => { h2?.removeEventListener('pointermove', move); h2?.removeEventListener('pointerup', up); h2?.removeEventListener('pointercancel', up); draw(); };
        h2?.addEventListener('pointermove', move); h2?.addEventListener('pointerup', up); h2?.addEventListener('pointercancel', up);
      });
    });
  }
  const clampX = v => Math.max(-80, Math.min(80, Math.round(v * 10) / 10));
  const clampY = v => Math.max(-40, Math.min(160, Math.round(v * 10) / 10));
  function moveOverlay(modelId, photo) {
    const d = state.draft, p = d.placements[modelId], svg = document.getElementById('lsSvg-' + modelId), ratio = ratioOf(d), w = placementWidth(d, p) || 10, h = ratio ? w / ratio : w;
    const r = printRect(photo, p.x_cm, p.y_cm, w, h), unit = Math.max(photo.width, photo.height) / 100;
    const img = svg.querySelector('image'), rect = svg.querySelector('.ls-handle'), [l1, l2] = svg.querySelectorAll('line');
    img?.setAttribute('x', r.x); img?.setAttribute('y', r.y);
    rect?.setAttribute('x', r.x); rect?.setAttribute('y', r.y);
    l1?.setAttribute('x1', r.cx - unit); l1?.setAttribute('x2', r.cx + unit); l1?.setAttribute('y1', r.cy); l1?.setAttribute('y2', r.cy);
    l2?.setAttribute('x1', r.cx); l2?.setAttribute('x2', r.cx); l2?.setAttribute('y1', r.cy - unit); l2?.setAttribute('y2', r.cy + unit);
  }
  // Sair da posição salva: vira posição própria com o mesmo lugar e o nome da salva "(ajustada)".
  function toCustom(model, p) {
    if (!p.position_id) return;
    const pos = model.positions.find(o => o.id === p.position_id);
    p.x_cm = pos ? pos.x_cm : 0; p.y_cm = pos ? pos.y_cm : 10; p.view_code = pos ? pos.view_code : p.view_code;
    p.label = p.label || (pos ? `${pos.name} (ajustada)`.slice(0, 40) : ''); p.position_id = null;
  }

  // ——— eventos ———
  function bind(root) {
    root.querySelectorAll('[data-ls]').forEach(el => el.addEventListener('click', () => action(el.dataset.ls)));
    root.querySelector('[data-ls-search]')?.addEventListener('input', event => { state.search = event.target.value; const pos = event.target.selectionStart; draw(); const input = document.querySelector('[data-ls-search]'); input?.focus(); input?.setSelectionRange(pos, pos); });
    root.querySelectorAll('[data-ls-open]').forEach(el => el.addEventListener('click', () => { const print = state.data.prints.find(p => p.id === el.dataset.lsOpen); if (print) { state.draft = draftFrom(print); state.mode = 'edit'; draw(); window.scrollTo(0, 0); } }));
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
        if (field === 'price') d.priceText = input.value.replace(/[^\d,.]/g, '').slice(0, 9);
        if (field === 'width') { d.widthText = input.value.replace(/[^\d,.]/g, '').slice(0, 6); const v = parseCm(d.widthText); d.heightText = ratio && v > 0 ? cmText(v / ratio) : ''; }
        if (field === 'height') { d.heightText = input.value.replace(/[^\d,.]/g, '').slice(0, 6); const v = parseCm(d.heightText); d.widthText = ratio && v > 0 ? cmText(v * ratio) : ''; }
        refreshSoft(field);
      });
      input.addEventListener('change', () => draw());
    });
    root.querySelectorAll('[data-ls-model]').forEach(input => input.addEventListener('change', () => {
      const model = models().find(m => m.id === input.dataset.lsModel);
      if (input.checked) {
        const first = model.positions[0];
        d.placements[model.id] = { model_id: model.id, view_code: first?.view_code || model.views[0]?.code || 'FRONT', position_id: first?.id || null, x_cm: first ? null : 0, y_cm: first ? null : 10,
          widthText: '', label: first ? '' : 'Centro', all_colors: true, color_ids: new Set(), previewColor: '' };
        d.open = model.id;
      } else { delete d.placements[model.id]; if (d.open === model.id) d.open = ''; }
      draw();
    }));
    root.querySelectorAll('[data-ls-toggle]').forEach(el => el.addEventListener('click', () => { d.open = d.open === el.dataset.lsToggle ? '' : el.dataset.lsToggle; draw(); }));
    root.querySelectorAll('[data-ls-pos]').forEach(el => el.addEventListener('click', () => {
      const [modelId, posId] = el.dataset.lsPos.split('|'), model = models().find(m => m.id === modelId), pos = model.positions.find(o => o.id === posId), p = d.placements[modelId];
      Object.assign(p, { position_id: posId, view_code: pos.view_code, x_cm: null, y_cm: null, label: '' }); draw();
    }));
    root.querySelectorAll('[data-ls-custom]').forEach(el => el.addEventListener('click', () => { const model = models().find(m => m.id === el.dataset.lsCustom); toCustom(model, d.placements[model.id]); draw(); }));
    root.querySelectorAll('[data-ls-nudge]').forEach(el => el.addEventListener('click', () => {
      const [modelId, dx, dy] = el.dataset.lsNudge.split('|'), model = models().find(m => m.id === modelId), p = d.placements[modelId];
      toCustom(model, p);
      if (dx === 'center') p.x_cm = 0; else { p.x_cm = clampX(p.x_cm + Number(dx)); p.y_cm = clampY(p.y_cm + Number(dy)); }
      draw();
    }));
    root.querySelectorAll('[data-ls-label]').forEach(input => input.addEventListener('input', () => { d.placements[input.dataset.lsLabel].label = input.value.slice(0, 40); refreshSoft(); }));
    root.querySelectorAll('[data-ls-pwidth]').forEach(input => { input.addEventListener('input', () => { d.placements[input.dataset.lsPwidth].widthText = input.value.replace(/[^\d,.]/g, '').slice(0, 6); refreshSoft(); }); input.addEventListener('change', () => draw()); });
    root.querySelectorAll('[data-ls-allcolors]').forEach(input => input.addEventListener('change', () => { const p = d.placements[input.dataset.lsAllcolors]; p.all_colors = input.checked; if (!input.checked && !p.color_ids.size) { const model = models().find(m => m.id === p.model_id); model.colors.filter(c => c.active).forEach(c => p.color_ids.add(c.id)); } draw(); }));
    root.querySelectorAll('[data-ls-color]').forEach(el => el.addEventListener('click', () => { const [modelId, colorId] = el.dataset.lsColor.split('|'), p = d.placements[modelId]; if (p.color_ids.has(colorId)) p.color_ids.delete(colorId); else { p.color_ids.add(colorId); p.previewColor = colorId; } draw(); }));
    root.querySelectorAll('[data-ls-preview]').forEach(el => el.addEventListener('click', () => { const [modelId, colorId] = el.dataset.lsPreview.split('|'); d.placements[modelId].previewColor = colorId; draw(); }));
  }
  // Atualiza só a barra de baixo e os campos dependentes enquanto digita (sem perder o foco).
  function refreshSoft(field) {
    const d = state.draft, root = document.getElementById('lsRoot');
    if (field === 'width') { const h = root.querySelector('[data-ls-field="height"]'); if (h) h.value = d.heightText; }
    if (field === 'height') { const w = root.querySelector('[data-ls-field="width"]'); if (w) w.value = d.widthText; }
    const bar = root.querySelector('.ls-bar'); if (!bar) return;
    const probs = problems(d), status = bar.querySelector('.ls-q'), save = bar.querySelector('[data-ls="save"]');
    status.className = 'ls-q ' + (probs.length ? 'warn' : 'ok'); status.textContent = probs.length ? probs[0] + (probs.length > 1 ? ` (+${probs.length - 1})` : '') : 'Tudo certo para salvar.';
    if (save) save.disabled = !!probs.length || !!state.busy;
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
        const up1 = await supabase.storage.from('z19p-private').upload(original, d.art.file, { contentType: d.art.file.type || 'image/png', upsert: true });
        if (up1.error) throw new Error('A arte não subiu: ' + up1.error.message);
        const up2 = await supabase.storage.from('z19p-private').upload(processed, file.blob, { contentType: 'image/png', upsert: false });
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
      const body = { id: d.id, asset_id: assetId, name: d.name.trim(), width_cm: Math.round(w * 100) / 100, height_cm: Math.round(w / ratio * 100) / 100, price: priceParse(d.priceText), active: d.active,
        preview_url: previewUrl, preview_path: previewPath,
        placements: Object.values(d.placements).map(p => ({ model_id: p.model_id, view_code: p.view_code, position_id: p.position_id, x_cm: p.position_id ? null : p.x_cm, y_cm: p.position_id ? null : p.y_cm,
          width_cm: p.widthText ? Math.round(parseCm(p.widthText) * 100) / 100 : null, label: p.position_id ? null : String(p.label || '').trim(), all_colors: p.all_colors, color_ids: p.all_colors ? [] : [...p.color_ids] })) };
      state.data = normalize(await rpc('zero19_studio_save_print', { p_print: body }));
      toast(d.active ? 'Estampa salva e aparecendo no site e no PDV.' : 'Estampa salva (desligada).', 'ok');
      const fresh = state.data.prints.find(p => p.id === d.id);
      state.draft = fresh ? draftFrom(fresh) : null; if (!fresh) state.mode = 'list';
      if (state.draft) state.draft.open = d.open;
    } catch (error) { toast(error.message, 'err'); }
    state.busy = ''; draw();
  }

  return { render };
}
