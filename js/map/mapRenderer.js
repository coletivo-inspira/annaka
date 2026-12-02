/**
 * Renderização das 28 barracas no SVG: marcador arredondado na cor da categoria,
 * sombra suave, número nítido e ícone vetorial sempre reto (só o retângulo gira).
 * Também cuida do tooltip "Barraca XX • Nome" e das legendas de categoria.
 */
import { escapeHtml } from '../utils.js';

const GLYPH_ATTRS = {
  path: ['d', 'opacity'],
  circle: ['cx', 'cy', 'r', 'opacity'],
  rect: ['x', 'y', 'width', 'height', 'rx', 'opacity'],
};

/** Monta o ícone da categoria a partir de data/categorias.json (lista branca de tags/atributos). */
export function glyphMarkup(category) {
  return (category.glyph || []).map((shape) => {
    const allowed = GLYPH_ATTRS[shape.tag];
    if (!allowed) return '';
    const attrs = allowed
      .filter((name) => shape[name] !== undefined)
      .map((name) => `${name}="${escapeHtml(shape[name])}"`);
    const fill = shape.fill === 'categoria' ? category.cor : (shape.fill || '#FFFFFF');
    attrs.push(`fill="${escapeHtml(fill)}"`);
    return `<${shape.tag} ${attrs.join(' ')}/>`;
  }).join('');
}

/**
 * @param {SVGGElement} layer
 * @param {object} ctx
 * @returns {number} quantidade de barracas que casam com o filtro atual
 */
export function renderBooths(layer, ctx) {
  const { exhibitors, getCategory, selectedId, editorMode, hasFilter, matches, matchCount } = ctx;
  let total = 0;

  layer.innerHTML = exhibitors.map((exp) => {
    const category = getCategory(exp.category);
    const isMatch = matches(exp);
    if (isMatch) total += 1;
    const isSelected = selectedId === exp.id;
    const w = Number(exp.w) || 26;
    const h = Number(exp.h) || 26;
    const hw = w / 2;
    const hh = h / 2;
    const angle = Number(exp.angle) || 0;
    const iconScale = (Math.min(w, h) / 26) * 0.9;
    const count = hasFilter && isMatch ? matchCount(exp) : 0;
    const showPulse = isSelected || (hasFilter && isMatch);
    const classes = [
      'booth',
      hasFilter && !isMatch ? 'is-dimmed' : '',
      isSelected ? 'is-selected' : '',
      editorMode ? 'is-editing' : '',
    ].filter(Boolean).join(' ');
    const label = `Barraca ${exp.code} — ${exp.name} (${category.label})${editorMode ? '. Setas movem a barraca.' : ''}`;

    return `
      <g class="${classes}" data-id="${escapeHtml(exp.id)}" transform="translate(${exp.x} ${exp.y})"
         tabindex="${hasFilter && !isMatch ? '-1' : '0'}" role="button" aria-label="${escapeHtml(label)}">
        <g class="booth__card">
          ${showPulse ? `<rect class="booth__pulse" x="${-hw - 3.5}" y="${-hh - 3.5}" width="${w + 7}" height="${h + 7}" rx="9.5"
              transform="rotate(${angle})" fill="none" stroke="${isSelected ? '#F4C453' : '#B88116'}" stroke-width="2.2"/>` : ''}
          <rect class="booth__tile" x="${-hw}" y="${-hh}" width="${w}" height="${h}" rx="7.5" transform="rotate(${angle})"
                fill="${escapeHtml(category.cor)}" stroke="${isSelected ? '#F4C453' : escapeHtml(category.corBorda)}"
                stroke-width="${isSelected ? 1.8 : 0.9}" filter="url(#stallShadow)"/>
          <rect class="booth__sheen" x="${-hw + 1}" y="${-hh + 1}" width="${w - 2}" height="${(h - 2) / 2}" rx="6.5" transform="rotate(${angle})" fill="url(#boothSheen)"/>
          <g transform="translate(0 ${(-hh * 0.27).toFixed(2)}) scale(${iconScale.toFixed(3)})">${glyphMarkup(category)}</g>
          <text class="booth__code" x="0" y="${(hh - 3).toFixed(2)}" text-anchor="middle" fill="#FFFFFF" font-size="${(7.2 * Math.min(w, h) / 26).toFixed(2)}">${escapeHtml(exp.code)}</text>
          ${count > 0 ? `
            <circle cx="${hw - 1}" cy="${-hh + 1}" r="5.5" fill="#FDE047" stroke="#78350F" stroke-width="0.9"/>
            <text class="booth__badge-text" x="${hw - 1}" y="${-hh + 3.4}" text-anchor="middle" fill="#78350F" font-size="6.5">${count > 99 ? '99' : count}</text>` : ''}
          ${editorMode ? `<circle cx="${hw - 2}" cy="${hh - 2}" r="2.4" fill="#FDE047" stroke="#78350F" stroke-width="0.5"/>` : ''}
        </g>
      </g>`;
  }).join('');

  return total;
}

export function renderLegends(containers, categorias) {
  const items = categorias.map((cat) => `
    <span class="map-legend__item"><img class="cat-icon" src="${escapeHtml(cat.icone)}" alt="" width="14" height="14" />${escapeHtml(cat.labelCurto)}</span>
  `).join('');
  containers.forEach((el, i) => {
    if (el) el.innerHTML = `${i === 0 ? '<span class="map-legend__title">Categorias:</span>' : ''}${items}`;
  });
}

export function createTooltip({ frame, tooltip, codeEl, nameEl }) {
  function show(exp, clientX, clientY) {
    const rect = frame.getBoundingClientRect();
    codeEl.textContent = `Barraca ${exp.code}`;
    nameEl.textContent = exp.name;
    tooltip.hidden = false;
    const half = tooltip.offsetWidth / 2;
    const left = Math.min(rect.width - half - 8, Math.max(half + 8, clientX - rect.left));
    const top = Math.max(tooltip.offsetHeight + 16, clientY - rect.top);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  }
  function hide() {
    tooltip.hidden = true;
  }
  return { show, hide };
}
