/**
 * Ponto de entrada (ES Module): carrega os JSONs de ./data, inicializa o estado,
 * conecta mapa, abas, busca, gaveta, roteiro e Modo Editor.
 */
import { $, $$, debounce, escapeHtml, exhibitorMatches, itemNameMatches, normalizeText, showToast } from './utils.js';
import { TABS, getCategory, getExhibitor, initState, setHeroCollapsed, setState, state, subscribe, toggleRoteiro } from './state.js';
import { createMapEngine } from './map/mapEngine.js';
import { createTooltip, renderBooths, renderLegends } from './map/mapRenderer.js';
import { askRestoreDefault, consumeDragClick, copyExhibitorsJson, downloadExhibitorsJson, initBoothDrag, openImportDialog } from './map/mapEditor.js';
import { initDrawer, openDrawer, syncEditorPosition } from './views/drawerView.js';
import { renderMenu } from './views/menuView.js';
import { renderExhibitors } from './views/exhibitorsView.js';
import { bindStaticLinks, renderFooter, renderInfo } from './views/infoView.js';
import { initRoteiro, openRoteiro } from './views/roteiroView.js';

/** Região inicial da câmera: Igrejinha + faixa das 28 barracas + entrada. */
const HOME_BOUNDS = { x: 250, y: 120, w: 610, h: 510 };
/** Área do desenho garantidamente preenchida (lagoa/margens/avenidas); a câmera nunca sai dela. */
const WORLD_BOUNDS = { x: -250, y: -200, w: 1700, h: 1250 };

let engine = null;
let tooltip = null;

async function loadJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function boot() {
  setupTheme();
  const status = document.getElementById('app-status');
  try {
    const [evento, categorias, expositores] = await Promise.all([
      loadJson('./data/evento.json'),
      loadJson('./data/categorias.json'),
      loadJson('./data/expositores.json'),
    ]);
    initState({ evento, categorias, expositores });
  } catch (err) {
    console.error(err);
    status.classList.add('app-status--error');
    status.innerHTML = `Não foi possível carregar os dados do evento.<br><small>${escapeHtml(err.message)}. Se estiver abrindo o arquivo localmente, use um servidor (ex.: <code>python3 -m http.server 8080</code>).</small>`;
    return;
  }
  status.textContent = '';

  trackHeaderHeight();
  bindStaticLinks(state.evento);
  renderInfo(state.evento);
  renderFooter(state.evento);
  renderLegends([$('#map-legend'), $('#map-legend-mobile')], state.categorias);
  $$('[data-bind="total-expositores"]').forEach((el) => { el.textContent = state.exhibitors.length; });

  setupMap();
  initDrawer({ onFocusMap: focusBoothOnMap });
  initRoteiro({ onFocusMap: focusBoothOnMap });
  setupSearch();
  setupGlobalActions();
  subscribe(onStateChange);

  const params = new URLSearchParams(window.location.search);
  const editorAllowed = !state.evento.editor?.somenteComQueryString || params.has('editor');
  $('#btn-toggle-editor').hidden = !editorAllowed;

  renderChips();
  applyHero();
  applyEditorChrome();
  setTab(tabFromHash(), { force: true });
  window.addEventListener('hashchange', () => setTab(tabFromHash()));

  if (params.get('editor') === '1') setState({ editorMode: true });
  if (state.hasDraft && state.draftOutdated) {
    showToast('⚠️ Há um rascunho local mais antigo que a versão publicada. Use "Restaurar Padrão" para descartá-lo.', 6000);
  }
}

/* ---------------------------------------------------------------------------
   Tema claro/escuro (o <head> já aplicou o tema inicial antes da pintura)
   --------------------------------------------------------------------------- */
const THEME_KEY = 'annaka.natal.tema.v1';
const THEME_COLORS = { dark: '#3C0408', light: '#FBF3E6' };

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  const btn = $('#btn-toggle-theme');
  if (btn) {
    const isLight = theme === 'light';
    btn.setAttribute('aria-pressed', String(isLight));
    btn.setAttribute('aria-label', isLight ? 'Ativar tema escuro' : 'Ativar tema claro');
    btn.title = isLight ? 'Tema claro ativo — mudar para escuro' : 'Tema escuro ativo — mudar para claro';
  }
}

