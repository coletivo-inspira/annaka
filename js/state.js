/**
 * Estado global da aplicação + persistência em localStorage.
 *
 * - `published`: expositores exatamente como vieram de data/expositores.json.
 * - `exhibitors`: o que está na tela. Igual a `published`, a menos que exista um
 *   rascunho do Modo Editor salvo neste navegador (visitantes nunca têm rascunho).
 * - `roteiro`: itens favoritados (❤️) pelo visitante.
 */
import { deepClone, fingerprint } from './utils.js';

const STORAGE = {
  draft: 'annaka.natal.expositores.rascunho.v1',
  roteiro: 'annaka.natal.roteiro.v1',
  hero: 'annaka.natal.hero.recolhido.v1',
};

export const TABS = ['mapa', 'cardapio', 'expositores', 'evento'];

export const state = {
  evento: null,
  categorias: [],
  published: [],
  publishedFingerprint: '',
  exhibitors: [],
  roteiro: [],
  activeTab: 'mapa',
  category: 'all',
  query: '',
  sort: 'price-asc',
  selectedId: null,
  editorMode: false,
  heroCollapsed: false,
  hasDraft: false,
  draftOutdated: false,
};

const listeners = new Set();

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Notifica os ouvintes. `meta` permite, p.ex., que a gaveta não se redesenhe enquanto o usuário digita. */
export function emit(keys, meta = {}) {
  const changed = new Set(Array.isArray(keys) || keys instanceof Set ? keys : [keys]);
  listeners.forEach((listener) => listener(changed, meta));
}

export function setState(patch, meta) {
  const changed = [];
  Object.entries(patch).forEach(([key, value]) => {
    if (state[key] !== value) {
      state[key] = value;
      changed.push(key);
    }
  });
  if (changed.length) emit(changed, meta);
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    if (value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('[annaka] Não foi possível salvar no localStorage:', err);
  }
}

/* ---------------------------------------------------------------------------
   Validação/normalização dos expositores (JSON publicado e importação no editor)
   --------------------------------------------------------------------------- */
export function sanitizeExhibitors(input, categoryIds) {
  const list = Array.isArray(input) ? input : input?.expositores;
  const errors = [];
  if (!Array.isArray(list) || !list.length) {
    return { ok: false, errors: ['O JSON precisa ter uma lista "expositores" com pelo menos uma barraca.'], list: [] };
  }
  const seenIds = new Set();
  const seenCodes = new Set();
  const num = (value, fallback) => (Number.isFinite(Number(value)) && value !== '' && value !== null ? Number(value) : fallback);

  const clean = list.map((raw, index) => {
    const label = `Item ${index + 1}`;
    if (!raw || typeof raw !== 'object') {
      errors.push(`${label}: não é um objeto.`);
      return null;
    }
    const id = String(raw.id ?? '').trim();
    const code = String(raw.code ?? '').trim().padStart(2, '0');
    if (!id) errors.push(`${label}: campo "id" obrigatório.`);
    if (seenIds.has(id)) errors.push(`${label}: id "${id}" repetido.`);
    if (seenCodes.has(code)) errors.push(`${label}: número de barraca "${code}" repetido.`);
    seenIds.add(id);
    seenCodes.add(code);
    const category = categoryIds.includes(raw.category) ? raw.category : categoryIds[0];
    if (!categoryIds.includes(raw.category)) errors.push(`${label} (${id}): categoria "${raw.category}" desconhecida.`);
    const items = Array.isArray(raw.items) ? raw.items : [];
    return {
      id,
      code,
      name: String(raw.name ?? `Barraca ${code}`),
      shortName: raw.shortName ? String(raw.shortName) : undefined,
      category,
      subtitle: String(raw.subtitle ?? ''),
      zone: String(raw.zone ?? ''),
      x: num(raw.x, 600),
      y: num(raw.y, 400),
      w: Math.max(12, num(raw.w, 26)),
      h: Math.max(12, num(raw.h, 26)),
      angle: num(raw.angle, 0),
      note: raw.note ? String(raw.note) : undefined,
      items: items
        .filter((item) => item && String(item.name ?? '').trim())
        .map((item) => ({
          cat: String(item.cat ?? 'Cardápio').trim() || 'Cardápio',
          name: String(item.name).trim(),
          price: Math.max(0, num(item.price, 0)),
          ...(typeof item.image === 'string' && item.image.trim() ? { image: item.image.trim() } : {}),
        })),
    };
  }).filter(Boolean);

  return { ok: errors.length === 0, errors, list: clean };
}

