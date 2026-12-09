// 2.17.110 · MODO FOCO (09/12, dono: "um botão de ativar e desativar; a versão atual e a versão de foco; a de foco tem só montar o
// filme, subir a arte e a página nova de próximas personalizações para produção; no modo foco também o menu para cadastrar os
// clientes que mandam só DTF"; "no Montar filme uma chavinha de modo foco que tira um monte de opção: deixa subir arte, abrir a
// biblioteca, personalização de time, as que mais usamos; tira a parte de baixo, de custo de impressão"; "tudo modular: em
// configurações posso colocar e tirar opções do modo foco, os menus, os botões; ao tirar e colocar se ajustam no celular e no
// computador"). Resposta (09/12): "mudou, fica ativo independente da pessoa e do aparelho, até mudar novamente".
// Guardado no banco (z19p_ui_settings, uma linha por conta): ligar/desligar vale para todos os aparelhos; a configuração é do
// administrador. Nada é apagado: no modo foco os itens fora da lista só ficam escondidos; desligando, tudo volta como era.
import {BOARD_FILTERS, DEFAULT_BOARD_FILTERS} from './production-board.js?v=2.17.110';
import {BAR_ITEMS, DEFAULT_BAR_ITEMS} from './production-bar.js?v=2.17.110';

const h = value => String(value ?? '').replace(/[&<>'"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'}[c]));
const CACHE_KEY = 'z19-focus-cache-v1';

// Botões do Montar filme (ids dos botões de verdade; "Exportar" é o atalho do topo). Ordem = ordem no modo foco.
export const FILM_BUTTONS = [
  {id: 'calculateFilm', label: '⟳ Atualizar filme'},
  {id: 'z19ExportShortcut', label: '⬇ Exportar filme'},
  {id: 'openBoardPanel', label: '📋 Pedidos a produzir'},
  {id: 'quickUploadFilmAsset', label: '⇧ Subir arte na biblioteca'},
  {id: 'addFilmAsset', label: '🗂 Biblioteca de artes'},
  {id: 'addFilmTeam', label: '🔤 Fontes de time'},
  {id: 'openDtfOrders', label: '🎞 Pedidos DTF metro (artes que o cliente manda)'},
  {id: 'openFilmStudio', label: '🎨 Montar no estúdio'},
  {id: 'openFilmKits', label: '🧩 Kits de camisa'},
  {id: 'findFilmOrder', label: '🔎 Buscar pedido'},
  {id: 'viewNextOrders', label: '📋 Próximos pedidos (janela antiga)'},
  {id: 'addOfficialPending', label: '◷ Aguardando produção (janela antiga)'},
  {id: 'openSitePrints', label: '🖨 Estampas do site · halftone'},
  {id: 'openVectorizer', label: '✨ Vetorizar arte'},
  {id: 'viewFilm', label: '👁 Ver filme em tela cheia'},
];
const FILM_FOCUS_DEFAULT = new Set(['calculateFilm', 'z19ExportShortcut', 'openBoardPanel', 'quickUploadFilmAsset', 'addFilmAsset', 'addFilmTeam', 'openDtfOrders']);
export const FILM_SECTIONS = [
  {id: 'hero', label: 'Título grande do topo', selector: '.film-page .film-hero', focus: false},
  {id: 'cloud', label: 'Rascunho na nuvem (aviso do salvamento)', selector: '.film-page .film-draft-banner', focus: false},
  {id: 'worktools', label: 'Arquivo de trabalho (salvar rascunho, novo filme, limpar)', selector: '.film-page .film-draft-toolbar', focus: true},
  {id: 'saved', label: 'Filmes salvos', selector: '.film-page [data-film-jobs]', focus: true},
  {id: 'settings', label: 'Nome do filme, filme, modo e espaço entre artes', selector: '.film-page .ft-setup', focus: true},
  {id: 'metrics', label: 'Medidas do filme (largura, comprimento, aproveitamento)', selector: '.film-page #filmMetrics', focus: true},
  {id: 'costs', label: 'Custo de impressão (parte de baixo)', selector: '.film-page #filmCostSummary', focus: false},
];
// Itens especiais do menu (os outros são lidos do próprio menu do 019).
const SPECIAL_MENU = [
  {key: 'nav:/producao', label: '📋 Pedidos a produzir'},
  {key: 'nav:/filme', label: '🎞 Montar filme DTF'},
  {key: 'upload', label: '⇧ Subir arte'},
  {key: 'dtf:clients', label: '🎞 Clientes DTF metro'},
];
const MENU_FOCUS_DEFAULT = ['nav:/producao', 'nav:/filme', 'upload', 'dtf:clients'];