function setupTheme() {
  applyTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', (event) => {
    if (!storedTheme()) applyTheme(event.matches ? 'light' : 'dark');
  });
}

function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* sem persistência: o tema vale só nesta visita */
  }
  applyTheme(next);
  showToast(next === 'light' ? '☀️ Tema claro ativado' : '🌙 Tema escuro ativado');
}

/* ---------------------------------------------------------------------------
   Layout
   --------------------------------------------------------------------------- */
/** Alturas reais do header e da barra de filtros (fixos) para dimensionar o mapa no celular. */
function trackHeaderHeight() {
  const root = document.documentElement.style;
  const header = document.getElementById('site-header');
  const filters = document.getElementById('filter-bar');
  const update = () => {
    root.setProperty('--header-h', `${header.offsetHeight}px`);
    if (filters.offsetHeight) root.setProperty('--filter-h', `${filters.offsetHeight}px`);
  };
  const observer = new ResizeObserver(update);
  observer.observe(header);
  observer.observe(filters);
  update();
}

function applyHero() {
  $('#hero-banner').hidden = state.heroCollapsed;
  $('#hero-collapsed-bar').hidden = !state.heroCollapsed;
}

function applyEditorChrome() {
  $('#editor-toolbar').hidden = !state.editorMode;
  $('#editor-draft-status').hidden = !state.hasDraft;
  const btn = $('#btn-toggle-editor');
  btn.setAttribute('aria-pressed', String(state.editorMode));
  btn.querySelector('.editor-toggle__label').textContent = state.editorMode ? 'Sair do Editor' : 'Editar Mapa';
}

/* ---------------------------------------------------------------------------
   Abas (com hash: #mapa, #cardapio, #expositores, #evento)
   --------------------------------------------------------------------------- */
function tabFromHash() {
  const hash = window.location.hash.replace('#', '');
  return TABS.includes(hash) ? hash : 'mapa';
}

function setTab(tab, { force = false } = {}) {
  if (!TABS.includes(tab)) tab = 'mapa';
  if (!force && tab === state.activeTab && !$(`#view-${tab}`).hidden) return;
  setState({ activeTab: tab });
  TABS.forEach((t) => { $(`#view-${t}`).hidden = t !== tab; });
  $$('[data-action="tab"][data-tab]').forEach((link) => {
    if (link.classList.contains('brand')) return;
    if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  $('#filter-bar').hidden = tab === 'evento';
  renderActiveView();
  if (tab === 'mapa') requestAnimationFrame(() => engine.ensureFitted());

  const main = document.getElementById('conteudo');
  const top = main.getBoundingClientRect().top + window.scrollY - document.getElementById('site-header').offsetHeight - 70;
  if (window.scrollY > top) window.scrollTo({ top: Math.max(0, top) });
}

function renderActiveView() {
  if (state.activeTab === 'mapa') renderMap();
  if (state.activeTab === 'cardapio') renderMenu();
  if (state.activeTab === 'expositores') renderExhibitors();
}

/* ---------------------------------------------------------------------------
   Mapa
   --------------------------------------------------------------------------- */
const matchesFilters = (exp) => exhibitorMatches(exp, state, getCategory(exp.category).label);

function renderMap() {
  const hasFilter = state.category !== 'all' || Boolean(state.query);
  const total = renderBooths($('#map-booths-layer'), {
    exhibitors: state.exhibitors,
    getCategory,
    selectedId: state.selectedId,
    editorMode: state.editorMode,
    hasFilter,
    matches: matchesFilters,
    matchCount: (exp) => (state.query ? exp.items.filter((item) => itemNameMatches(item, state.query)).length : 0),
  });
  $('#map-match-counter').textContent = hasFilter
    ? `${total} de ${state.exhibitors.length} barracas encontradas`
    : `${state.exhibitors.length} barracas no mapa`;
}

function boundsOf(list) {
  const xs = list.flatMap((e) => [e.x - e.w / 2, e.x + e.w / 2]);
  const ys = list.flatMap((e) => [e.y - e.h / 2, e.y + e.h / 2]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

function setupMap() {
  const viewport = $('#map-viewport');
  const layer = $('#map-booths-layer');
  engine = createMapEngine({ svg: $('#event-map-svg'), camera: $('#map-camera'), viewport, homeBounds: HOME_BOUNDS, worldBounds: WORLD_BOUNDS });
  tooltip = createTooltip({ frame: $('.map-frame'), tooltip: $('#map-tooltip'), codeEl: $('#tooltip-code'), nameEl: $('#tooltip-name') });
  engine.onChange(() => tooltip.hide());

  initBoothDrag({ layer, engine, onMove: syncEditorPosition });

  const boothFrom = (target) => {
    const g = target.closest?.('.booth');
    return g ? getExhibitor(g.dataset.id) : null;
  };

  layer.addEventListener('click', (event) => {
    const exp = boothFrom(event.target);
    if (!exp) return;
    if (consumeDragClick()) return;
    if (!state.editorMode && engine.didMove()) return;
    tooltip.hide();
    openDrawer(exp.id);
  });

  // Toque próximo a uma barraca (até 24px) também a abre: alvo efetivo ≥ 44px no celular.
  viewport.addEventListener('click', (event) => {
    if (event.target.closest('.booth') || engine.didMove()) return;
    const exp = nearestBooth(event.clientX, event.clientY, 24);
    if (!exp) return;
    tooltip.hide();
    openDrawer(exp.id);
  });

  layer.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const exp = boothFrom(event.target);
    if (!exp) return;
    event.preventDefault();
    openDrawer(exp.id);
  });

  layer.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const exp = boothFrom(event.target);
    if (exp && !viewport.classList.contains('is-panning')) tooltip.show(exp, event.clientX, event.clientY);
  });
  layer.addEventListener('pointerout', (event) => {
    if (!event.relatedTarget || !event.relatedTarget.closest?.('.booth')) tooltip.hide();
  });
  layer.addEventListener('focusin', (event) => {
    const exp = boothFrom(event.target);
    if (!exp) return;
    const r = event.target.getBoundingClientRect();
    tooltip.show(exp, r.left + r.width / 2, r.top);
  });
  layer.addEventListener('focusout', () => tooltip.hide());
}

