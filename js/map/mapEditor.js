/**
 * Modo Editor de Planta (gestão da produção):
 * - arrastar barracas no SVG (mouse/toque) ou movê-las pelas setas do teclado;
 * - editar nome, subtítulo, categoria, zona, X/Y, largura, altura, rotação e observação;
 * - trocar de lugar com outra barraca (swap de coordenadas e número);
 * - adicionar, editar e remover itens de cardápio;
 * - baixar/copiar/importar o expositores.json e restaurar o padrão publicado.
 */
import { $, askConfirm, copyText, createDialog, downloadFile, escapeHtml, formatExhibitorsJson, showToast } from '../utils.js';
import { commitExhibitors, getExhibitor, replaceExhibitors, restorePublished, sanitizeExhibitors, state } from '../state.js';

const ZONES = ['Faixa Oeste (Orla)', 'Alameda Igrejinha', 'Alameda Central'];
const SWAP_FIELDS = ['code', 'zone', 'x', 'y', 'w', 'h', 'angle'];

let suppressClick = false;

/** true (uma vez) se o último pointerup encerrou um arrasto — evita abrir a gaveta ao soltar. */
export function consumeDragClick() {
  const value = suppressClick;
  suppressClick = false;
  return value;
}

/* ---------------------------------------------------------------------------
   Arrastar barracas
   --------------------------------------------------------------------------- */
export function initBoothDrag({ layer, engine, onMove }) {
  let drag = null;

  layer.addEventListener('pointerdown', (event) => {
    if (!state.editorMode) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const g = event.target.closest('.booth');
    if (!g) return;
    const exp = getExhibitor(g.dataset.id);
    if (!exp) return;
    event.stopPropagation();
    event.preventDefault();
    const p = engine.clientToWorld(event.clientX, event.clientY);
    drag = { id: exp.id, g, exp, dx: p.x - exp.x, dy: p.y - exp.y, startX: event.clientX, startY: event.clientY, moved: false, pointerId: event.pointerId };
  });

  window.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
    drag.moved = true;
    drag.g.classList.add('is-dragging');
    const p = engine.clientToWorld(event.clientX, event.clientY);
    drag.exp.x = Math.round(p.x - drag.dx);
    drag.exp.y = Math.round(p.y - drag.dy);
    drag.g.setAttribute('transform', `translate(${drag.exp.x} ${drag.exp.y})`);
    onMove?.(drag.exp);
  }, { passive: true });

  const end = (event) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    const { moved, exp } = drag;
    drag = null;
    if (moved) {
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
      commitExhibitors();
      showToast(`Barraca ${exp.code} movida para X ${exp.x}, Y ${exp.y}`);
    }
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  layer.addEventListener('keydown', (event) => {
    if (!state.editorMode || !event.key.startsWith('Arrow')) return;
    const g = event.target.closest('.booth');
    const exp = g && getExhibitor(g.dataset.id);
    if (!exp) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    if (event.key === 'ArrowLeft') exp.x -= step;
    if (event.key === 'ArrowRight') exp.x += step;
    if (event.key === 'ArrowUp') exp.y -= step;
    if (event.key === 'ArrowDown') exp.y += step;
    g.setAttribute('transform', `translate(${exp.x} ${exp.y})`);
    onMove?.(exp);
    commitExhibitorsDebounced();
  });
}

let commitTimer = null;
function commitExhibitorsDebounced() {
  clearTimeout(commitTimer);
  commitTimer = setTimeout(() => commitExhibitors(), 350);
}

/* ---------------------------------------------------------------------------
   Painel de edição (renderizado dentro da gaveta)
   --------------------------------------------------------------------------- */
