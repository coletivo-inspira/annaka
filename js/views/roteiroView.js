/**
 * Modal "Meu Roteiro Gastronômico" (❤️): itens favoritados, total estimado,
 * atalho para o mapa e cópia/envio formatado para o WhatsApp.
 */
import { askConfirm, copyText, createDialog, escapeHtml, formatBRL, showToast } from '../utils.js';
import { clearRoteiro, getExhibitor, removeRoteiroKey, state, subscribe } from '../state.js';

let dialog = null;

export function initRoteiro({ onFocusMap }) {
  const root = document.getElementById('roteiro-modal');
  dialog = createDialog(root, { initialFocus: '.modal__close' });

  root.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-roteiro]');
    if (btn?.dataset.roteiro === 'remove') {
      removeRoteiroKey(btn.dataset.key);
    } else if (btn?.dataset.roteiro === 'map') {
      dialog.close({ restoreFocus: false });
      onFocusMap(btn.dataset.exp);
    }
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'roteiro-copy') copyRoteiro();
    if (action === 'roteiro-clear' && state.roteiro.length) {
      const ok = await askConfirm({ title: 'Limpar o roteiro?', message: 'Todos os itens favoritados serão removidos deste navegador.', confirmLabel: 'Limpar' });
      if (ok) {
        clearRoteiro();
        showToast('Roteiro limpo!');
      }
    }
  });

  subscribe((changed) => {
    if (changed.has('roteiro') || changed.has('exhibitors')) {
      renderBadge();
      if (dialog.isOpen) renderList();
    }
  });
  renderBadge();
}

export function openRoteiro() {
  renderList();
  dialog.open();
}

function currentCode(entry) {
  return getExhibitor(entry.exhibitorId)?.code || entry.boxCode;
}

export function roteiroText() {
  const total = state.roteiro.reduce((sum, r) => sum + Number(r.price || 0), 0);
  return [
    '🎄 Meu Roteiro — Espaço ANNAKÁ Gastronomia no Natal (Pampulha)',
    '',
    ...state.roteiro.map((r) => `• ${r.name} — ${formatBRL(r.price)} (Barraca ${currentCode(r)} - ${r.exhibitorName})`),
    '',
    `Total estimado: ${formatBRL(total)}`,
    `📍 Em frente à Igrejinha da Pampulha • ${state.evento?.instagram?.usuario || '@espacoannaka'}`,
  ].join('\n');
}

async function copyRoteiro() {
  if (!state.roteiro.length) {
    showToast('Adicione itens antes de copiar.');
    return;
  }
  const ok = await copyText(roteiroText());
  showToast(ok ? 'Roteiro copiado! É só colar no WhatsApp.' : 'Não foi possível copiar automaticamente.');
}

function renderBadge() {
  const count = state.roteiro.length;
  document.querySelectorAll('[data-roteiro-count]').forEach((badge) => {
    const btn = badge.closest('button');
    if (badge.textContent !== String(count)) {
      badge.textContent = count;
      btn.classList.remove('is-bumped');
      void btn.offsetWidth;
      btn.classList.add('is-bumped');
    }
    badge.setAttribute('aria-label', `${count} ${count === 1 ? 'item' : 'itens'} no roteiro`);
  });
}

function renderList() {
  const list = document.getElementById('roteiro-list');
  const totalEl = document.getElementById('roteiro-total');
  const share = document.getElementById('roteiro-share');
  const total = state.roteiro.reduce((sum, r) => sum + Number(r.price || 0), 0);
  totalEl.textContent = formatBRL(total);
  share.href = `https://wa.me/?text=${encodeURIComponent(roteiroText())}`;
  share.hidden = !state.roteiro.length;

  if (!state.roteiro.length) {
    list.innerHTML = `
      <li class="empty-state" style="border:0;background:transparent">
        <p class="empty-state__icon" aria-hidden="true">🎄</p>
        <p class="empty-state__title">Seu roteiro ainda está vazio</p>
        <p class="muted">Toque no ❤️ em qualquer prato ou bebida para montar sua lista do evento!</p>
      </li>`;
    return;
  }

  list.innerHTML = state.roteiro.map((r) => `
    <li class="roteiro-item">
      <div style="min-width:0">
        <p class="roteiro-item__name">${escapeHtml(r.name)}</p>
        <p class="roteiro-item__meta">Barraca ${escapeHtml(currentCode(r))} • ${escapeHtml(r.exhibitorName)}</p>
      </div>
      <div class="roteiro-item__end">
        <span class="roteiro-item__price">${formatBRL(r.price)}</span>
        <button type="button" class="btn btn--soft btn--sm" data-roteiro="map" data-exp="${escapeHtml(r.exhibitorId)}"
          aria-label="Localizar Barraca ${escapeHtml(currentCode(r))} no mapa">🗺️</button>
        <button type="button" class="btn btn--danger btn--sm" data-roteiro="remove" data-key="${escapeHtml(r.key)}"
          aria-label="Remover ${escapeHtml(r.name)} do roteiro">✕</button>
      </div>
    </li>`).join('');
}