function nearestBooth(clientX, clientY, maxDistance) {
  let best = null;
  let bestDist = maxDistance;
  state.exhibitors.forEach((exp) => {
    if ((state.category !== 'all' || state.query) && !matchesFilters(exp)) return;
    const p = engine.worldToClient(exp.x, exp.y);
    const dist = Math.hypot(p.x - clientX, p.y - clientY);
    if (dist < bestDist) {
      best = exp;
      bestDist = dist;
    }
  });
  return best;
}

function focusBoothOnMap(id) {
  const exp = getExhibitor(id);
  if (!exp) return;
  if (window.location.hash !== '#mapa') window.history.pushState(null, '', '#mapa');
  setTab('mapa');
  setState({ selectedId: exp.id });
  requestAnimationFrame(() => {
    engine.ensureFitted();
    engine.centerOn(exp.x, exp.y, 2.4);
    $('.map-frame').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $(`#map-booths-layer .booth[data-id="${CSS.escape(exp.id)}"]`)?.focus({ preventScroll: true });
  });
}

/** Busca destaca e centraliza: 1 resultado → zoom na barraca; vários → enquadra todos. */
function frameSearchResults() {
  if (state.activeTab !== 'mapa' || !state.query) return;
  const list = state.exhibitors.filter(matchesFilters);
  if (list.length === 1) engine.centerOn(list[0].x, list[0].y, 2.4);
  else if (list.length > 1) engine.fitBounds(boundsOf(list), { padding: 48, maxFitScale: 2.6 });
}

/* ---------------------------------------------------------------------------
   Busca e categorias
   --------------------------------------------------------------------------- */
function setupSearch() {
  const input = $('#global-search');
  const clearBtn = $('#btn-clear-search');
  const apply = debounce(() => {
    setState({ query: normalizeText(input.value) });
    frameSearchResults();
  }, 160);
  input.addEventListener('input', () => {
    clearBtn.hidden = !input.value;
    apply();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && input.value) {
      event.preventDefault();
      clearSearch();
    }
  });
  $('#menu-sort').addEventListener('change', (event) => setState({ sort: event.target.value }));
}

