// 2.17.110 · PEDIDOS A PRODUZIR (09/12, dono: "não sei qual é o próximo pedido, qual arte tenho que imprimir, qual pedido está
// faltando arte; preciso de simplicidade que aumente a produção"; "destaque os atrasados e os em dia, por ordem do que tenho que
// fazer; filtro sem arte, com arte; subir a arte ali, mandar para o filme ali; número do pedido, nome do cliente, quanto tempo está
// esperando, o que falta; marcar a arte já impressa (fica pendente só o que não foi impresso); pedido pronto (manda a mensagem,
// posso mandar foto ou não); entregue (manda a mensagem de entregue)"). Respostas: lista na ordem (um cartão por pedido); foto
// opcional; o botão "Aguardando produção" do filme vira este painel (a janela antiga continua em Ferramentas).
// Uma fonte só para tudo: public.zero19_production_board (a mesma ordem da fila de 05/11 e os mesmos números da barra de baixo do
// 019, do painel, do PDV e do QR). Pronto e entregue usam as MESMAS funções da página do QR (zero19_confirm_order_produced e
// zero19_deliver_order): o QR, o Acompanhar meu pedido e os avisos de WhatsApp acompanham sozinhos.
import {pendingThumbUrl} from './film-pending-ui.js?v=2.17.110';

