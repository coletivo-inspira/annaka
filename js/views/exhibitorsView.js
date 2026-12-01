/**
 * Diretório visual dos expositores com atalhos "Ver no Mapa" e "Cardápio".
 */
import { escapeHtml, exhibitorMatches, formatBRL } from '../utils.js';
import { getCategory, state } from '../state.js';

export function renderExhibitors() {
  const grid = document.getElementById('exhibitors-grid');
  const stats = document.getElementById('exhibitors-stats');
  const list = state.exhibitors
    .filter((exp) => exhibitorMatches(exp, state, getCategory(exp.category).label))
    .sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true }));

  stats.textContent = list.length === state.exhibitors.length
    ? `${list.length} expositores. Abra o cardápio completo ou localize a barraca no mapa.`
    : `${list.length} de ${state.exhibitors.length} expositores encontrados.`;

  if (!list.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <p class="empty-state__icon" aria-hidden="true">🔎</p>
        <p class="empty-state__title">Nenhum expositor encontrado.</p>
        <button type="button" class="btn btn--soft btn--sm" data-action="clear-filters" style="margin-top:.5rem">Limpar filtros</button>
      </div>`;
    return;
  }

  grid.innerHTML = list.map((exp) => {
    const category = getCategory(exp.category);
    const minPrice = exp.items.length ? Math.min(...exp.items.map((i) => i.price)) : null;
    return `
      <article class="card">
        <div>
          <div class="card__top">
            <span class="tag" style="background:${escapeHtml(category.corSuave)};color:${escapeHtml(category.corTextoSuave)}">
              <img class="cat-icon" src="${escapeHtml(category.icone)}" alt="" width="14" height="14" style="width:14px;height:14px" />${escapeHtml(category.label)}
            </span>
            <span class="tag tag--booth-dark">Barraca ${escapeHtml(exp.code)}</span>
          </div>
          <h3 class="card__title card__title--serif">${escapeHtml(exp.name)}</h3>
          <p class="card__meta">${escapeHtml(exp.subtitle)}</p>
          <p class="card__zone">📍 ${escapeHtml(exp.zone)}</p>
        </div>
        <div class="card__bottom">
          <p class="card__from">${minPrice !== null
            ? `A partir de <strong>${formatBRL(minPrice)}</strong>`
            : '<em>Ver no balcão</em>'}</p>
          <span class="card__actions">
            <button type="button" class="btn btn--soft btn--sm" data-action="focus-map" data-exp="${escapeHtml(exp.id)}"
              aria-label="Ver Barraca ${escapeHtml(exp.code)} no mapa">🗺️ Ver no Mapa</button>
            <button type="button" class="btn btn--wine btn--sm" data-action="open-drawer" data-exp="${escapeHtml(exp.id)}"
              aria-label="Abrir cardápio de ${escapeHtml(exp.name)}">Cardápio (${exp.items.length})</button>
          </span>
        </div>
      </article>`;
  }).join('');
}
