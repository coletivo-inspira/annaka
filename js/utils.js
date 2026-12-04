/**
 * Utilitários compartilhados: formatação BRL, sanitização XSS, busca sem acentos,
 * toast, área de transferência, download de arquivos e diálogos acessíveis.
 * Nenhuma função toca o DOM no carregamento do módulo (pode ser importado no Node).
 */

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatBRL(value) {
  return brl.format(Number(value) || 0);
}

/** Escapa texto antes de interpolar em HTML/SVG (todo dado vindo de JSON ou do editor passa aqui). */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);
}

/** Minúsculas e sem acentos — "Açaí" e "acai" casam na busca. */
export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function debounce(fn, wait = 150) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

/** Hash curto (djb2) usado para saber se o rascunho local nasceu da versão publicada atual. */
export function fingerprint(value) {
  const str = typeof value === 'string' ? value : JSON.stringify(value);
  let hash = 5381;
  for (let i = 0; i < str.length; i += 1) hash = ((hash << 5) + hash + str.charCodeAt(i)) | 0;
  return (hash >>> 0).toString(36);
}

/* ---------------------------------------------------------------------------
   Busca e filtros
   --------------------------------------------------------------------------- */

/** "7", "07", "b07", "barraca 7" ou "box 7" → número da barraca; senão null. */
export function parseBoothNumber(normalizedQuery) {
  const m = normalizedQuery.match(/^(?:barraca|box|b)?\s*0*(\d{1,2})$/);
  return m ? Number(m[1]) : null;
}

export function itemMatchesQuery(item, exhibitor, query, categoryLabel = '') {
  if (!query) return true;
  if (parseBoothNumber(query) === Number(exhibitor.code)) return true;
  return [item.name, item.cat, exhibitor.name, categoryLabel].some((text) => normalizeText(text).includes(query));
}

export function itemNameMatches(item, query) {
  return Boolean(query) && (normalizeText(item.name).includes(query) || normalizeText(item.cat).includes(query));
}

export function exhibitorMatches(exhibitor, { category = 'all', query = '' } = {}, categoryLabel = '') {
  if (category !== 'all' && exhibitor.category !== category) return false;
  if (!query) return true;
  if (parseBoothNumber(query) === Number(exhibitor.code)) return true;
  const fields = [exhibitor.name, exhibitor.subtitle, exhibitor.zone, categoryLabel, `barraca ${exhibitor.code}`];
  if (fields.some((text) => normalizeText(text).includes(query))) return true;
  return (exhibitor.items || []).some((item) => itemNameMatches(item, query));
}

/* ---------------------------------------------------------------------------
   JSON de expositores — formato legível (um item de cardápio por linha),
   pensado para edição direta pela interface web do GitHub.
   --------------------------------------------------------------------------- */
const EXHIBITOR_KEYS = ['id', 'code', 'name', 'shortName', 'category', 'subtitle', 'zone', 'x', 'y', 'w', 'h', 'angle', 'note'];

export function formatExhibitorsJson(exhibitors, { atualizadoEm = new Date().toISOString().slice(0, 10), versao = 1 } = {}) {
  const sorted = [...exhibitors].sort((a, b) => String(a.code).localeCompare(String(b.code), 'pt-BR', { numeric: true }));
  const blocks = sorted.map((exp) => {
    const lines = EXHIBITOR_KEYS
      .filter((key) => exp[key] !== undefined && exp[key] !== null && exp[key] !== '')
      .map((key) => `      ${JSON.stringify(key)}: ${JSON.stringify(exp[key])}`);
    const items = (exp.items || []).map((item) => `        ${JSON.stringify({ cat: item.cat, name: item.name, price: item.price, ...(item.image ? { image: item.image } : {}) })}`);
    lines.push(items.length ? `      "items": [\n${items.join(',\n')}\n      ]` : '      "items": []');
    return `    {\n${lines.join(',\n')}\n    }`;
  });
  return `{\n  "versao": ${JSON.stringify(versao)},\n  "atualizadoEm": ${JSON.stringify(atualizadoEm)},\n  "expositores": [\n${blocks.join(',\n')}\n  ]\n}\n`;
}