export function renderEditorPanel(exp) {
  const cats = state.categorias.map((c) => `<option value="${escapeHtml(c.id)}" ${c.id === exp.category ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('');
  const zones = Array.from(new Set([...ZONES, exp.zone].filter(Boolean)))
    .map((z) => `<option value="${escapeHtml(z)}" ${z === exp.zone ? 'selected' : ''}>${escapeHtml(z)}</option>`).join('');
  const others = [...state.exhibitors]
    .filter((o) => o.id !== exp.id)
    .sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true }))
    .map((o) => `<option value="${escapeHtml(o.id)}">Barraca ${escapeHtml(o.code)} — ${escapeHtml(o.name)}</option>`).join('');
  const subcats = Array.from(new Set(state.exhibitors.flatMap((e) => e.items.map((i) => i.cat)))).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const numberField = (prop, label, extra = '') => `
    <label class="field"><span class="field__label">${label}</span>
      <input class="input" type="number" data-ed-prop="${prop}" id="ed-${prop}" value="${escapeHtml(exp[prop] ?? 0)}" ${extra} /></label>`;

  const itemRows = exp.items.map((item, idx) => `
    <div class="editor-item" data-idx="${idx}">
      <input class="input" type="text" list="ed-subcats" data-ed-item="cat" value="${escapeHtml(item.cat)}" aria-label="Subcategoria do item ${idx + 1}" />
      <input class="input" type="text" data-ed-item="name" value="${escapeHtml(item.name)}" aria-label="Nome do item ${idx + 1}" />
      <input class="input" type="number" min="0" step="0.5" inputmode="decimal" data-ed-item="price" value="${escapeHtml(item.price)}" aria-label="Preço do item ${idx + 1} em reais" />
      <button type="button" class="editor-item__del" data-ed-action="remove-item" aria-label="Remover ${escapeHtml(item.name)}">✕</button>
    </div>`).join('');

  return `
    <p class="editor-panel__title">⚙️ Editar Barraca ${escapeHtml(exp.code)} no mapa</p>
    <div class="editor-grid">
      <label class="field editor-grid__full"><span class="field__label">Nome do expositor</span>
        <input class="input" type="text" data-ed-text="name" value="${escapeHtml(exp.name)}" /></label>
      <label class="field editor-grid__full"><span class="field__label">Subtítulo / descrição</span>
        <input class="input" type="text" data-ed-text="subtitle" value="${escapeHtml(exp.subtitle)}" /></label>
      <label class="field"><span class="field__label">Categoria (cor e ícone)</span>
        <select class="select" data-ed-text="category">${cats}</select></label>
      <label class="field"><span class="field__label">Zona</span>
        <select class="select" data-ed-text="zone">${zones}</select></label>
    </div>
    <div class="editor-grid editor-grid--4">
      ${numberField('x', 'Pos X')}
      ${numberField('y', 'Pos Y')}
      ${numberField('w', 'Largura', 'min="12" max="80"')}
      ${numberField('h', 'Altura', 'min="12" max="80"')}
    </div>
    <div class="editor-grid">
      ${numberField('angle', 'Rotação (°)', 'step="5" min="-180" max="180"')}
      <label class="field"><span class="field__label">Observação (opcional)</span>
        <input class="input" type="text" data-ed-text="note" value="${escapeHtml(exp.note || '')}" /></label>
    </div>

    <div class="editor-panel__section">
      <label class="field"><span class="field__label">🔁 Trocar de lugar com outra barraca (posição e número)</span>
        <select class="select" data-ed-action="swap"><option value="">Selecionar barraca…</option>${others}</select></label>
    </div>

    <div class="editor-panel__section">
      <p class="editor-panel__title">🍽️ Cardápio (${exp.items.length} itens)</p>
      <datalist id="ed-subcats">${subcats.map((c) => `<option value="${escapeHtml(c)}"></option>`).join('')}</datalist>
      <div class="editor-items">
        ${exp.items.length ? `<div class="editor-item editor-item--head" aria-hidden="true"><span>Subcategoria</span><span>Item</span><span>R$</span><span></span></div>` : ''}
        ${itemRows}
      </div>
      <div class="editor-item" data-new-item>
        <input class="input" type="text" list="ed-subcats" id="ed-new-cat" placeholder="Subcategoria" aria-label="Subcategoria do novo item" />
        <input class="input" type="text" id="ed-new-name" placeholder="Nome do produto" aria-label="Nome do novo item" />
        <input class="input" type="number" min="0" step="0.5" inputmode="decimal" id="ed-new-price" placeholder="R$" aria-label="Preço do novo item em reais" />
        <button type="button" class="btn btn--wine btn--sm" data-ed-action="add-item" aria-label="Adicionar item">+</button>
      </div>
    </div>`;
}

/** Liga os eventos do painel (delegação no contêiner, chamada uma única vez). */
export function bindEditorPanel(container, { getCurrentId, onRerender }) {
  container.addEventListener('change', (event) => {
    const exp = getExhibitor(getCurrentId());
    if (!exp) return;
    const t = event.target;

    if (t.dataset.edProp) {
      const value = Number(t.value);
      if (!Number.isFinite(value)) return;
      exp[t.dataset.edProp] = t.dataset.edProp === 'w' || t.dataset.edProp === 'h' ? Math.max(12, value) : value;
      commitExhibitors({ keepDrawer: true });
      return;
    }

    if (t.dataset.edText) {
      const prop = t.dataset.edText;
      const value = t.value.trim();
      if (prop === 'name' && !value) {
        t.value = exp.name;
        showToast('O nome não pode ficar vazio.');
        return;
      }
      if (prop === 'note' && !value) delete exp.note;
      else exp[prop] = value;
      if (prop === 'name') exp.shortName = value.slice(0, 16);
      const rerender = prop === 'category';
      commitExhibitors({ keepDrawer: !rerender });
      if (!rerender) onRerender?.({ headerOnly: true });
      return;
    }

    if (t.dataset.edAction === 'swap' && t.value) {
      const other = getExhibitor(t.value);
      if (!other) return;
      SWAP_FIELDS.forEach((field) => {
        const tmp = exp[field];
        exp[field] = other[field];
        other[field] = tmp;
      });
      commitExhibitors();
      showToast(`🔁 ${exp.name} agora está na Barraca ${exp.code} e ${other.name} na Barraca ${other.code}.`);
      return;
    }

    if (t.dataset.edItem) {
      const row = t.closest('[data-idx]');
      const item = row && exp.items[Number(row.dataset.idx)];
      if (!item) return;
      const prop = t.dataset.edItem;
      if (prop === 'price') {
        const price = Number(t.value);
        if (!Number.isFinite(price) || price < 0) {
          t.value = item.price;
          showToast('Preço inválido.');
          return;
        }
        item.price = Math.round(price * 100) / 100;
      } else {
        const value = t.value.trim();
        if (!value) {
          t.value = item[prop];
          return;
        }
        item[prop] = value;
      }
      commitExhibitors({ keepDrawer: true });
    }
  });

  container.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-ed-action]');
    if (!btn || btn.tagName === 'SELECT') return;
    const exp = getExhibitor(getCurrentId());
    if (!exp) return;

    if (btn.dataset.edAction === 'remove-item') {
      const idx = Number(btn.closest('[data-idx]').dataset.idx);
      const [removed] = exp.items.splice(idx, 1);
      commitExhibitors();
      showToast(`Item "${removed.name}" removido.`);
    }

    if (btn.dataset.edAction === 'add-item') addItem(container, exp);
  });

  container.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.closest('[data-new-item]')) {
      event.preventDefault();
      const exp = getExhibitor(getCurrentId());
      if (exp) addItem(container, exp);
    }
  });
}

function addItem(container, exp) {
  const name = $('#ed-new-name', container).value.trim();
  const cat = $('#ed-new-cat', container).value.trim() || 'Cardápio';
  const price = Number($('#ed-new-price', container).value);
  if (!name || !Number.isFinite(price) || price < 0 || $('#ed-new-price', container).value === '') {
    showToast('Informe nome e preço válidos.');
    return;
  }
  exp.items.push({ cat, name, price: Math.round(price * 100) / 100 });
  commitExhibitors();
  showToast(`Item "${name}" adicionado!`);
  requestAnimationFrame(() => $('#ed-new-name', container)?.focus());
}

/* ---------------------------------------------------------------------------
   Barra de ferramentas: baixar, copiar, importar e restaurar
   --------------------------------------------------------------------------- */
export function exportJson() {
  return formatExhibitorsJson(state.exhibitors);
}

export function downloadExhibitorsJson() {
  downloadFile('expositores.json', exportJson());
  showToast('⬇️ expositores.json baixado — substitua data/expositores.json no GitHub.');
}

export async function copyExhibitorsJson() {
  const ok = await copyText(exportJson());
  showToast(ok ? '📋 JSON copiado para a área de transferência!' : 'Não foi possível copiar. Use "Baixar expositores.json".');
}

let importDialog = null;

export function openImportDialog() {
  const root = document.getElementById('import-modal');
  const textarea = $('#import-text', root);
  const fileInput = $('#import-file', root);
  const errorEl = $('#import-error', root);

  if (!importDialog) {
    importDialog = createDialog(root, { initialFocus: '#import-file' });
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (file) textarea.value = await file.text();
    });
    $('#import-apply', root).addEventListener('click', () => {
      errorEl.hidden = true;
      let parsed;
      try {
        parsed = JSON.parse(textarea.value.trim());
      } catch (err) {
        errorEl.textContent = `JSON inválido: ${err.message}`;
        errorEl.hidden = false;
        return;
      }
      const result = sanitizeExhibitors(parsed, state.categorias.map((c) => c.id));
      if (!result.list.length || result.errors.some((e) => e.includes('repetido') || e.includes('obrigatório') || e.includes('lista'))) {
        errorEl.textContent = result.errors.slice(0, 4).join(' ');
        errorEl.hidden = false;
        return;
      }
      replaceExhibitors(result.list);
      importDialog.close();
      showToast(`✅ ${result.list.length} barracas importadas${result.errors.length ? ' (com avisos — veja o console)' : ''}.`);
      if (result.errors.length) console.warn('[annaka] Avisos da importação:', result.errors);
    });
  }
  textarea.value = '';
  fileInput.value = '';
  errorEl.hidden = true;
  importDialog.open();
}

export async function askRestoreDefault() {
  const ok = await askConfirm({
    title: 'Restaurar o mapa publicado?',
    message: 'Isso descarta o rascunho salvo neste navegador e volta às posições e cardápios de data/expositores.json publicados no site.',
    confirmLabel: 'Sim, restaurar',
  });
  if (!ok) return;
  restorePublished();
  showToast('↺ Mapa restaurado para a versão publicada!');
}