/* ---------------------------------------------------------------------------
   Inicialização e persistência
   --------------------------------------------------------------------------- */
export function initState({ evento, categorias, expositores }) {
  state.evento = evento;
  state.categorias = categorias.categorias;
  const categoryIds = state.categorias.map((c) => c.id);

  const published = sanitizeExhibitors(expositores, categoryIds);
  if (!published.ok) console.warn('[annaka] Avisos em data/expositores.json:', published.errors);
  state.published = published.list;
  state.publishedFingerprint = fingerprint(state.published);

  const draft = readJson(STORAGE.draft, null);
  const draftData = draft && sanitizeExhibitors(draft.expositores, categoryIds);
  if (draftData && draftData.list.length) {
    state.exhibitors = draftData.list;
    state.hasDraft = true;
    state.draftOutdated = draft.base !== state.publishedFingerprint;
  } else {
    state.exhibitors = deepClone(state.published);
  }

  const roteiro = readJson(STORAGE.roteiro, []);
  state.roteiro = Array.isArray(roteiro) ? roteiro.filter((r) => r && r.key && r.name) : [];
  state.heroCollapsed = readJson(STORAGE.hero, false) === true;
}

export function getExhibitor(id) {
  return state.exhibitors.find((exp) => exp.id === id) || null;
}

export function getCategory(id) {
  return state.categorias.find((cat) => cat.id === id) || state.categorias[state.categorias.length - 1];
}

/** Salva o rascunho do editor e avisa as views. */
export function commitExhibitors(meta = {}) {
  writeJson(STORAGE.draft, { base: state.publishedFingerprint, salvoEm: new Date().toISOString(), expositores: state.exhibitors });
  state.hasDraft = true;
  emit(['exhibitors', 'hasDraft'], meta);
}

export function replaceExhibitors(list) {
  state.exhibitors = list;
  if (state.selectedId && !getExhibitor(state.selectedId)) state.selectedId = null;
  commitExhibitors();
}

/** Volta para o data/expositores.json publicado e apaga o rascunho local. */
export function restorePublished() {
  writeJson(STORAGE.draft, undefined);
  state.exhibitors = deepClone(state.published);
  state.hasDraft = false;
  state.draftOutdated = false;
  emit(['exhibitors', 'hasDraft']);
}

export function setHeroCollapsed(collapsed) {
  writeJson(STORAGE.hero, collapsed);
  setState({ heroCollapsed: collapsed });
}

/* ---------------------------------------------------------------------------
   Meu Roteiro (❤️)
   --------------------------------------------------------------------------- */
export const roteiroKey = (exhibitorId, itemName) => `${exhibitorId}::${itemName}`;

export function isInRoteiro(exhibitorId, itemName) {
  const key = roteiroKey(exhibitorId, itemName);
  return state.roteiro.some((r) => r.key === key);
}

/** Alterna o item no roteiro. Retorna true se foi adicionado. */
export function toggleRoteiro(exhibitor, item) {
  const key = roteiroKey(exhibitor.id, item.name);
  const idx = state.roteiro.findIndex((r) => r.key === key);
  let added;
  if (idx >= 0) {
    state.roteiro = state.roteiro.filter((_, i) => i !== idx);
    added = false;
  } else {
    state.roteiro = [...state.roteiro, {
      key,
      exhibitorId: exhibitor.id,
      exhibitorName: exhibitor.name,
      boxCode: exhibitor.code,
      cat: item.cat,
      name: item.name,
      price: Number(item.price) || 0,
    }];
    added = true;
  }
  writeJson(STORAGE.roteiro, state.roteiro);
  emit('roteiro');
  return added;
}

export function removeRoteiroKey(key) {
  state.roteiro = state.roteiro.filter((r) => r.key !== key);
  writeJson(STORAGE.roteiro, state.roteiro);
  emit('roteiro');
}

export function clearRoteiro() {
  state.roteiro = [];
  writeJson(STORAGE.roteiro, state.roteiro);
  emit('roteiro');
}