/* ---------------------------------------------------------------------------
   Feedback e integrações do navegador
   --------------------------------------------------------------------------- */
let toastTimer = null;

export function showToast(message, duration = 2800) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-visible'), duration);
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* cai no fallback abaixo */
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none;';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

export function downloadFile(filename, content, type = 'application/json;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------------------------------------------------------------------
   Diálogos acessíveis (gaveta e modais): foco preso, Esc fecha, foco devolvido.
   --------------------------------------------------------------------------- */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const dialogStack = [];

function onDialogKeydown(event) {
  const top = dialogStack[dialogStack.length - 1];
  if (!top) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    top.close();
    return;
  }
  if (event.key !== 'Tab') return;
  const focusables = $$(FOCUSABLE, top.root).filter((el) => el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && (document.activeElement === first || !top.root.contains(document.activeElement))) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

export function createDialog(root, { onClose, initialFocus } = {}) {
  let lastFocus = null;
  const api = {
    root,
    get isOpen() { return root.classList.contains('is-open'); },
    open() {
      if (api.isOpen) return;
      lastFocus = document.activeElement;
      root.inert = false;
      root.classList.add('is-open');
      dialogStack.push(api);
      if (dialogStack.length === 1) document.addEventListener('keydown', onDialogKeydown);
      document.body.classList.add('has-overlay');
      const target = (initialFocus && root.querySelector(initialFocus)) || root.querySelector(FOCUSABLE);
      requestAnimationFrame(() => target?.focus({ preventScroll: true }));
    },
    close({ restoreFocus = true } = {}) {
      if (!api.isOpen) return;
      root.classList.remove('is-open');
      root.inert = true;
      const idx = dialogStack.indexOf(api);
      if (idx >= 0) dialogStack.splice(idx, 1);
      if (!dialogStack.length) {
        document.removeEventListener('keydown', onDialogKeydown);
        document.body.classList.remove('has-overlay');
      }
      if (restoreFocus && lastFocus) {
        // A view pode ter sido redesenhada enquanto o diálogo estava aberto: procura o elemento equivalente.
        const target = document.contains(lastFocus) ? lastFocus
          : (lastFocus.dataset?.id && document.querySelector(`[data-id="${CSS.escape(lastFocus.dataset.id)}"]`));
        target?.focus({ preventScroll: true });
      }
      onClose?.();
    },
  };
  root.addEventListener('click', (event) => {
    if (event.target.closest('[data-close]')) api.close();
  });
  return api;
}

let confirmDialog = null;

/** Substitui o confirm() nativo. Resolve true/false. */
export function askConfirm({ title, message, confirmLabel = 'Confirmar' }) {
  const root = document.getElementById('confirm-modal');
  if (!confirmDialog) confirmDialog = createDialog(root, { initialFocus: '#confirm-ok' });
  root.querySelector('#confirm-title').textContent = title;
  root.querySelector('#confirm-message').textContent = message;
  const okBtn = root.querySelector('#confirm-ok');
  okBtn.textContent = confirmLabel;
  return new Promise((resolve) => {
    let answered = false;
    const finish = (value) => {
      if (answered) return;
      answered = true;
      okBtn.removeEventListener('click', onOk);
      root.removeEventListener('click', onCancel);
      resolve(value);
    };
    const onOk = () => {
      finish(true);
      confirmDialog.close();
    };
    const onCancel = (event) => {
      if (event.target.closest('[data-close]')) finish(false);
    };
    okBtn.addEventListener('click', onOk);
    root.addEventListener('click', onCancel);
    const originalClose = confirmDialog.close;
    confirmDialog.close = (opts) => {
      confirmDialog.close = originalClose;
      finish(false);
      originalClose(opts);
    };
    confirmDialog.open();
  });
}
