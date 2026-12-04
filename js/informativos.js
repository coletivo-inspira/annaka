/**
 * Aba "Informativos" da Tela de Suporte: avisos do evento, guias "resolva
 * sozinho" da maquininha e orientações da Vigilância Sanitária, lidos de
 * `data/informativos.json`.
 *
 * `#informativos` abre a aba; `#info-<id>` abre a aba já com aquele informativo
 * aberto (ex.: `#info-bobina`). O botão "Chamar suporte" de um guia volta para
 * o formulário com a solicitação marcada.
 */
import { $, $$, escapeHtml } from './utils.js';

const TABS = { suporte: 'tab-suporte', informativos: 'tab-informativos' };
const HASH_ABA = '#informativos';
const ITEM_PREFIX = 'info-';

/** Texto do JSON com `**negrito**`, sempre escapado antes. */
export function inline(text) {
  return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function renderHorarios(evento) {
  const horarios = evento?.horarios || [];
  if (!horarios.length) return '';
  return `<ul class="info-hours">${horarios
    .map((h) => `<li><span>${escapeHtml(h.dias)}</span><strong>${escapeHtml(h.horario)}</strong></li>`)
    .join('')}</ul>`;
}

export function renderItem(item, evento = null) {
  const parts = [];
  if (item.texto) parts.push(`<p class="info-item__text">${inline(item.texto)}</p>`);
  if (item.horariosDoEvento) parts.push(renderHorarios(evento));
  if (item.topicos?.length) parts.push(`<ul class="info-list">${item.topicos.map((t) => `<li>${inline(t)}</li>`).join('')}</ul>`);
  if (item.passos?.length) parts.push(`<ol class="info-steps">${item.passos.map((p) => `<li>${inline(p)}</li>`).join('')}</ol>`);
  if (item.atencao) parts.push(`<p class="info-alert"><span aria-hidden="true">⚠️</span> ${inline(item.atencao)}</p>`);
  if (item.imagem?.src) {
    parts.push(`
      <a class="info-figure" href="${escapeHtml(item.imagem.src)}" target="_blank" rel="noopener">
        <img src="${escapeHtml(item.imagem.src)}" alt="${escapeHtml(item.imagem.alt || item.titulo)}" loading="lazy" decoding="async" />
        <span class="info-figure__hint"><span aria-hidden="true">🔍</span> Toque para ampliar</span>
      </a>`);
  }
  const actions = [];
  if (item.pdf?.href) {
    actions.push(`<a class="btn btn--wine info-action" href="${escapeHtml(item.pdf.href)}" target="_blank" rel="noopener"><span aria-hidden="true">📄</span> ${escapeHtml(item.pdf.rotulo || 'Abrir PDF')}</a>`);
  }
  if (item.chamarSuporte?.tipo) {
    const { tipo, opcao = '', rotulo = 'Chamar suporte' } = item.chamarSuporte;
    actions.push(`<button type="button" class="btn btn--gold info-action" data-chamar-tipo="${escapeHtml(tipo)}" data-chamar-opcao="${escapeHtml(opcao)}"><span aria-hidden="true">🛠️</span> ${escapeHtml(rotulo)}</button>`);
  }
  if (actions.length) parts.push(`<div class="info-actions">${actions.join('')}</div>`);

  return `
    <details class="info-item glass" id="${ITEM_PREFIX}${escapeHtml(item.id)}"${item.aberto ? ' open' : ''}>
      <summary class="info-item__summary">
        <span class="info-item__icon" aria-hidden="true">${escapeHtml(item.icone || '📌')}</span>
        <span class="info-item__title">${escapeHtml(item.titulo)}</span>
      </summary>
      <div class="info-item__body">${parts.join('')}</div>
    </details>`;
}

export function renderInformativos(data, evento = null) {
  const secoes = data?.secoes || [];
  const nav = `
    <nav class="info-nav" aria-label="Assuntos dos informativos">
      ${secoes.map((s) => `<a class="info-nav__link" href="#secao-${escapeHtml(s.id)}"><span aria-hidden="true">${escapeHtml(s.icone || '')}</span> ${escapeHtml(s.titulo)}</a>`).join('')}
    </nav>`;
  const body = secoes.map((s) => `
    <section class="info-section" id="secao-${escapeHtml(s.id)}" aria-labelledby="secao-${escapeHtml(s.id)}-titulo">
      <h2 class="info-section__title" id="secao-${escapeHtml(s.id)}-titulo"><span aria-hidden="true">${escapeHtml(s.icone || '')}</span> ${escapeHtml(s.titulo)}</h2>
      ${s.intro ? `<p class="info-section__intro">${inline(s.intro)}</p>` : ''}
      <div class="info-items">${(s.itens || []).map((item) => renderItem(item, evento)).join('')}</div>
    </section>`).join('');
  return nav + body;
}

/* ---------------------------------------------------------------------------
   Abas
   --------------------------------------------------------------------------- */
let tabs = [];

function panelOf(tab) {
  return document.getElementById(tab.getAttribute('aria-controls'));
}

export function mostrarAba(nome, { focus = false, updateHash = true } = {}) {
  const ativa = document.getElementById(TABS[nome]) || tabs[0];
  if (!ativa) return;
  tabs.forEach((tab) => {
    const selected = tab === ativa;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panelOf(tab).hidden = !selected;
  });
  if (focus) ativa.focus();
  if (updateHash) {
    const url = new URL(window.location.href);
    url.hash = nome === 'informativos' ? HASH_ABA : '';
    window.history.replaceState(null, '', url);
  }
}

/** Abre a aba pedida pelo endereço; com `#info-<id>`, abre e mostra o informativo. */
function applyHash() {
  const { hash } = window.location;
  if (hash === HASH_ABA || hash.startsWith(`#${ITEM_PREFIX}`) || hash.startsWith('#secao-')) {
    mostrarAba('informativos', { updateHash: false });
    const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    if (target && target !== document.getElementById('painel-informativos')) {
      if (target.tagName === 'DETAILS') target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    }
  } else if (hash === '#suporte') {
    mostrarAba('suporte', { updateHash: false });
  }
}

function setupTabs() {
  tabs = $$('[role="tab"]', $('#support-tabs'));
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => {
      const nome = tab.id === TABS.informativos ? 'informativos' : 'suporte';
      mostrarAba(nome);
    });
    tab.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length];
      mostrarAba(next.id === TABS.informativos ? 'informativos' : 'suporte', { focus: true });
    });
  });
  window.addEventListener('hashchange', applyHash);
  applyHash();
}

async function loadJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

/**
 * `evento` é uma promessa com o `data/evento.json` (para os horários); se falhar,
 * os informativos aparecem sem o quadro de horários. `onChamarSuporte(tipo, opcao)`
 * recebe o pedido do botão "Chamar suporte".
 */
export async function setupInformativos({ evento, onChamarSuporte } = {}) {
  setupTabs();
  const status = $('#informativos-status');
  const content = $('#informativos-conteudo');
  if (!status || !content) return;

  content.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-chamar-tipo]');
    if (!btn) return;
    mostrarAba('suporte');
    onChamarSuporte?.(btn.dataset.chamarTipo, btn.dataset.chamarOpcao || null);
  });

  try {
    const [data, ev] = await Promise.all([
      loadJson('./data/informativos.json'),
      Promise.resolve(evento).catch(() => null),
    ]);
    content.innerHTML = renderInformativos(data, ev);
    status.textContent = '';
    status.hidden = true;
    applyHash();
  } catch (err) {
    console.error(err);
    status.classList.add('app-status--error');
    status.textContent = 'Não foi possível carregar os informativos. Verifique a internet e recarregue a página.';
  }
}
