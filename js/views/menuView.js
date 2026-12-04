/**
 * Cardápio Geral Unificado: todos os itens do evento com busca, filtro por
 * categoria, ordenação por preço/nome/expositor e atalho "Ver no Mapa".
 */
import { escapeHtml, formatBRL, itemMatchesQuery } from '../utils.js';
import { getCategory, isInRoteiro, state } from '../state.js';

import { renderProductMedia } from '../productMedia.js';

const SORTERS = {
  'price-asc': (a, b) => a.item.price - b.item.price || a.item.name.localeCompare(b.item.name, 'pt-BR'),
  'price-desc': (a, b) => b.item.price - a.item.price || a.item.name.localeCompare(b.item.name, 'pt-BR'),
  'name-asc': (a, b) => a.item.name.localeCompare(b.item.name, 'pt-BR'),
  'exhibitor-asc': (a, b) => a.exp.name.localeCompare(b.exp.name, 'pt-BR') || a.item.name.localeCompare(b.item.name, 'pt-BR'),
};

export function collectMenuItems() {
  const rows = [];
  state.exhibitors.forEach((exp) => {
    if (state.category !== 'all' && exp.category !== state.category) return;
    const categoryLabel = getCategory(exp.category).label;
    exp.items.forEach((item, idx) => {
      if (itemMatchesQuery(item, exp, state.query, categoryLabel)) rows.push({ exp, item, idx });
    });
  });
  return rows.sort(SORTERS[state.sort] || SORTERS['price-asc']);
}

export function renderMenu() {
  const grid = document.getElementById('menu-grid');
  const stats = document.getElementById('menu-stats');
  const rows = collectMenuItems();
  const total = state.exhibitors.reduce((sum, exp) => sum + exp.items.length, 0);

  stats.textContent = rows.length === total
    ? `${total} itens no cardápio oficial de ${state.exhibitors.length} expositores.`
    : `${rows.length} ${rows.length === 1 ? 'item encontrado' : 'itens encontrados'} de ${total} no cardápio oficial.`;

  if (!rows.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <p class="empty-state__icon" aria-hidden="true">🔎</p>
        <p class="empty-state__title">Nenhum item encontrado com esses filtros.</p>
        <button type="button" class="btn btn--soft btn--sm" data-action="clear-filters" style="margin-top:.5rem">Limpar filtros</button>
      </div>`;
    return;
  }

  grid.innerHTML = rows.map(({ exp, item, idx }) => {
    const category = getCategory(exp.category);
    const saved = isInRoteiro(exp.id, item.name);
    return `
      <article class="card product-card">
        ${renderProductMedia(item, exp)}
        <div>
          <div class="card__top">
            <span class="tag" style="background:${escapeHtml(category.corSuave)};color:${escapeHtml(category.corTextoSuave)}">${escapeHtml(item.cat)}</span>
            <span class="tag tag--booth">Barraca ${escapeHtml(exp.code)}</span>
          </div>
          <h3 class="card__title">${escapeHtml(item.name)}</h3>
          <p class="card__meta">${escapeHtml(exp.name)}</p>
        </div>
        <div class="card__bottom">
          <span class="card__price">${formatBRL(item.price)}</span>
          <span class="card__actions">
            <button type="button" class="btn btn--soft btn--sm" data-action="focus-map" data-exp="${escapeHtml(exp.id)}"
              aria-label="Ver Barraca ${escapeHtml(exp.code)} (${escapeHtml(exp.name)}) no mapa">📍 Ver no Mapa</button>
            <button type="button" class="btn btn--wine btn--sm fav-btn" data-action="toggle-roteiro" data-exp="${escapeHtml(exp.id)}" data-idx="${idx}"
              aria-pressed="${saved}" aria-label="${saved ? 'Remover do' : 'Adicionar ao'} Meu Roteiro: ${escapeHtml(item.name)}">${saved ? '✓ Salvo' : '+ ❤️'}</button>
          </span>
        </div>
      </article>`;
  }).join('');
}
