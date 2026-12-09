// 2.17.110 · Barra fixa de baixo com os números da produção (09/12, dono: "um alerta fixado na parte de baixo, tanto no computador
// quanto no celular: quantos pedidos tenho para produzir, quantos falta imprimir; pedidos atrasados, que tenho que imprimir, prontos
// para retirar, impressos aguardando prensar"). Os números vêm de public.zero19_production_board (os mesmos da página Pedidos a
// produzir, do painel da ZERO19, do PDV e da página do QR). Tocar num número abre a página já filtrada.
// Quais números aparecem e em que ordem: configuração do modo foco (bar.items), editável pelo administrador.
export const BAR_ITEMS = [
  {key: 'overdue', label: 'Atrasados', icon: '⚠', tone: 'red'},
  {key: 'today', label: 'Para hoje', icon: '⏰', tone: 'orange'},
  {key: 'art', label: 'Falta arte', icon: '🎨', tone: 'amber'},
  {key: 'print', label: 'Imprimir', icon: '🖨', tone: 'blue'},
  {key: 'printed', label: 'Impressos · prensar', icon: '🔥', tone: 'violet'},
  {key: 'ready_pickup', label: 'Prontos · retirar', icon: '📦', tone: 'green'},
  {key: 'ready_ship', label: 'Prontos · enviar', icon: '🚚', tone: 'sky'},
  {key: 'producing', label: 'A produzir', icon: '📋', tone: 'dark'},
];
export const DEFAULT_BAR_ITEMS = ['overdue', 'today', 'art', 'print', 'printed', 'ready_pickup', 'ready_ship', 'producing'];

export function installProductionBar({supabase, nav, isLogged, getConfig}) {
  let counts = null, timer = null, bar = null, failed = false, ticker = null, pausedUntil = 0;
  const items = () => {
    const configured = getConfig?.()?.bar?.items;
    const keys = Array.isArray(configured) && configured.length ? configured.filter(entry => entry.on !== false).map(entry => entry.key) : DEFAULT_BAR_ITEMS;
    return keys.map(key => BAR_ITEMS.find(item => item.key === key)).filter(Boolean);
  };
  const enabled = () => getConfig?.()?.bar?.enabled !== false;

  function ensure() {
    if (!isLogged() || !enabled() || location.pathname.endsWith('/dtf.html')) { remove(); return null; }
    if (bar?.isConnected) return bar;
    bar = document.createElement('nav'); bar.className = 'z19-prodbar'; bar.setAttribute('aria-label', 'Números da produção');
    bar.innerHTML = '<span class="z19-prodbar-title">PRODUÇÃO</span><div class="z19-prodbar-track" data-prodbar-track></div>';
    document.body.appendChild(bar); document.body.classList.add('has-z19-prodbar');
    const track = bar.querySelector('[data-prodbar-track]');
    const pause = () => { pausedUntil = Date.now() + 6000; };
    track.addEventListener('pointerdown', pause); track.addEventListener('wheel', pause, {passive: true}); track.addEventListener('mouseenter', () => { pausedUntil = Date.now() + 600000; }); track.addEventListener('mouseleave', () => { pausedUntil = Date.now() + 1500; });
    startTicker(track);
    return bar;
  }
  function remove() { bar?.remove(); bar = null; document.body.classList.remove('has-z19-prodbar'); cancelAnimationFrame(ticker); ticker = null; }

  // "Passando informação": quando os números não cabem na tela, a faixa anda devagar (para ao tocar; respeita "reduzir movimento").
  function startTicker(track) {
    cancelAnimationFrame(ticker);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let direction = 1, last = 0;
    const step = time => {
      ticker = requestAnimationFrame(step);
      if (!track.isConnected) return cancelAnimationFrame(ticker);
      const max = track.scrollWidth - track.clientWidth;
      if (max <= 4 || Date.now() < pausedUntil || document.hidden) { last = time; return; }
      const dt = Math.min(64, time - (last || time)); last = time;
      track.scrollLeft += direction * dt * 0.03;
      if (track.scrollLeft >= max - 1) { direction = -1; pausedUntil = Date.now() + 2500; }
      else if (track.scrollLeft <= 0) { direction = 1; pausedUntil = Date.now() + 2500; }
    };
    ticker = requestAnimationFrame(step);
  }

  function paint() {
    const root = ensure(); if (!root) return;
    const track = root.querySelector('[data-prodbar-track]');
    if (!counts) { track.innerHTML = `<span class="z19-prodbar-wait">${failed ? 'Números da produção indisponíveis agora' : 'Carregando…'}</span>`; return; }
    track.innerHTML = items().map(item => {
      const n = Number(counts[item.key]) || 0;
      const arts = Number(counts.arts_to_print) || 0, extra = item.key === 'print' && arts ? `<small>${arts} arte${arts === 1 ? '' : 's'}</small>` : '';
      return `<button type="button" class="z19-prodbar-item tone-${item.tone}${n ? '' : ' is-zero'}" data-prodbar="${item.key}"><span>${item.icon} ${item.label}</span><b>${n}</b>${extra}</button>`;
    }).join('');
    track.querySelectorAll('[data-prodbar]').forEach(button => button.onclick = () => nav('/producao?f=' + button.dataset.prodbar));
  }

  async function refresh() {
    if (!isLogged() || !enabled()) { remove(); return; }
    try {
      const {data, error} = await supabase.rpc('zero19_production_board', {p_counts_only: true});
      if (error) throw error;
      counts = data?.counts || {}; failed = false;
    } catch (error) { failed = true; console.warn('barra da produção', error?.message || error); }
    paint();
  }

  window.addEventListener('z19-board-counts', event => { counts = event.detail || counts; failed = false; paint(); });
  window.addEventListener('z19-board-changed', () => void refresh());
  window.addEventListener('hashchange', () => setTimeout(paint, 0));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh(); });
  clearInterval(timer); timer = setInterval(() => { if (!document.hidden) void refresh(); }, 60000);
  return {refresh, paint, remove};
}