export function defaultFocusConfig() {
  return {
    version: 1,
    home: '/producao',
    menu: MENU_FOCUS_DEFAULT.map(key => ({key, on: true})),
    film: {buttons: FILM_BUTTONS.map(button => ({id: button.id, on: FILM_FOCUS_DEFAULT.has(button.id)})), sections: Object.fromEntries(FILM_SECTIONS.map(section => [section.id, section.focus]))},
    bar: {enabled: true, items: BAR_ITEMS.map(item => ({key: item.key, on: DEFAULT_BAR_ITEMS.includes(item.key)}))},
    board: {filters: BOARD_FILTERS.map(f => ({key: f.key, on: DEFAULT_BOARD_FILTERS.includes(f.key)}))},
    shortcuts: [],
  };
}
// Junta o salvo com o padrão: itens novos de versões futuras aparecem (desligados no foco) e nada some.
function mergeList(saved, defaults, idKey) {
  const out = [], seen = new Set();
  for (const entry of Array.isArray(saved) ? saved : []) {
    const id = entry?.[idKey]; if (!id || seen.has(id)) continue;
    const base = defaults.find(d => d[idKey] === id); if (!base && idKey !== 'key') continue;
    seen.add(id); out.push({...(base || {}), ...entry});
  }
  for (const base of defaults) if (!seen.has(base[idKey])) out.push({...base, on: Array.isArray(saved) && saved.length ? false : base.on});
  return out;
}
export function normalizeFocusConfig(raw) {
  const base = defaultFocusConfig(), cfg = raw && typeof raw === 'object' ? raw : {};
  return {
    version: 1,
    home: typeof cfg.home === 'string' && cfg.home.startsWith('/') ? cfg.home : base.home,
    menu: Array.isArray(cfg.menu) && cfg.menu.length ? cfg.menu.filter(entry => entry?.key).map(entry => ({key: String(entry.key), on: entry.on !== false, label: entry.label ? String(entry.label).slice(0, 60) : undefined})) : base.menu,
    film: {buttons: mergeList(cfg.film?.buttons, base.film.buttons, 'id'), sections: {...base.film.sections, ...(cfg.film?.sections || {})}},
    bar: {enabled: cfg.bar?.enabled !== false, items: mergeList(cfg.bar?.items, base.bar.items, 'key')},
    board: {filters: mergeList(cfg.board?.filters, base.board.filters, 'key')},
    shortcuts: (Array.isArray(cfg.shortcuts) ? cfg.shortcuts : []).filter(entry => entry?.label && entry?.url).map(entry => ({id: String(entry.id || crypto.randomUUID()), label: String(entry.label).slice(0, 60), url: String(entry.url).slice(0, 500)})),
  };
}

