/**
 * Gaveta lateral com o cardápio da barraca agrupado por subcategoria.
 * No Modo Editor também exibe o painel de edição da barraca.
 */
import { $, createDialog, escapeHtml, formatBRL, itemNameMatches } from '../utils.js';
import { getCategory, getExhibitor, isInRoteiro, setState, state, subscribe } from '../state.js';
import { bindEditorPanel, renderEditorPanel } from '../map/mapEditor.js';

import { renderProductMedia } from '../productMedia.js';

let dialog = null;
let currentId = null;
const el = {};

export function initDrawer({ onFocusMap }) {
  const root = document.getElementById('exhibitor-drawer');
  Object.assign(el, {
    root,
    booth: $('#drawer-booth', root),
    cat: $('#drawer-cat', root),
    title: $('#drawer-title', root),
    subtitle: $('#drawer-subtitle', root),
    zone: $('#drawer-zone', root),
    editor: $('#drawer-editor', root),
    note: $('#drawer-note', root),
    menu: $('#drawer-menu', root),
    body: $('#drawer-body', root),
  });

  dialog = createDialog(root, {
    initialFocus: '.drawer__close',
    onClose: () => {
      currentId = null;
    },
  });

  $('#drawer-focus-map', root).addEventListener('click', () => {
    const id = currentId;
    dialog.close({ restoreFocus: false });
    onFocusMap(id);
  });

  enableSwipeToClose($('#drawer-header', root), $('.drawer__panel', root));

  bindEditorPanel(el.editor, {
    getCurrentId: () => currentId,
    onRerender: () => renderHeader(getExhibitor(currentId)),
  });

  subscribe((changed, meta) => {
    if (!dialog.isOpen) return;
    if (!getExhibitor(currentId)) {
      dialog.close();
      return;
    }
    if (meta.keepDrawer) return;
    if (['exhibitors', 'roteiro', 'editorMode', 'query'].some((k) => changed.has(k))) render({ keepScroll: true });
  });
}

/** Bottom sheet no celular: arrastar o cabeçalho para baixo fecha a gaveta. */
function enableSwipeToClose(handle, panel) {
  let start = null;
  const isSheet = () => window.matchMedia('(max-width: 767px)').matches;
  handle.addEventListener('pointerdown', (event) => {
    if (!isSheet() || event.target.closest('button')) return;
    start = { y: event.clientY, id: event.pointerId, dy: 0 };
    panel.classList.add('is-dragging');
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', (event) => {
    if (!start || event.pointerId !== start.id) return;
    start.dy = Math.max(0, event.clientY - start.y);
    panel.style.transform = `translateY(${start.dy}px)`;
  });
  const end = (event) => {
    if (!start || event.pointerId !== start.id) return;
    const { dy } = start;
    start = null;
    panel.classList.remove('is-dragging');
    panel.style.transform = '';
    if (dy > 110) dialog.close();
  };
  handle.addEventListener('pointerup', end);
  handle.addEventListener('pointercancel', end);
}

export function openDrawer(id) {
  if (!getExhibitor(id)) return;
  currentId = id;
  setState({ selectedId: id });
  render();
  el.body.scrollTop = 0;
  dialog.open();
}

export function closeDrawer() {
  dialog?.close();
}

export const currentDrawerId = () => (dialog?.isOpen ? currentId : null);

/** Atualiza X/Y no painel enquanto a barraca é arrastada no mapa. */
export function syncEditorPosition(exp) {
  if (!dialog?.isOpen || exp.id !== currentId) return;
  const x = $('#ed-x', el.editor);
  const y = $('#ed-y', el.editor);
  if (x) x.value = exp.x;
  if (y) y.value = exp.y;
}

function renderHeader(exp) {
  if (!exp) return;
  const category = getCategory(exp.category);
  el.booth.textContent = `BARRACA ${exp.code}`;
  el.cat.textContent = category.label;
  el.title.textContent = exp.name;
  el.subtitle.textContent = exp.subtitle || '';
  el.zone.textContent = exp.zone ? `📍 ${exp.zone}` : '';
}

function render({ keepScroll = false } = {}) {
  const exp = getExhibitor(currentId);
  if (!exp) return;
  const scroll = el.body.scrollTop;
  renderHeader(exp);

  el.editor.hidden = !state.editorMode;
  el.editor.innerHTML = state.editorMode ? renderEditorPanel(exp) : '';

  el.note.hidden = !exp.note;
  el.note.textContent = exp.note ? `ℹ️ ${exp.note}` : '';

  el.menu.innerHTML = exp.items.length ? renderMenu(exp) : `
    <div class="drawer-empty">
      <div class="empty-state__icon" aria-hidden="true">🍽️</div>
      <p class="empty-state__title">Cardápio detalhado em breve</p>
      <p class="muted">Consulte os sabores e valores diretamente na Barraca ${escapeHtml(exp.code)}.</p>
    </div>`;

  if (keepScroll) el.body.scrollTop = scroll;
}

function renderMenu(exp) {
  const groups = new Map();
  exp.items.forEach((item, idx) => {
    if (!groups.has(item.cat)) groups.set(item.cat, []);
    groups.get(item.cat).push({ item, idx });
  });

  return Array.from(groups.entries()).map(([subcat, rows]) => `
    <section class="menu-group" aria-label="${escapeHtml(subcat)}">
      <h4 class="menu-group__title"><span>${escapeHtml(subcat)}</span><span class="menu-group__count">${rows.length}</span></h4>
      <ul class="menu-group__list">
        ${rows.map(({ item, idx }) => {
          const saved = isInRoteiro(exp.id, item.name);
          const match = itemNameMatches(item, state.query);
          return `
            <li class="menu-row ${match ? 'is-match' : ''}">
              <span class="menu-row__product">${renderProductMedia(item, exp, { compact: true })}<span class="menu-row__name">${escapeHtml(item.name)}</span></span>
              <span class="menu-row__end">
                <span class="menu-row__price">${formatBRL(item.price)}</span>
                <button type="button" class="heart-btn" data-action="toggle-roteiro" data-exp="${escapeHtml(exp.id)}" data-idx="${idx}"
                  aria-pressed="${saved}" aria-label="${saved ? 'Remover do' : 'Adicionar ao'} Meu Roteiro: ${escapeHtml(item.name)}">${saved ? '✓' : '❤️'}</button>
              </span>
            </li>`;
        }).join('')}
      </ul>
    </section>`).join('');
}