const h = value => String(value ?? '').replace(/[&<>'"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[c]));
const digits = value => String(value ?? '').replace(/\D/g, '');
const fold = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const SP = 'America/Sao_Paulo';
export const BOARD_CHANGED_EVENT = 'z19-board-changed';

// Filtros (ordem e liga/desliga vêm da configuração do modo foco; a lista completa fica aqui).
export const BOARD_FILTERS = [
  {key: 'all', label: 'Todos', icon: '📋'},
  {key: 'overdue', label: 'Atrasados', icon: '⚠', tone: 'red'},
  {key: 'today', label: 'Para hoje', icon: '⏰', tone: 'orange'},
  {key: 'art', label: 'Falta arte', icon: '🎨', tone: 'amber'},
  {key: 'develop', label: 'Desenvolver arte', icon: '✏️', tone: 'amber'},
  {key: 'font', label: 'Falta fonte', icon: '🔤', tone: 'amber'},
  {key: 'print', label: 'Imprimir', icon: '🖨', tone: 'blue'},
  {key: 'printed', label: 'Impressos · prensar', icon: '🔥', tone: 'violet'},
  {key: 'ready_pickup', label: 'Prontos · retirar', icon: '📦', tone: 'green'},
  {key: 'ready_ship', label: 'Prontos · enviar', icon: '🚚', tone: 'sky'},
  {key: 'release', label: 'Aguardando liberação', icon: '⏳', tone: 'slate'},
];
export const DEFAULT_BOARD_FILTERS = ['all', 'overdue', 'today', 'art', 'develop', 'font', 'print', 'printed', 'ready_pickup', 'ready_ship', 'release'];

const ART_SOURCE = {DEVELOP: 'Desenvolver a arte', WHATSAPP: 'Arte no WhatsApp', WILL_SEND: 'Cliente vai mandar', UPLOAD: 'Arquivo enviado no PDV', EXISTING: 'Já está no 019', NOTE: 'Escrito pelo vendedor'};
const ITEM_STATE = {
  awaiting_art: {group: 'art', label: 'SEM ARTE', tone: 'red'},
  art_received: {group: 'art', label: 'ARTE CHEGOU · ORGANIZAR', tone: 'amber'},
  awaiting_halftone: {group: 'art', label: 'FALTA HALFTONE', tone: 'amber'},
  awaiting_font: {group: 'art', label: 'FALTA FONTE', tone: 'amber'},
  ready_production: {group: 'print', label: 'PRONTA P/ IMPRIMIR', tone: 'blue'},
  production: {group: 'printed', label: 'IMPRESSA · PRENSAR', tone: 'violet'},
  ready_pickup: {group: 'ready', label: 'PRONTA', tone: 'green'},
  awaiting_release: {group: 'release', label: 'AGUARDANDO LIBERAÇÃO', tone: 'slate'},
};
const QR_STAGE = {GARMENT_SEPARATED: 'Camisa separada', SEPARATED: 'Camisa + estampa separadas', PRESSING: 'Prensando agora', READY: 'Pronto'};

function spParts(date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('pt-BR', {timeZone: SP, weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(date).map(p => [p.type, p.value]));
  return {weekday: String(parts.weekday || '').replace('.', ''), day: parts.day, month: parts.month, time: parts.hour + ':' + parts.minute};
}
const spDay = date => new Intl.DateTimeFormat('en-CA', {timeZone: SP}).format(date);
function whenLabel(value) {
  const date = new Date(value); if (!Number.isFinite(date.getTime())) return '';
  const now = new Date(), today = spDay(now), tomorrow = spDay(new Date(now.getTime() + 86400000)), day = spDay(date), p = spParts(date);
  if (day === today) return 'hoje ' + p.time;
  if (day === tomorrow) return 'amanhã ' + p.time;
  return p.weekday + ' ' + p.day + '/' + p.month + ' ' + p.time;
}
function agoLabel(value) {
  const ms = Date.now() - new Date(value).getTime(); if (!Number.isFinite(ms)) return '';
  const minutes = Math.max(0, Math.floor(ms / 60000)), hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
  if (days >= 1) return days + (days === 1 ? ' dia' : ' dias');
  if (hours >= 1) return hours + ' h';
  return Math.max(1, minutes) + ' min';
}
function phoneLabel(value) {
  let d = digits(value); if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : String(value || '');
}
function waLink(phone, name, number) {
  let d = digits(phone); if (!d) return '';
  if (d.length === 10 || d.length === 11) d = '55' + d;
  const hour = Number(new Intl.DateTimeFormat('pt-BR', {timeZone: SP, hour: '2-digit', hourCycle: 'h23'}).format(new Date()));
  const hello = hour >= 5 && hour < 12 ? 'Bom dia' : hour < 18 && hour >= 12 ? 'Boa tarde' : 'Boa noite';
  const first = String(name || '').trim().split(/\s+/)[0] || '';
  return 'https://wa.me/' + d + '?text=' + encodeURIComponent(`${hello}${first ? ', ' + first : ''}! Aqui é da ZERO19, sobre o seu pedido #${number}.`);
}
function sizeLabel(item) {
  const w = Number(item.width_cm), hgt = Number(item.height_cm);
  if (w > 0 && hgt > 0) return `${fmtCm(w)} × ${fmtCm(hgt)} cm`;
  if (w > 0) return `${fmtCm(w)} cm de largura`;
  if (hgt > 0) return `${fmtCm(hgt)} cm de altura`;
  return '';
}
const fmtCm = value => Number(value).toLocaleString('pt-BR', {maximumFractionDigits: 1});

/** Em que filtro o pedido entra (os mesmos critérios dos números do banco). */
export function boardOrderMatches(order, key) {
  const c = order.counts || {};
  switch (key) {
    case 'all': return !(c.release > 0);
    case 'overdue': return Boolean(order.overdue);
    case 'today': return Boolean(order.producing && order.due_today && !order.overdue);
    case 'art': return c.art > 0 && !(c.release > 0);
    case 'develop': return c.develop > 0 && !(c.release > 0);
    case 'font': return c.font > 0 && !(c.release > 0);
    case 'print': return c.print > 0 && !(c.release > 0);
    case 'printed': return c.printed > 0 && !c.art && !c.print && !(c.release > 0);
    case 'ready_pickup': return Boolean(order.ready && order.pickup);
    case 'ready_ship': return Boolean(order.ready && !order.pickup);
    case 'release': return c.release > 0;
    default: return true;
  }
}

/** O que falta, em poucas palavras. */
export function boardMissingLabel(order) {
  const c = order.counts || {}, out = [];
  if (c.release) return 'Aguardando pagamento ou liberação · não produzir ainda';
  if (c.art) out.push(`${c.art} sem arte${c.font ? ` (${c.font} fonte)` : ''}`);
  if (c.print) out.push(`${c.print} para imprimir`);
  if (c.printed) out.push(`${c.printed} impressa${c.printed === 1 ? '' : 's'} · prensar`);
  if (!out.length && order.ready) return order.pickup ? 'Pronto · aguardando o cliente retirar' : 'Pronto · falta gerar a etiqueta e enviar';
  return out.join(' · ');
}

/** Prazo: rótulo, data e cor. */
export function boardDeadline(order) {
  if (order.ready) {
    const at = order.progress?.times?.ready_at;
    return {tone: 'ready', title: order.pickup ? 'PRONTO · RETIRADA' : 'PRONTO · ENVIO', when: at ? 'desde ' + whenLabel(at) : 'pronto', detail: ''};
  }
  const kind = order.deadline_kind, due = order.due_at ? new Date(order.due_at) : null;
  const base = kind === 'PICKUP' ? 'RETIRADA' : kind === 'MANUAL' ? 'PRAZO ALTERADO' : kind === 'SEND_UNKNOWN' ? 'ENVIO' : 'ENVIAR ATÉ';
  if (!due || !Number.isFinite(due.getTime())) return {tone: 'none', title: base, when: 'sem prazo', detail: ''};
  const today = spDay(new Date()), tomorrow = spDay(new Date(Date.now() + 86400000)), day = spDay(due);
  const tone = order.overdue || due.getTime() < Date.now() ? 'late' : day === today ? 'today' : day === tomorrow ? 'soon' : 'ok';
  // Envio que já passou do último dia de postar (fila: SEND_LATE): atrasado, postar hoje.
  const title = kind === 'SEND_LATE' ? 'ATRASADO · ENVIAR HOJE' : tone === 'late' ? 'ATRASADO · ' + base : base;
  const detail = kind !== 'PICKUP' && order.freight_name ? order.freight_name + (order.customer_date ? ' · cliente espera ' + order.customer_date.split('-').reverse().slice(0, 2).join('/') : '') : '';
  return {tone, title, when: kind === 'SEND_LATE' ? 'postar ' + whenLabel(due) : whenLabel(due) + (tone === 'late' ? ' · há ' + agoLabel(due) : ''), detail};
}

function itemTitle(item) {
  if (/NAME_NUMBER|PHRASE/i.test(item.kind || '')) {
    const text = [item.top_text, item.number].filter(Boolean).join(' · ') || item.text_value || 'Nome e número';
    return 'Nome e número · ' + text;
  }
  const where = item.position || (item.without_application ? 'Só a arte (DTF)' : 'Estampa');
  const size = sizeLabel(item);
  return where + (size ? ' · ' + size : '');
}
function itemSub(item) {
  const parts = [];
  parts.push(item.quantity + (item.quantity === 1 ? ' camisa' : ' camisas'));
  if (item.without_application) parts[0] = item.quantity + (item.quantity === 1 ? ' arte' : ' artes') + ' (não prensar)';
  else if (String(item.garment_origin || '').toUpperCase() === 'CUSTOMER') parts.push('camisa do cliente');
  if (item.garment) parts.push(item.garment);
  if (item.font_name && /NAME_NUMBER|PHRASE/i.test(item.kind || '')) parts.push('fonte ' + item.font_name);
  return parts.join(' · ');
}

export function createProductionBoard(ctx) {
  const {supabase, nav, toast} = ctx;
  let data = null, loading = null, lastError = '', filter = 'all', query = '', expanded = new Set();
  const picks = new Map(); // order_id -> Set(item ids)
  let renderTarget = null, panelEl = null, refreshTimer = null, thumbObserver = null, thumbActive = 0;
  const thumbQueue = [];

  const filtersOn = () => {
    const configured = ctx.focusConfig?.()?.board?.filters;
    const list = Array.isArray(configured) && configured.length ? configured.filter(entry => entry.on !== false).map(entry => entry.key) : DEFAULT_BOARD_FILTERS;
    return list.map(key => BOARD_FILTERS.find(f => f.key === key)).filter(Boolean);
  };

  async function load(force = false) {
    if (loading && !force) return loading;
    loading = (async () => {
      const {data: result, error} = await supabase.rpc('zero19_production_board', {p_counts_only: false});
      if (error) {
        lastError = /zero19_production_board|PGRST202|does not exist/i.test(error.message || '') ? 'A atualização do banco desta página ainda não foi aplicada.' : (error.message || 'Falha de conexão.');
        throw error;
      }
      data = result || {orders: [], counts: {}};
      lastError = '';
      window.dispatchEvent(new CustomEvent('z19-board-counts', {detail: data.counts || {}}));
      return data;
    })();
    try { return await loading; } finally { loading = null; }
  }
  function changed() { window.dispatchEvent(new CustomEvent(BOARD_CHANGED_EVENT)); }

  function visibleOrders() {
    if (!data) return [];
    const q = fold(query.trim()), qd = digits(query);
    return (data.orders || []).filter(order => boardOrderMatches(order, filter)).filter(order => {
      if (!q) return true;
      if (qd && (String(order.number || '').includes(qd) || digits(order.customer_phone).includes(qd))) return true;
      return fold([order.customer_name, order.number, ...(order.items || []).map(item => [item.position, item.text_value, item.top_text, item.asset_name].join(' '))].join(' ')).includes(q);
    });
  }

  function filterChips(compact) {
    const counts = data?.counts || {};
    const countFor = key => key === 'all' ? (data?.orders || []).filter(order => boardOrderMatches(order, 'all')).length : (counts[key] ?? 0);
    return '<div class="pb-filters" role="tablist" aria-label="Filtros">' + filtersOn().map(f => {
      const n = countFor(f.key);
      if (compact && f.key !== 'all' && !n && filter !== f.key) return '';
      return `<button type="button" role="tab" class="pb-filter tone-${f.tone || 'dark'}${filter === f.key ? ' is-on' : ''}${n ? '' : ' is-zero'}" data-pb-filter="${f.key}" aria-selected="${filter === f.key}"><span>${f.icon} ${h(f.label)}</span><b>${n}</b></button>`;
    }).join('') + '</div>';
  }

  function itemRow(order, item) {
    const state = ITEM_STATE[item.stage] || {group: 'other', label: item.stage, tone: 'slate'};
    const picked = picks.get(order.order_id)?.has(item.id);
    const selectable = ['art', 'print'].includes(state.group) || (state.group === 'printed' && item.printed_manual);
    const source = item.stage === 'awaiting_art' ? (item.art_note || ART_SOURCE[item.art_source] || '') : '';
    const thumb = item.preview?.path ? `<span class="pb-thumb" data-pb-thumb="${h(item.preview.bucket)}|${h(item.preview.path)}"><i class="pb-thumb-wait"></i></span>`
      : /NAME_NUMBER|PHRASE/i.test(item.kind || '') ? `<span class="pb-thumb pb-thumb-text"><b>${h(item.number || '')}</b><small>${h(item.top_text || '')}</small></span>`
        : `<span class="pb-thumb pb-thumb-empty">${state.group === 'art' ? '🎨<small>sem arte</small>' : '🖼'}</span>`;
    const buttons = [];
    if (item.stage === 'awaiting_art') buttons.push(`<button type="button" class="pb-btn pb-upload" data-pb-upload="${h(item.id)}">⇧ Subir arte</button>`);
    if (item.stage === 'awaiting_font') buttons.push(`<button type="button" class="pb-btn pb-font" data-pb-font="${h(item.id)}">🔤 Escolher fonte</button>`);
    if (item.stage === 'art_received' || item.stage === 'awaiting_halftone') buttons.push(`<button type="button" class="pb-btn" data-pb-open-client="${h(item.workspace_id)}">${item.stage === 'awaiting_halftone' ? 'Fazer halftone' : 'Organizar arte'}</button>`);
    if (item.stage === 'ready_production') buttons.push(`<button type="button" class="pb-btn pb-film" data-pb-film-item="${h(item.id)}">⇢ Filme</button>`);
    if (['awaiting_art', 'art_received', 'awaiting_halftone', 'awaiting_font', 'ready_production'].includes(item.stage)) buttons.push(`<button type="button" class="pb-btn pb-printed" data-pb-printed="${h(item.id)}">✓ Já impressa</button>`);
    if (item.stage === 'production' && item.printed_manual) buttons.push(`<button type="button" class="pb-btn pb-undo" data-pb-unprinted="${h(item.id)}">↶ Desfazer impressa</button>`);
    return `<li class="pb-item g-${state.group}${picked ? ' is-picked' : ''}" data-pb-item="${h(item.id)}">
      ${selectable ? `<label class="pb-check" title="Selecionar esta arte"><input type="checkbox" data-pb-pick="${h(order.order_id)}|${h(item.id)}"${picked ? ' checked' : ''} aria-label="Selecionar ${h(itemTitle(item))}"></label>` : '<span class="pb-check pb-check-off"></span>'}
      ${thumb}
      <div class="pb-info"><b>${h(itemTitle(item))}</b><small>${h(itemSub(item))}</small>${source ? `<em class="pb-source">${h(source)}</em>` : ''}${item.note ? `<em class="pb-note">📝 ${h(item.note)}</em>` : ''}${item.needs_halftone ? '<em class="pb-source">Precisa de halftone</em>' : ''}</div>
      <div class="pb-item-side"><span class="pb-pill tone-${state.tone}">${h(state.label)}</span>${buttons.length ? `<div class="pb-item-buttons">${buttons.join('')}</div>` : ''}</div>
    </li>`;
  }

  function card(order, compact) {
    const due = boardDeadline(order), c = order.counts || {}, items = order.items || [];
    const picked = picks.get(order.order_id) || new Set();
    const printable = items.filter(item => item.stage === 'ready_production');
    const pickedPrintable = items.filter(item => picked.has(item.id) && ['awaiting_art', 'art_received', 'awaiting_halftone', 'awaiting_font', 'ready_production'].includes(item.stage));
    const chips = [];
    chips.push(`<span class="pb-chip ${order.origin === 'PDV' ? 'is-pdv' : order.origin === 'SITE' ? 'is-site' : 'is-venduss'}">${order.origin === 'PDV' ? 'PDV · LOJA' : h(order.origin)}</span>`);
    chips.push(`<span class="pb-chip ${order.pickup ? 'is-pickup' : 'is-ship'}">${order.pickup ? 'Retirada' : 'Envio · ' + h(order.freight_name || order.shipping_method || 'frete')}</span>`);
    if (!order.paid) chips.push(`<span class="pb-chip is-alert">${order.pay_at_pickup ? 'Paga na retirada' : 'NÃO PAGO'}</span>`);
    const qr = QR_STAGE[order.progress?.stage];
    if (qr && !order.ready) chips.push(`<span class="pb-chip is-qr">QR: ${h(qr)}</span>`);
    if (order.held_until) chips.push(`<span class="pb-chip is-hold">Em espera até ${h(whenLabel(order.held_until))}</span>`);
    if (order.progress?.kind?.kind === 'ART_ONLY') chips.push('<span class="pb-chip is-art">Só arte DTF</span>');
    const open = expanded.has(order.order_id) || !compact || items.length <= 3;
    const shown = open ? items : items.slice(0, 3);
    const actions = [];
    if (printable.length) actions.push(`<button type="button" class="pb-act pb-act-film" data-pb-film-order="${h(order.order_id)}">⇢ Mandar ${printable.length === 1 ? 'a arte' : printable.length + ' artes'} para o filme</button>`);
    if (pickedPrintable.length) actions.push(`<button type="button" class="pb-act pb-act-printed" data-pb-printed-picked="${h(order.order_id)}">✓ Marcar ${pickedPrintable.length} como impressa${pickedPrintable.length === 1 ? '' : 's'}</button>`);
    if (c.art && items.some(item => item.stage === 'awaiting_art')) actions.push(`<button type="button" class="pb-act pb-act-upload" data-pb-upload-order="${h(order.order_id)}">⇧ Subir arte do pedido</button>`);
    if (!c.release && !order.ready) actions.push(`<button type="button" class="pb-act pb-act-ready" data-pb-ready="${h(order.order_id)}">✅ Pedido pronto</button>`);
    if (order.pickup && !c.release) actions.push(`<button type="button" class="pb-act pb-act-delivered" data-pb-delivered="${h(order.order_id)}">🤝 Entregue</button>`);
    if (order.customer_phone) actions.push(`<a class="pb-act pb-act-wa" href="${h(waLink(order.customer_phone, order.customer_name, order.number))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`);
    actions.push(`<a class="pb-act pb-act-qr" href="https://venduss.com/producao/pronto/${h(order.order_id)}" target="_blank" rel="noopener noreferrer">Abrir no QR${!order.pickup && order.ready ? ' · etiqueta' : ''}</a>`);
    return `<article class="pb-card due-${due.tone}${order.ready ? ' is-ready' : ''}" data-pb-order="${h(order.order_id)}">
      <header class="pb-head">
        <div class="pb-pos">${order.ready ? '<span>PRONTO</span><b>✓</b>' : order.position ? `<span>Nº</span><b>${order.position}</b>` : '<span>FILA</span><b>–</b>'}</div>
        <div class="pb-who"><div class="pb-num">#${h(order.number)}</div><h3>${h(order.customer_name || 'Cliente')}</h3>${order.customer_phone ? `<small>${h(phoneLabel(order.customer_phone))}</small>` : ''}</div>
        <div class="pb-due"><span>${h(due.title)}</span><b>${h(due.when)}</b>${due.detail ? `<small>${h(due.detail)}</small>` : ''}</div>
      </header>
      <div class="pb-chips">${chips.join('')}<span class="pb-chip is-wait" title="Desde que o pedido foi feito">⏱ esperando ${h(agoLabel(order.created_at))}</span></div>
      <div class="pb-missing"><span>O QUE FALTA</span><b>${h(boardMissingLabel(order))}</b></div>
      <ul class="pb-items">${shown.map(item => itemRow(order, item)).join('')}</ul>
      ${!open ? `<button type="button" class="pb-more" data-pb-expand="${h(order.order_id)}">Ver as ${items.length} artes do pedido</button>` : ''}
      <footer class="pb-actions">${actions.join('')}</footer>
    </article>`;
  }

  function listHtml(compact) {
    if (!data) return lastError ? `<div class="pb-empty is-error"><b>Não foi possível carregar os pedidos.</b><span>${h(lastError)}</span><button type="button" class="pb-btn" data-pb-refresh>Tentar de novo</button></div>` : '<div class="pb-empty"><span class="loading"></span> Organizando os pedidos…</div>';
    const rows = visibleOrders();
    if (!rows.length) return `<div class="pb-empty"><b>${query ? 'Nada encontrado nesta busca.' : 'Nenhum pedido neste filtro.'}</b>${filter !== 'all' ? '<button type="button" class="pb-btn" data-pb-filter="all">Ver todos</button>' : ''}</div>`;
    return rows.map(order => card(order, compact)).join('');
  }

  function headerHtml(compact) {
    const counts = data?.counts || {};
    const updated = data?.now ? new Date(data.now).toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'}) : '';
    return `<div class="pb-top${compact ? ' is-compact' : ''}">
      <div class="pb-title"><div><small>PRODUÇÃO · NA ORDEM DO QUE FAZER</small><h1>${compact ? 'Pedidos a produzir' : '📋 Pedidos a produzir'}</h1></div>
        <div class="pb-summary"><span class="is-red"><b>${counts.overdue ?? '–'}</b> atrasados</span><span class="is-blue"><b>${counts.arts_to_print ?? '–'}</b> artes p/ imprimir</span><span><b>${counts.producing ?? '–'}</b> a produzir</span></div>
        <div class="pb-top-actions"><button type="button" class="pb-btn" data-pb-refresh title="Atualizar agora">⟳ ${updated ? 'Atualizado ' + h(updated) : 'Atualizar'}</button>${compact ? '<button type="button" class="pb-btn pb-close" data-pb-close aria-label="Fechar">✕</button>' : ''}</div></div>
      <label class="pb-search"><span aria-hidden="true">🔎</span><input type="search" data-pb-search placeholder="Buscar nº do pedido, cliente ou WhatsApp" value="${h(query)}" autocomplete="off"></label>
      <div data-pb-filters>${filterChips(compact)}</div>
    </div>`;
  }

  function paint(root, compact) {
    if (!root?.isConnected) return;
    const list = root.querySelector('[data-pb-list]'), filters = root.querySelector('[data-pb-filters]');
    if (filters) filters.innerHTML = filterChips(compact);
    if (list) { const y = list.scrollTop; list.innerHTML = listHtml(compact); list.scrollTop = y; }
    const top = root.querySelector('.pb-top'); if (top) { const fresh = document.createElement('div'); fresh.innerHTML = headerHtml(compact); const freshTop = fresh.firstElementChild; const search = top.querySelector('[data-pb-search]'); const focused = document.activeElement === search; top.querySelector('.pb-summary').replaceWith(freshTop.querySelector('.pb-summary')); top.querySelector('[data-pb-refresh]').replaceWith(freshTop.querySelector('[data-pb-refresh]')); if (focused) search.focus(); }
    bind(root, compact); loadThumbs(root);
  }

  function setBusy(button, busy, text) { if (!button) return; if (busy) { button.dataset.label = button.textContent; button.disabled = true; if (text) button.textContent = text; } else { button.disabled = false; if (button.dataset.label) button.textContent = button.dataset.label; } }
  const orderOf = id => (data?.orders || []).find(order => order.order_id === id);
  const itemOf = id => { for (const order of data?.orders || []) { const item = (order.items || []).find(row => row.id === id); if (item) return {order, item}; } return null; };

  async function refresh(root, compact, {quiet = false} = {}) {
    try { await load(true); } catch (error) { if (!quiet) toast(lastError || 'Não foi possível atualizar.', 'err'); }
    paint(root, compact);
  }

  function bind(root, compact) {
    root.querySelectorAll('[data-pb-filter]').forEach(button => button.onclick = () => { filter = button.dataset.pbFilter; if (!compact) { try { history.replaceState(null, '', '#/producao' + (filter !== 'all' ? '?f=' + filter : '')); } catch { /* ok */ } } paint(root, compact); root.querySelector('[data-pb-list]')?.scrollTo?.({top: 0}); });
    const search = root.querySelector('[data-pb-search]');
    if (search) search.oninput = () => { query = search.value; const list = root.querySelector('[data-pb-list]'); if (list) { list.innerHTML = listHtml(compact); bind(root, compact); loadThumbs(root); } };
    root.querySelectorAll('[data-pb-refresh]').forEach(button => button.onclick = async () => { setBusy(button, true, 'Atualizando…'); await refresh(root, compact); });
    root.querySelectorAll('[data-pb-close]').forEach(button => button.onclick = () => closePanel());
    root.querySelectorAll('[data-pb-expand]').forEach(button => button.onclick = () => { expanded.add(button.dataset.pbExpand); paint(root, compact); });
    root.querySelectorAll('[data-pb-pick]').forEach(input => input.onchange = () => {
      const [orderId, itemId] = input.dataset.pbPick.split('|'); if (!picks.has(orderId)) picks.set(orderId, new Set());
      input.checked ? picks.get(orderId).add(itemId) : picks.get(orderId).delete(itemId); paint(root, compact);
    });
    root.querySelectorAll('[data-pb-upload]').forEach(button => button.onclick = () => startUpload(itemOf(button.dataset.pbUpload)));
    root.querySelectorAll('[data-pb-upload-order]').forEach(button => button.onclick = () => { const order = orderOf(button.dataset.pbUploadOrder); const item = order?.items?.find(row => row.stage === 'awaiting_art'); if (item) startUpload({order, item}); });
    root.querySelectorAll('[data-pb-font]').forEach(button => button.onclick = () => { if (ctx.zero19Orders?.chooseFont) ctx.zero19Orders.chooseFont(button.dataset.pbFont); else nav('/'); });
    root.querySelectorAll('[data-pb-open-client]').forEach(button => button.onclick = () => { if (button.dataset.pbOpenClient) nav('/ambiente/' + encodeURIComponent(button.dataset.pbOpenClient)); });
    root.querySelectorAll('[data-pb-film-item]').forEach(button => button.onclick = () => { const found = itemOf(button.dataset.pbFilmItem); if (found) sendToFilm(found.order, [found.item]); });
    root.querySelectorAll('[data-pb-film-order]').forEach(button => button.onclick = () => { const order = orderOf(button.dataset.pbFilmOrder); if (order) sendToFilm(order, (order.items || []).filter(item => item.stage === 'ready_production'), true); });
    root.querySelectorAll('[data-pb-printed]').forEach(button => button.onclick = () => markPrinted([button.dataset.pbPrinted], false, button, root, compact));
    root.querySelectorAll('[data-pb-unprinted]').forEach(button => button.onclick = () => markPrinted([button.dataset.pbUnprinted], true, button, root, compact));
    root.querySelectorAll('[data-pb-printed-picked]').forEach(button => button.onclick = () => { const order = orderOf(button.dataset.pbPrintedPicked); const ids = [...(picks.get(order?.order_id) || [])].filter(id => order?.items?.some(item => item.id === id && item.stage !== 'production')); markPrinted(ids, false, button, root, compact); });
    root.querySelectorAll('[data-pb-ready]').forEach(button => button.onclick = () => { const order = orderOf(button.dataset.pbReady); if (order) openReady(order, root, compact); });
    root.querySelectorAll('[data-pb-delivered]').forEach(button => button.onclick = () => { const order = orderOf(button.dataset.pbDelivered); if (order) openDelivered(order, root, compact); });
  }

  // Miniaturas leves (240 px), só quando aparecem na tela e 6 por vez.
  function loadThumbs(root) {
    if (!('IntersectionObserver' in window)) { root.querySelectorAll('[data-pb-thumb]').forEach(enqueueThumb); return; }
    thumbObserver?.disconnect();
    thumbObserver = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { thumbObserver.unobserve(entry.target); enqueueThumb(entry.target); } }), {rootMargin: '300px'});
    root.querySelectorAll('[data-pb-thumb]').forEach(node => thumbObserver.observe(node));
  }
  function enqueueThumb(node) { if (node.dataset.pbThumbLoaded) return; node.dataset.pbThumbLoaded = '1'; thumbQueue.push(node); pumpThumbs(); }
  function pumpThumbs() {
    while (thumbActive < 6 && thumbQueue.length) {
      const node = thumbQueue.shift(); if (!node.isConnected) continue;
      const [bucket, ...rest] = node.dataset.pbThumb.split('|'), path = rest.join('|');
      thumbActive++;
      pendingThumbUrl(supabase, {bucket, path}).then(url => {
        if (!node.isConnected || !url) return;
        const img = new Image(); img.alt = 'Arte'; img.decoding = 'async';
        img.onload = () => node.replaceChildren(img); img.onerror = () => { node.innerHTML = '<small>sem prévia</small>'; };
        img.src = url;
      }).catch(() => { if (node.isConnected) node.innerHTML = '<small>sem prévia</small>'; }).finally(() => { thumbActive--; pumpThumbs(); });
    }
  }

  function startUpload(found) {
    if (!found) return;
    const {order, item} = found;
    const width = Number(item.width_cm), height = Number(item.height_cm);
    const measure = width > 0 ? {widthCm: width, sizeAxis: 'width'} : height > 0 ? {heightCm: height, sizeAxis: 'height'} : {};
    try { sessionStorage.setItem('z19-return-to', '/producao'); } catch { /* ok */ }
    closePanel();
    if (item.workspace_id && ctx.startUploadForWorkspace) {
      ctx.startUploadForWorkspace(item.workspace_id, {projectId: item.project_id, workItemId: item.id, personalizationSaleId: item.sale_id, orderId: order.order_id, quick: true, fromFilm: true, ...measure});
    } else if (ctx.zero19Orders?.openGlobalUpload) ctx.zero19Orders.openGlobalUpload(String(order.number || ''), {quick: true, fromFilm: true});
    else toast('Não foi possível abrir o envio da arte.', 'err');
  }

  function sendToFilm(order, items, wholeOrder = false) {
    if (!items.length) return toast('Nenhuma arte deste pedido está pronta para o filme.', 'err');
    const request = {at: Date.now(), projectId: wholeOrder ? (items[0]?.project_id || null) : null,
      items: {workItems: items.map(item => item.id), sales: items.map(item => item.sale_id).filter(Boolean)}};
    if (typeof window.__z19FilmPending === 'function' && document.querySelector('.film-page')) {
      closePanel();
      void window.__z19FilmPending({preselectProject: request.projectId, preselectItems: request.items, autoAdd: true});
      return;
    }
    try { sessionStorage.setItem('z19-board-film', JSON.stringify(request)); } catch { /* ok */ }
    toast('Abrindo o filme com as artes do pedido #' + order.number + '…', 'ok');
    nav('/filme');
  }

  async function markPrinted(ids, undo, button, root, compact) {
    if (!ids.length) return toast('Marque pelo menos uma arte.', 'err');
    setBusy(button, true, undo ? 'Desfazendo…' : 'Salvando…');
    const {data: result, error} = await supabase.rpc('z19p_zero19_mark_items_printed', {p_work_item_ids: ids, p_undo: undo});
    setBusy(button, false);
    if (error) return toast(/mark_items_printed|PGRST202/i.test(error.message || '') ? 'A atualização do banco desta página ainda não foi aplicada.' : (error.message || 'Não foi possível salvar.'), 'err');
    for (const set of picks.values()) ids.forEach(id => set.delete(id));
    toast(undo ? 'Voltou para a fila de impressão.' : (Number(result?.changed) || ids.length) + ' arte(s) marcada(s) como impressa(s) · aguardando prensar.', 'ok');
    ctx.zero19Orders?.invalidate?.(); changed();
    await refresh(root, compact, {quiet: true});
  }

  function modal(html) {
    const backdrop = document.createElement('div'); backdrop.className = 'pb-modal-backdrop';
    backdrop.innerHTML = `<div class="pb-modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(backdrop);
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = event => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
    backdrop.querySelectorAll('[data-pb-modal-close]').forEach(button => button.onclick = close);
    return {el: backdrop, close};
  }

  // Pedido pronto: foto opcional (a mesma pasta e as mesmas funções do QR; a foto vai junto do aviso no WhatsApp).
  async function openReady(order, root, compact) {
    const c = order.counts || {}, pending = (c.art || 0) + (c.print || 0);
    const m = modal(`<h2>✅ Pedido #${h(order.number)} pronto?</h2>
      <p class="pb-modal-who">${h(order.customer_name || 'Cliente')}</p>
      ${!order.paid ? '<p class="pb-modal-alert">Pedido NÃO pago: receba do cliente antes de entregar.</p>' : ''}
      ${pending ? `<p class="pb-modal-warn">Ainda ${pending === 1 ? 'tem 1 arte' : 'tem ' + pending + ' artes'} sem imprimir no sistema. Marcar pronto conclui todas as artes do pedido.</p>` : ''}
      <p>${order.pickup ? 'O pedido fica <b>pronto para retirar</b>.' : 'Fica pronto para gerar a etiqueta.'}</p>
      <div class="pb-photo"><b>Foto do pedido pronto <small>(opcional · vai junto da mensagem)</small></b>
        <div class="pb-photo-buttons"><button type="button" class="pb-btn" data-pb-camera>📷 Câmera</button><button type="button" class="pb-btn" data-pb-gallery>🖼 Galeria</button></div>
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden data-pb-camera-input>
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden data-pb-gallery-input>
        <div class="pb-photo-list" data-pb-photo-list></div><small data-pb-photo-status></small></div>
      <label class="pb-notify"><input type="checkbox" data-pb-notify checked><span><b>Avisar o cliente no WhatsApp</b><small>Desmarque para só mudar no sistema, sem mandar mensagem.</small></span></label>
      <div class="pb-modal-actions"><button type="button" class="pb-btn" data-pb-modal-close>Cancelar</button><button type="button" class="pb-btn pb-primary" data-pb-confirm>✅ Marcar pronto sem foto</button></div>`);
    let photos = 0, uploading = false, manifest = null;
    const status = m.el.querySelector('[data-pb-photo-status]'), confirm = m.el.querySelector('[data-pb-confirm]');
    const paintConfirm = () => { confirm.textContent = photos ? `✅ Marcar pronto (${photos} foto${photos === 1 ? '' : 's'})` : '✅ Marcar pronto sem foto'; confirm.disabled = uploading; };
    const pick = async file => {
      if (!file) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) { status.textContent = 'Use foto JPG, PNG ou WebP de até 10 MB.'; return; }
      uploading = true; paintConfirm(); status.textContent = 'Enviando a foto…';
      const local = URL.createObjectURL(file), figure = document.createElement('figure'); figure.innerHTML = `<img src="${local}" alt="Foto do pedido pronto"><figcaption>Enviando…</figcaption>`;
      m.el.querySelector('[data-pb-photo-list]').appendChild(figure);
      try {
        if (!manifest) { const res = await supabase.rpc('zero19_production_photo_manifest', {p_order_id: order.order_id}); if (res.error) throw res.error; manifest = res.data; }
        const requirementId = 'ORDER:' + crypto.randomUUID();
        const {data: ticket, error: ticketError} = await supabase.functions.invoke('zero19-production-photo-upload', {body: {order_id: order.order_id, requirement_id: requirementId, fingerprint: manifest.fingerprint, mime_type: file.type}});
        if (ticketError || !ticket?.path || !ticket?.token) throw new Error(ticket?.error || 'Não foi possível preparar a foto.');
        const {error: upError} = await supabase.storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, file, {contentType: file.type, upsert: false});
        if (upError) throw new Error('A foto não terminou de enviar.');
        const {data: saved, error: saveError} = await supabase.rpc('zero19_register_production_photo', {p_order_id: order.order_id, p_requirement_id: requirementId, p_fingerprint: manifest.fingerprint, p_storage_path: ticket.path});
        if (saveError || saved?.success === false) throw new Error(saveError?.message || 'A foto não foi confirmada.');
        photos++; figure.querySelector('figcaption').textContent = 'Salva'; status.textContent = '';
      } catch (error) { figure.remove(); status.textContent = error?.message || 'Não foi possível enviar a foto.'; }
      finally { uploading = false; paintConfirm(); }
    };
    const camera = m.el.querySelector('[data-pb-camera-input]'), gallery = m.el.querySelector('[data-pb-gallery-input]');
    m.el.querySelector('[data-pb-camera]').onclick = () => camera.click(); m.el.querySelector('[data-pb-gallery]').onclick = () => gallery.click();
    camera.onchange = () => { void pick(camera.files?.[0]); camera.value = ''; }; gallery.onchange = () => { void pick(gallery.files?.[0]); gallery.value = ''; };
    confirm.onclick = async () => {
      if (uploading) return;
      setBusy(confirm, true, 'Marcando…');
      const notify = m.el.querySelector('[data-pb-notify]')?.checked !== false;
      let {data: result, error} = await supabase.rpc('zero19_board_ready', {p_order_id: order.order_id, p_actor_name: ctx.actorName?.() || null, p_notify: notify});
      if (error && /photo|foto/i.test(error.message || '') && !photos) error = new Error('O banco ainda pede foto: tire uma foto (a atualização do banco desta página ainda não foi aplicada).');
      setBusy(confirm, false);
      if (error) { status.textContent = error.message || 'Não foi possível marcar como pronto.'; return; }
      m.close();
      toast(`Pedido #${order.number} pronto${result?.paid === false ? ' · NÃO pago' : ''}${notify ? ' · o aviso vai para o WhatsApp do cliente.' : ' · sem aviso ao cliente.'}`, 'ok');
      ctx.zero19Orders?.invalidate?.(); changed();
      await refresh(root, compact, {quiet: true});
    };
    paintConfirm();
  }

  function openDelivered(order, root, compact) {
    const m = modal(`<h2>🤝 Cliente retirou o pedido #${h(order.number)}?</h2>
      <p class="pb-modal-who">${h(order.customer_name || 'Cliente')}</p>
      ${!order.paid ? `<p class="pb-modal-alert">Pedido NÃO pago${order.pay_at_pickup ? ' (paga na retirada)' : ''}: receba antes de entregar (pelo PDV ou pela página do QR).</p>` : ''}
      ${!order.ready ? '<p class="pb-modal-warn">O pedido ainda não estava marcado como pronto: as etapas são concluídas sozinhas.</p>' : ''}
      <p>O pedido fica <b>Entregue</b>.</p>
      <label class="pb-notify"><input type="checkbox" data-pb-notify checked><span><b>Avisar o cliente no WhatsApp</b><small>Mensagem de retirada. Desmarque se o cliente já retirou há dias: só tira da lista.</small></span></label>
      <div class="pb-modal-actions"><button type="button" class="pb-btn" data-pb-modal-close>Cancelar</button><button type="button" class="pb-btn pb-primary" data-pb-confirm>🤝 Sim, entregue</button></div><small data-pb-modal-status></small>`);
    const confirm = m.el.querySelector('[data-pb-confirm]');
    confirm.onclick = async () => {
      setBusy(confirm, true, 'Salvando…');
      const notify = m.el.querySelector('[data-pb-notify]')?.checked !== false;
      const {data: result, error} = await supabase.rpc('zero19_board_deliver', {p_order_id: order.order_id, p_actor_name: ctx.actorName?.() || null, p_notify: notify});
      setBusy(confirm, false);
      if (error) { m.el.querySelector('[data-pb-modal-status]').textContent = error.message || 'Não foi possível marcar entregue.'; return; }
      m.close();
      const due = Number(result?.balance_due) || 0;
      toast(`Pedido #${order.number} entregue${notify ? '' : ' · sem aviso ao cliente'}${due > 0 ? ` · ATENÇÃO: falta receber R$ ${due.toFixed(2).replace('.', ',')}` : ''}.`, due > 0 ? 'err' : 'ok');
      ctx.zero19Orders?.invalidate?.(); changed();
      await refresh(root, compact, {quiet: true});
    };
  }

  function startAutoRefresh(root, compact) {
    clearInterval(refreshTimer);
    refreshTimer = setInterval(() => {
      if (!root.isConnected) { clearInterval(refreshTimer); return; }
      if (document.hidden || document.querySelector('.pb-modal-backdrop') || root.contains(document.activeElement) && document.activeElement?.matches?.('input[type=search]')) return;
      void refresh(root, compact, {quiet: true});
    }, 30000);
  }

  async function render() {
    const params = new URLSearchParams((location.hash.split('?')[1] || ''));
    const wanted = params.get('f'); if (wanted && BOARD_FILTERS.some(f => f.key === wanted)) filter = wanted;
    ctx.app.innerHTML = ctx.shell(`<main class="container pb-page"><section class="pb-board" data-pb-root>${headerHtml(false)}<div class="pb-list" data-pb-list>${listHtml(false)}</div></section></main>`, {back: false});
    ctx.bindCommon();
    const root = ctx.app.querySelector('[data-pb-root]');
    bind(root, false);
    if (!data) { try { await load(true); } catch { /* mensagem na tela */ } }
    else void load(true).then(() => paint(root, false)).catch(() => {});
    paint(root, false); startAutoRefresh(root, false);
  }

  // Painel lateral do Montar filme (o botão "Aguardando produção" virou este painel).
  function openPanel() {
    closePanel();
    panelEl = document.createElement('aside'); panelEl.className = 'pb-panel'; panelEl.setAttribute('aria-label', 'Pedidos a produzir');
    panelEl.innerHTML = `<div class="pb-panel-shade" data-pb-close></div><section class="pb-board is-panel" data-pb-root>${headerHtml(true)}<div class="pb-list" data-pb-list>${listHtml(true)}</div></section>`;
    document.body.appendChild(panelEl); document.body.classList.add('pb-panel-open');
    const root = panelEl.querySelector('[data-pb-root]');
    panelEl.querySelector('.pb-panel-shade').onclick = () => closePanel();
    bind(root, true);
    void load(true).then(() => paint(root, true)).catch(() => paint(root, true));
    startAutoRefresh(root, true);
    const onKey = event => { if (event.key === 'Escape' && !document.querySelector('.pb-modal-backdrop')) closePanel(); };
    document.addEventListener('keydown', onKey); panelEl._onKey = onKey;
  }
  function closePanel() {
    if (!panelEl) return;
    document.removeEventListener('keydown', panelEl._onKey); panelEl.remove(); panelEl = null; document.body.classList.remove('pb-panel-open');
  }

  return {render, openPanel, closePanel, load, counts: () => data?.counts || null};
}