export function installFocusMode(ctx) {
  const {supabase, nav, toast} = ctx;
  let state = {enabled: false, config: defaultFocusConfig(), updatedBy: null, updatedAt: null}, loaded = false, applying = false, timer = null;
  try { const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); if (cached) state = {...state, enabled: Boolean(cached.enabled), config: normalizeFocusConfig(cached.config)}; } catch { /* ok */ }
  const listeners = new Set();

  function setState(next, {rerender = false} = {}) {
    const before = JSON.stringify([state.enabled, state.config]);
    state = {...state, ...next, config: normalizeFocusConfig(next.config ?? state.config)};
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({enabled: state.enabled, config: state.config})); } catch { /* ok */ }
    const changed = before !== JSON.stringify([state.enabled, state.config]);
    document.body.classList.toggle('z19-focus', state.enabled && ctx.isLogged());
    if (changed) { listeners.forEach(fn => { try { fn(state); } catch { /* ok */ } }); if (rerender) ctx.rerender?.(); else scheduleApply(); }
  }

  async function load() {
    if (!ctx.isLogged()) return;
    const {data, error} = await supabase.rpc('z19p_focus_get');
    if (error) { if (!loaded) console.warn('modo foco', error.message); return; }
    loaded = true;
    if (data) setState({enabled: Boolean(data.enabled), config: data.config, updatedBy: data.updated_by, updatedAt: data.updated_at}, {rerender: true});
  }

  async function setEnabled(on) {
    const previous = state.enabled;
    setState({enabled: on}, {rerender: true});
    const {data, error} = await supabase.rpc('z19p_focus_set', {p_enabled: on});
    if (error) {
      setState({enabled: previous}, {rerender: true});
      toast(/z19p_focus_set|PGRST202/i.test(error.message || '') ? 'A atualização do banco do modo foco ainda não foi aplicada.' : (error.message || 'Não foi possível mudar o modo foco.'), 'err');
      return;
    }
    if (data) setState({enabled: Boolean(data.enabled), config: data.config, updatedBy: data.updated_by});
    toast(on ? '🎯 Modo foco LIGADO para todos os aparelhos.' : 'Modo foco desligado para todos os aparelhos.', 'ok');
  }

  async function saveConfig(config) {
    const clean = normalizeFocusConfig(config);
    const {data, error} = await supabase.rpc('z19p_focus_save_config', {p_config: clean});
    if (error) throw new Error(/save_config|PGRST202/i.test(error.message || '') ? 'A atualização do banco do modo foco ainda não foi aplicada.' : (error.message || 'Não foi possível salvar.'));
    setState({config: data?.config ?? clean}, {rerender: true});
  }

  // ---------- Aplicar na tela (roda a cada troca de tela; idempotente) ----------
  let raf = 0;
  function scheduleApply() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; apply(); }); }
  function closeDrawer() { document.body.classList.remove('drawer-open'); document.getElementById('appDrawer')?.setAttribute('aria-hidden', 'true'); }
  function runMenu(key) {
    closeDrawer();
    if (key === 'upload') return ctx.actions?.upload?.();
    if (key === 'dtf:clients') { const target = document.querySelector('[data-dtf-panel="clients"]'); if (target) return target.click(); return toast('Clientes DTF metro só na conta da ZERO19.', 'err'); }
    if (key.startsWith('nav:')) return nav(key.slice(4));
    if (key.startsWith('shortcut:')) {
      const shortcut = state.config.shortcuts.find(entry => entry.id === key.slice(9)); if (!shortcut) return;
      if (shortcut.url.startsWith('/')) return nav(shortcut.url);
      return window.open(shortcut.url, '_blank', 'noopener');
    }
  }
  function menuLabel(key) {
    const special = SPECIAL_MENU.find(entry => entry.key === key)?.label;
    if (special) return special;
    if (key.startsWith('shortcut:')) return '🔗 ' + (state.config.shortcuts.find(entry => entry.id === key.slice(9))?.label || 'Atalho');
    const el = findMenuElement(key); return el ? el.textContent.trim() : key.replace(/^nav:/, '');
  }
  function findMenuElement(key) {
    const drawer = document.querySelector('.app-drawer nav'); if (!drawer) return null;
    if (key.startsWith('nav:')) return drawer.querySelector(`[data-nav="${CSS.escape(key.slice(4))}"]`);
    if (key.startsWith('href:')) return [...drawer.querySelectorAll('a[href]')].find(a => a.getAttribute('href') === key.slice(5)) || null;
    if (key.startsWith('action:')) return drawer.querySelector(`[data-app-action="${CSS.escape(key.slice(7))}"]`);
    if (key === 'dtf:clients') return drawer.querySelector('[data-dtf-panel="clients"]');
    return null;
  }
  function menuKeyOf(el) {
    if (el.dataset.nav) return 'nav:' + el.dataset.nav;
    if (el.dataset.appAction) return 'action:' + el.dataset.appAction;
    if (el.dataset.dtfPanel === 'clients') return 'dtf:clients';
    if (el.matches('a[href]')) return 'href:' + el.getAttribute('href');
    return null;
  }
  /** Todos os itens que podem ir para o menu do modo foco (para a tela de configurar). */
  function menuCatalog() {
    const list = [...SPECIAL_MENU], seen = new Set(list.map(entry => entry.key));
    document.querySelectorAll('.app-drawer nav .drawer-section:not(.z19-focus-section) :is(button,a)').forEach(el => {
      const key = menuKeyOf(el); if (!key || seen.has(key)) return;
      seen.add(key); list.push({key, label: el.textContent.trim()});
    });
    for (const shortcut of state.config.shortcuts) { const key = 'shortcut:' + shortcut.id; if (!seen.has(key)) { seen.add(key); list.push({key, label: '🔗 ' + shortcut.label}); } }
    return list;
  }

  function apply() {
    if (applying) return; applying = true;
    try {
      const on = state.enabled && ctx.isLogged();
      document.body.classList.toggle('z19-focus', on);
      const shell = document.querySelector('.app-shell');
      if (shell) { applyTopbar(shell, on); applyDrawer(on); applyBottomNav(on); }
      applyFilm(on);
    } finally { applying = false; }
  }

  function toggleHtml(on, extra = '') { return `<button type="button" class="z19-focus-toggle${on ? ' is-on' : ''}${extra}" data-focus-toggle aria-pressed="${on}" title="Liga/desliga para todos os aparelhos"><i aria-hidden="true"></i><span>Modo foco</span><b>${on ? 'LIGADO' : 'DESLIGADO'}</b></button>`; }
  function bindToggle(root) { root.querySelectorAll('[data-focus-toggle]').forEach(button => button.onclick = () => void setEnabled(!state.enabled)); }

  function applyTopbar(shell, on) {
    const actions = shell.querySelector('.topbar .top-actions'); if (!actions) return;
    let holder = actions.querySelector('.z19-focus-holder');
    if (!holder) { holder = document.createElement('span'); holder.className = 'z19-focus-holder'; actions.prepend(holder); }
    if (holder.dataset.on !== String(on)) { holder.dataset.on = String(on); holder.innerHTML = toggleHtml(on); bindToggle(holder); }
  }

  function makeMenuButton(key, label, active) {
    const button = document.createElement('button'); button.type = 'button'; button.dataset.focusMenu = key; button.textContent = label;
    if (active) button.className = 'active';
    button.onclick = () => runMenu(key); return button;
  }
  function applyDrawer(on) {
    const drawer = document.querySelector('.app-drawer nav'); if (!drawer) return;
    const current = (location.hash.replace(/^#/, '') || '/').split('?')[0];
    // "Pedidos a produzir" no menu de sempre (topo de Principal).
    if (!drawer.querySelector('[data-nav="/producao"],[data-focus-menu="nav:/producao"]')) {
      const first = drawer.querySelector('.drawer-section:not(.z19-focus-section)');
      const title = first?.querySelector('small');
      if (first) { const button = makeMenuButton('nav:/producao', '📋 Pedidos a produzir', current === '/producao'); button.dataset.nav = '/producao'; button.onclick = () => { closeDrawer(); nav('/producao'); }; (title ? title.after(button) : first.prepend(button)); }
    }
    if (ctx.isAdmin?.() && !drawer.querySelector('[data-focus-config]')) {
      const admin = [...drawer.querySelectorAll('.drawer-section')].find(section => /Administra/i.test(section.querySelector('small')?.textContent || ''));
      if (admin) { const button = document.createElement('button'); button.type = 'button'; button.dataset.focusConfig = ''; button.textContent = '🎯 Configurar modo foco'; button.onclick = () => { closeDrawer(); openSettings(); }; admin.appendChild(button); }
    }
    let section = drawer.querySelector('.z19-focus-section');
    if (!on) { section?.remove(); return; }
    if (section && section.dataset.sig === JSON.stringify(state.config.menu) + current) return;
    section?.remove();
    section = document.createElement('div'); section.className = 'drawer-section z19-focus-section'; section.dataset.sig = JSON.stringify(state.config.menu) + current;
    section.innerHTML = '<small>🎯 Modo foco</small>';
    for (const entry of state.config.menu.filter(item => item.on !== false)) {
      const label = entry.label || menuLabel(entry.key);
      section.appendChild(makeMenuButton(entry.key, label, entry.key === 'nav:' + current));
    }
    const tools = document.createElement('div'); tools.className = 'z19-focus-drawer-tools';
    tools.innerHTML = toggleHtml(true, ' is-wide') + (ctx.isAdmin?.() ? '<button type="button" class="z19-focus-config-link" data-focus-config-open>⚙ Configurar o modo foco</button>' : '');
    bindToggle(tools); tools.querySelector('[data-focus-config-open]')?.addEventListener('click', () => { closeDrawer(); openSettings(); });
    section.appendChild(tools);
    drawer.prepend(section);
  }

  function applyBottomNav(on) {
    let bottom = document.querySelector('.z19-focus-bottom-nav');
    if (!on) { bottom?.remove(); return; }
    const current = (location.hash.replace(/^#/, '') || '/').split('?')[0];
    const entries = state.config.menu.filter(item => item.on !== false).slice(0, 4);
    const sig = JSON.stringify(entries) + current;
    if (bottom?.dataset.sig === sig) return;
    bottom?.remove();
    bottom = document.createElement('nav'); bottom.className = 'z19-focus-bottom-nav'; bottom.dataset.sig = sig; bottom.setAttribute('aria-label', 'Modo foco');
    bottom.style.setProperty('--n', String(entries.length + 1));
    const menu = document.createElement('button'); menu.type = 'button'; menu.innerHTML = '<i>☰</i><span>Menu</span>';
    menu.onclick = () => { document.body.classList.add('drawer-open'); document.getElementById('appDrawer')?.setAttribute('aria-hidden', 'false'); };
    bottom.appendChild(menu);
    for (const entry of entries) {
      const label = entry.label || menuLabel(entry.key), icon = (label.match(/^\p{Extended_Pictographic}|^[⇧⟳⬇◷✓]/u) || ['•'])[0];
      const button = document.createElement('button'); button.type = 'button'; button.className = entry.key === 'nav:' + current ? 'active' : '';
      button.innerHTML = `<i>${h(icon)}</i><span>${h(label.replace(/^\S+\s/, '').split(' (')[0])}</span>`;
      button.onclick = () => runMenu(entry.key); bottom.appendChild(button);
    }
    document.body.appendChild(bottom);
  }

  function applyFilm(on) {
    const page = document.querySelector('.film-page'); if (!page) return;
    const bar = page.querySelector('.ft-bar');
    // Chave do modo foco dentro do filme.
    if (bar && !bar.querySelector('.ft-focus-row')) {
      const row = document.createElement('div'); row.className = 'ft-focus-row'; bar.prepend(row);
    }
    const row = bar?.querySelector('.ft-focus-row');
    if (row && row.dataset.on !== String(on)) {
      row.dataset.on = String(on);
      row.innerHTML = toggleHtml(on) + `<small>${on ? 'Só os botões que mais usamos. Desligue para ver tudo.' : 'Ligue para ver só os botões que mais usamos.'}</small>` + (ctx.isAdmin?.() ? '<button type="button" class="z19-focus-config-link" data-focus-config-open>⚙ Escolher os botões</button>' : '');
      bindToggle(row); row.querySelector('[data-focus-config-open]')?.addEventListener('click', () => openSettings('film'));
    }
    // Roda sempre (é barato): botões que aparecem depois (DTF, painel) também entram na regra.
    document.querySelectorAll('[data-focus-hidden]').forEach(el => el.removeAttribute('data-focus-hidden'));
    if (!on) return;
    const allowed = new Set(state.config.film.buttons.filter(button => button.on).map(button => button.id));
    const known = new Set(FILM_BUTTONS.map(button => button.id));
    page.querySelectorAll('.ft-bar button').forEach(button => {
      if (button.closest('.ft-focus-row') || !button.id || !known.has(button.id)) return;
      if (!allowed.has(button.id)) button.setAttribute('data-focus-hidden', '1');
    });
    // Ordem dos principais no foco = ordem da configuração.
    const order = state.config.film.buttons.map(button => button.id);
    page.querySelectorAll('.ft-bar button[id]').forEach(button => { const index = order.indexOf(button.id); if (index >= 0) button.style.setProperty('--focus-order', String(index)); });
    page.querySelectorAll('.ft-group').forEach(group => { if (![...group.querySelectorAll('button')].some(button => !button.hasAttribute('data-focus-hidden'))) group.setAttribute('data-focus-hidden', '1'); });
    // Aviso de erro do salvamento nunca fica escondido (mesmo com a parte desligada no foco).
    for (const section of FILM_SECTIONS) if (state.config.film.sections[section.id] === false) document.querySelectorAll(section.selector).forEach(el => { if (section.id === 'cloud' && /não foi possível|erro|falh/i.test(el.textContent || '')) return; el.setAttribute('data-focus-hidden', '1'); });
  }

  // ---------- Configurar (administrador) ----------
  function openSettings(tab = 'menu') {
    if (!ctx.isAdmin?.()) { toast('Só o administrador muda a configuração do modo foco.', 'err'); return; }
    let draft = normalizeFocusConfig(JSON.parse(JSON.stringify(state.config)));
    // Menu: lista completa = itens ligados (na ordem) + o resto do catálogo desligado.
    const catalog = menuCatalog();
    for (const item of catalog) if (!draft.menu.some(entry => entry.key === item.key)) draft.menu.push({key: item.key, on: false});
    const labelOf = key => catalog.find(item => item.key === key)?.label || menuLabel(key);
    const backdrop = document.createElement('div'); backdrop.className = 'pb-modal-backdrop z19-focus-settings';
    const tabs = [['menu', '☰ Menu'], ['film', '🎞 Montar filme'], ['bar', '▁ Barra de baixo'], ['board', '📋 Filtros dos pedidos'], ['shortcuts', '🔗 Atalhos']];
    let active = tabs.some(([key]) => key === tab) ? tab : 'menu', dirty = false;
    const rows = (list, idKey, labelFn, {editLabel = false} = {}) => list.map((entry, index) => `<li class="zf-row${entry.on === false ? ' is-off' : ''}" data-index="${index}">
        <label class="zf-switch"><input type="checkbox" data-zf-on="${index}"${entry.on !== false ? ' checked' : ''}><span></span></label>
        <div class="zf-label">${editLabel ? `<input type="text" data-zf-label="${index}" value="${h(entry.label || '')}" placeholder="${h(labelFn(entry[idKey]))}" maxlength="60">` : `<b>${h(labelFn(entry[idKey]))}</b>`}</div>
        <div class="zf-move"><button type="button" data-zf-up="${index}" aria-label="Subir"${index === 0 ? ' disabled' : ''}>↑</button><button type="button" data-zf-down="${index}" aria-label="Descer"${index === list.length - 1 ? ' disabled' : ''}>↓</button></div>
      </li>`).join('');
    const listFor = () => active === 'menu' ? draft.menu : active === 'film' ? draft.film.buttons : active === 'bar' ? draft.bar.items : active === 'board' ? draft.board.filters : null;
    const body = () => {
      if (active === 'menu') return `<p class="zf-help">O que aparece no menu (e na barra de baixo do celular, os 4 primeiros) quando o modo foco está ligado. Desligado, o menu continua completo. Você pode trocar o nome de cada item.</p><ul class="zf-list">${rows(draft.menu, 'key', labelOf, {editLabel: true})}</ul>
        <label class="zf-field">Tela inicial no modo foco <select data-zf-home>${draft.menu.filter(entry => entry.key.startsWith('nav:')).map(entry => `<option value="${h(entry.key.slice(4))}"${draft.home === entry.key.slice(4) ? ' selected' : ''}>${h(entry.label || labelOf(entry.key))}</option>`).join('')}</select></label>`;
      if (active === 'film') return `<p class="zf-help">Botões que ficam no Montar filme com o modo foco ligado (na ordem). Os outros ficam escondidos, não somem.</p><ul class="zf-list">${rows(draft.film.buttons, 'id', id => FILM_BUTTONS.find(button => button.id === id)?.label || id)}</ul>
        <h3 class="zf-sub">Partes da tela no modo foco</h3><ul class="zf-list">${FILM_SECTIONS.map(section => `<li class="zf-row${draft.film.sections[section.id] === false ? ' is-off' : ''}"><label class="zf-switch"><input type="checkbox" data-zf-section="${section.id}"${draft.film.sections[section.id] !== false ? ' checked' : ''}><span></span></label><div class="zf-label"><b>${h(section.label)}</b></div></li>`).join('')}</ul>`;
      if (active === 'bar') return `<p class="zf-help">A barra fixa de baixo com os números da produção (vale com o modo foco ligado ou desligado).</p><label class="zf-row zf-row-main"><span class="zf-switch"><input type="checkbox" data-zf-bar-enabled${draft.bar.enabled ? ' checked' : ''}><span></span></span><div class="zf-label"><b>Mostrar a barra de baixo</b></div></label><ul class="zf-list">${rows(draft.bar.items, 'key', key => { const item = BAR_ITEMS.find(entry => entry.key === key); return item ? item.icon + ' ' + item.label : key; })}</ul>`;
      if (active === 'board') return `<p class="zf-help">Filtros da página Pedidos a produzir (e do painel no Montar filme), na ordem.</p><ul class="zf-list">${rows(draft.board.filters, 'key', key => { const f = BOARD_FILTERS.find(entry => entry.key === key); return f ? f.icon + ' ' + f.label : key; })}</ul>`;
      return `<p class="zf-help">Atalhos novos para o menu do modo foco: um nome e um link (página do 019 como <code>/clientes</code> ou endereço completo como <code>https://lojazero19.com</code>). Depois de criar, ligue o atalho na aba Menu.</p>
        <ul class="zf-list">${draft.shortcuts.map((entry, index) => `<li class="zf-row zf-shortcut"><input type="text" data-zf-sc-label="${index}" value="${h(entry.label)}" placeholder="Nome" maxlength="60"><input type="text" data-zf-sc-url="${index}" value="${h(entry.url)}" placeholder="/pagina ou https://…" maxlength="500"><button type="button" class="zf-del" data-zf-sc-del="${index}" aria-label="Excluir atalho">🗑</button></li>`).join('') || '<li class="zf-empty">Nenhum atalho ainda.</li>'}</ul>
        <button type="button" class="pb-btn" data-zf-sc-add>＋ Novo atalho</button>`;
    };
    const paint = () => {
      backdrop.innerHTML = `<div class="pb-modal zf-modal" role="dialog" aria-modal="true" aria-label="Configurar modo foco">
        <header class="zf-head"><div><small>CONFIGURAÇÕES</small><h2>🎯 Modo foco</h2></div><button type="button" class="pb-btn" data-zf-close aria-label="Fechar">✕</button></header>
        <div class="zf-tabs" role="tablist">${tabs.map(([key, label]) => `<button type="button" role="tab" class="${active === key ? 'is-on' : ''}" data-zf-tab="${key}">${label}</button>`).join('')}</div>
        <div class="zf-body">${body()}</div>
        <footer class="zf-foot"><button type="button" class="pb-btn" data-zf-reset>Voltar ao padrão</button><span class="zf-dirty">${dirty ? 'Alterações não salvas' : 'Tudo salvo'}</span><button type="button" class="pb-btn pb-primary" data-zf-save${dirty ? '' : ' disabled'}>Salvar</button></footer>
      </div>`;
      bindSettings();
    };
    const touch = () => { dirty = true; paint(); };
    const bindSettings = () => {
      const q = sel => backdrop.querySelectorAll(sel);
      q('[data-zf-close]').forEach(button => button.onclick = close);
      q('[data-zf-tab]').forEach(button => button.onclick = () => { active = button.dataset.zfTab; paint(); });
      q('[data-zf-on]').forEach(input => input.onchange = () => { const list = listFor(); list[Number(input.dataset.zfOn)].on = input.checked; touch(); });
      q('[data-zf-up]').forEach(button => button.onclick = () => { const list = listFor(), i = Number(button.dataset.zfUp); [list[i - 1], list[i]] = [list[i], list[i - 1]]; touch(); });
      q('[data-zf-down]').forEach(button => button.onclick = () => { const list = listFor(), i = Number(button.dataset.zfDown); [list[i + 1], list[i]] = [list[i], list[i + 1]]; touch(); });
      q('[data-zf-label]').forEach(input => input.onchange = () => { draft.menu[Number(input.dataset.zfLabel)].label = input.value.trim() || undefined; touch(); });
      q('[data-zf-home]').forEach(select => select.onchange = () => { draft.home = select.value; touch(); });
      q('[data-zf-section]').forEach(input => input.onchange = () => { draft.film.sections[input.dataset.zfSection] = input.checked; touch(); });
      q('[data-zf-bar-enabled]').forEach(input => input.onchange = () => { draft.bar.enabled = input.checked; touch(); });
      q('[data-zf-sc-add]').forEach(button => button.onclick = () => { draft.shortcuts.push({id: crypto.randomUUID(), label: 'Novo atalho', url: '/'}); touch(); });
      q('[data-zf-sc-label]').forEach(input => input.onchange = () => { draft.shortcuts[Number(input.dataset.zfScLabel)].label = input.value.trim(); touch(); });
      q('[data-zf-sc-url]').forEach(input => input.onchange = () => { draft.shortcuts[Number(input.dataset.zfScUrl)].url = input.value.trim(); touch(); });
      q('[data-zf-sc-del]').forEach(button => button.onclick = () => { const removed = draft.shortcuts.splice(Number(button.dataset.zfScDel), 1)[0]; if (removed) draft.menu = draft.menu.filter(entry => entry.key !== 'shortcut:' + removed.id); touch(); });
      q('[data-zf-reset]').forEach(button => button.onclick = () => { if (!confirm('Voltar o modo foco ao padrão? (Os atalhos criados são apagados.)')) return; draft = defaultFocusConfig(); for (const item of catalog) if (!item.key.startsWith('shortcut:') && !draft.menu.some(entry => entry.key === item.key)) draft.menu.push({key: item.key, on: false}); touch(); });
      q('[data-zf-save]').forEach(button => button.onclick = async () => {
        // Atalhos novos entram no menu (desligados) para poder ligar.
        for (const shortcut of draft.shortcuts) if (shortcut.label && shortcut.url && !draft.menu.some(entry => entry.key === 'shortcut:' + shortcut.id)) draft.menu.push({key: 'shortcut:' + shortcut.id, on: false});
        draft.shortcuts = draft.shortcuts.filter(entry => entry.label && entry.url);
        button.disabled = true; button.textContent = 'Salvando…';
        try { await saveConfig(draft); dirty = false; toast('Modo foco salvo. Vale para todos os aparelhos.', 'ok'); paint(); }
        catch (error) { toast(error.message, 'err'); button.disabled = false; button.textContent = 'Salvar'; }
      });
    };
    const close = () => { if (dirty && !confirm('Sair sem salvar as alterações do modo foco?')) return; backdrop.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = event => { if (event.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
    document.body.appendChild(backdrop); paint();
  }

  // Liga a observação da tela e a conferência periódica (o que outro aparelho mudou chega em até 30 s).
  new MutationObserver(() => scheduleApply()).observe(document.getElementById('app') || document.body, {childList: true, subtree: true});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void load(); });
  clearInterval(timer); timer = setInterval(() => { if (!document.hidden) void load(); }, 30000);
  scheduleApply();

  return {
    isOn: () => state.enabled && ctx.isLogged(),
    config: () => state.config,
    home: () => state.config.home || '/producao',
    load, setEnabled, openSettings, apply: scheduleApply,
    onChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}