function clearSearch() {
  const input = $('#global-search');
  input.value = '';
  $('#btn-clear-search').hidden = true;
  setState({ query: '' });
}

function renderChips() {
  const counts = state.exhibitors.reduce((acc, exp) => ({ ...acc, [exp.category]: (acc[exp.category] || 0) + 1 }), {});
  const chip = (id, label, icon, count) => `
    <button type="button" class="chip" data-action="select-category" data-category="${escapeHtml(id)}" aria-pressed="${state.category === id}">
      ${icon}<span>${escapeHtml(label)}</span><span class="chip__count">${count}</span>
    </button>`;
  const container = $('#category-chips');
  const hadFocus = container.contains(document.activeElement);
  container.innerHTML = [
    chip('all', 'Todos', '<span aria-hidden="true">✨</span>', state.exhibitors.length),
    ...state.categorias.map((cat) => chip(cat.id, cat.label, `<img class="cat-icon" src="${escapeHtml(cat.icone)}" alt="" width="18" height="18" />`, counts[cat.id] || 0)),
  ].join('');
  if (hadFocus) container.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
}

/* ---------------------------------------------------------------------------
   Ações globais (delegação de eventos — nada de onclick inline)
   --------------------------------------------------------------------------- */
function setupGlobalActions() {
  document.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action]');
    if (!el) return;
    const { action } = el.dataset;

    switch (action) {
      case 'tab':
        if (window.location.hash === `#${el.dataset.tab}`) {
          event.preventDefault();
          setTab(el.dataset.tab);
        }
        break;
      case 'select-category':
        setState({ category: el.dataset.category });
        break;
      case 'clear-search':
        clearSearch();
        $('#global-search').focus();
        break;
      case 'clear-filters':
        clearSearch();
        setState({ category: 'all' });
        break;
      case 'toggle-theme':
        toggleTheme();
        break;
      case 'toggle-hero':
        setHeroCollapsed(!state.heroCollapsed);
        requestAnimationFrame(() => $(state.heroCollapsed ? '#hero-collapsed-bar button' : '#hero-banner .hero__collapse')?.focus());
        break;
      case 'toggle-editor':
        setState({ editorMode: !state.editorMode });
        showToast(state.editorMode ? '✏️ Modo Editor ativado! Arraste as barracas ou clique para editar.' : 'Modo Visitante ativado.');
        break;
      case 'open-roteiro':
        openRoteiro();
        break;
      case 'focus-map':
        focusBoothOnMap(el.dataset.exp);
        break;
      case 'open-drawer':
        openDrawer(el.dataset.exp);
        break;
      case 'toggle-roteiro': {
        const exp = getExhibitor(el.dataset.exp);
        const item = exp?.items[Number(el.dataset.idx)];
        if (!item) break;
        const added = toggleRoteiro(exp, item);
        showToast(added ? `❤️ Adicionado ao roteiro: ${item.name}` : `Removido do roteiro: ${item.name}`);
        break;
      }
      case 'zoom-in':
        engine.zoomBy(1.25);
        break;
      case 'zoom-out':
        engine.zoomBy(1 / 1.25);
        break;
      case 'zoom-reset':
        setState({ selectedId: null });
        engine.reset();
        break;
      case 'editor-download':
        downloadExhibitorsJson();
        break;
      case 'editor-copy':
        copyExhibitorsJson();
        break;
      case 'editor-import':
        openImportDialog();
        break;
      case 'editor-reset':
        askRestoreDefault();
        break;
      default:
        break;
    }
  });
}

/* ---------------------------------------------------------------------------
   Reações a mudanças de estado
   --------------------------------------------------------------------------- */
function onStateChange(changed) {
  const has = (...keys) => keys.some((k) => changed.has(k));

  if (has('heroCollapsed')) applyHero();
  if (has('editorMode', 'hasDraft')) applyEditorChrome();
  if (has('category', 'exhibitors')) renderChips();

  if (state.activeTab === 'mapa' && has('exhibitors', 'category', 'query', 'selectedId', 'editorMode')) renderMap();
  if (state.activeTab === 'cardapio' && has('exhibitors', 'category', 'query', 'sort', 'roteiro')) renderMenu();
  if (state.activeTab === 'expositores' && has('exhibitors', 'category', 'query')) renderExhibitors();
}

boot();
