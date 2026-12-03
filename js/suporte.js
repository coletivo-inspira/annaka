/**
 * Tela de Suporte ao Expositor (suporte.html): o expositor escolhe a barraca e o
 * tipo de solicitação, e o botão abre o WhatsApp do suporte (wa.me) com a
 * mensagem pronta, nos mesmos modelos combinados no grupo.
 *
 * `?barraca=07` na URL pré-seleciona a barraca (útil para QR Code em cada stand).
 */
import { $, escapeHtml, showToast } from './utils.js';
import { setupTheme, toggleTheme } from './theme.js';
import { bindInstallButton, captureInstallPrompt, registerServiceWorker, scheduleInstallNotice } from './install-app.js';

const STAND_KEY = 'annaka.natal.suporte.barraca.v1';
const UNLISTED_KEY = 'annaka.natal.suporte.fora-da-lista.v1';
/** Valor do <select> para "Não estou na lista". */
const UNLISTED = 'fora-da-lista';

/** Produtos de "Solicitação de produto"; `autorizacao` exige aval prévio da produção. */
export const PRODUTOS = [
  { id: 'totem', label: 'Totem', foto: './assets/img/produtos/totem.webp', nome: 'um totem', autorizacao: true },
  { id: 'maquina', label: 'Máquina', foto: './assets/img/produtos/maquina.webp', nome: 'uma máquina', autorizacao: true },
  { id: 'pirulito', label: 'Pirulito de caixa', foto: './assets/img/produtos/pirulito-de-caixa.webp', nome: 'um pirulito de caixa', wide: true },
];

export const AVISO_AUTORIZACAO = 'Sujeito a autorização prévia da produção do evento.';

/** `frase(stand, { produto })` segue os modelos de mensagem do grupo de expositores. */
export const TIPOS = [
  {
    id: 'falha',
    label: 'Problema na máquina',
    icon: '🛠️',
    frase: (s) => `Deu um problema na máquina, por favor venha ao stand ${s}.`,
    hint: 'Se possível, descreva brevemente o que aconteceu.',
  },
  {
    id: 'cancelamento',
    label: 'Cancelar venda',
    icon: '🧾',
    frase: (s) => `Preciso cancelar uma venda, por favor venha ao stand ${s}.`,
    hint: 'Se possível, informe o valor e o horário da venda.',
  },
  {
    id: 'bobina',
    label: 'Bobina',
    icon: '🧻',
    frase: (s) => `Estou precisando de bobina, stand ${s}. Por favor, me encontrar.`,
    hint: 'Opcional: quantas bobinas você precisa.',
  },
  {
    id: 'bateria',
    label: 'Bateria acabando',
    icon: '🔋',
    frase: (s) => `A bateria da máquina está acabando, por favor venha ao stand ${s}.`,
    hint: 'Opcional: algum recado para o suporte.',
  },
  {
    id: 'cardapio',
    label: 'Alteração de cardápio',
    icon: '📋',
    frase: (s) => `Altere cardápio, barraquinha: ${s}. Vou enviar o cardápio em anexo.`,
    hint: 'Opcional: descreva as mudanças. Depois de enviar, mande a foto do cardápio na conversa.',
  },
  {
    id: 'produto',
    label: 'Solicitação de produto',
    icon: '📦',
    frase: (s, { produto }) => `Preciso de ${produto.nome} no stand ${s}.`,
    hint: 'Opcional: quantidade ou algum recado para o suporte.',
    needsProduto: true,
  },
  {
    id: 'fechamento',
    label: 'Fechamento de caixa',
    icon: '🔒',
    frase: (s) => `Vou encerrar as vendas e preciso fazer o fechamento de caixa. Por favor, venha ao stand ${s}.`,
    hint: 'Opcional: informe o horário em que vai encerrar (ex.: vou sair mais cedo, às 20h).',
  },
  {
    id: 'outros',
    label: 'Outros',
    icon: '✍️',
    frase: (s) => `Solicitação do stand ${s}.`,
    hint: 'Escreva o que você precisa.',
    detailsLabel: 'Descreva a solicitação',
    required: true,
  },
];

const getProduto = (id) => PRODUTOS.find((p) => p.id === id) || null;

const getTipo = (id) => TIPOS.find((t) => t.id === id) || null;

export function standLabel(exp) {
  return exp.code ? `${exp.code} — ${exp.name}` : exp.name;
}

function formatWhen(date) {
  const dia = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

/**
 * Texto final da mensagem (formatação do WhatsApp: *negrito*, _itálico_).
 * Sem emojis: o redirecionamento do wa.me os troca por "�".
 */
export function buildMessage({ evento, exp, tipo, produto = null, detalhes = '', when = new Date() }) {
  const stand = standLabel(exp);
  const extra = detalhes.trim();
  const lines = [
    `*SUPORTE — ${evento?.nomeCurto || 'Espaço ANNAKÁ'}*`,
    `*Barraca:* ${stand}${exp.unlisted ? ' *(NÃO ESTÁ NA LISTA)*' : ''}`,
    `*Solicitação:* ${tipo.label}${tipo.needsProduto ? `: ${produto.label}` : ''}`,
    '',
    tipo.frase(stand, { produto }),
  ];
  if (tipo.needsProduto && produto.autorizacao) lines.push('', `*Importante:* ${AVISO_AUTORIZACAO}`);
  if (extra) lines.push('', `*Detalhes:* ${extra}`);
  if (exp.unlisted) lines.push('', '*Atenção:* expositor não cadastrado na lista do site. Favor cadastrar.');
  lines.push('', `_Enviado pela tela de suporte em ${formatWhen(when)}_`);
  return lines.join('\n');
}

export function whatsappUrl(phone, text) {
  return `https://wa.me/${String(phone).replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

/* ---------------------------------------------------------------------------
   Página
   --------------------------------------------------------------------------- */
const ui = {};
let evento = null;
let exhibitors = [];

async function loadJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

function readStoredStand() {
  try {
    return localStorage.getItem(STAND_KEY) || '';
  } catch {
    return '';
  }
}

function storeStand(id) {
  try {
    if (id) localStorage.setItem(STAND_KEY, id);
    else localStorage.removeItem(STAND_KEY);
  } catch {
    /* sem persistência: o expositor escolhe de novo na próxima visita */
  }
}

function readStoredUnlisted() {
  try {
    const data = JSON.parse(localStorage.getItem(UNLISTED_KEY) || '{}');
    return { name: String(data.name || ''), code: String(data.code || '') };
  } catch {
    return { name: '', code: '' };
  }
}

function storeUnlisted() {
  try {
    localStorage.setItem(UNLISTED_KEY, JSON.stringify({ name: ui.unlistedName.value.trim(), code: ui.unlistedCode.value.trim() }));
  } catch {
    /* sem persistência */
  }
}

function standFromQuery() {
  const raw = new URLSearchParams(window.location.search).get('barraca');
  if (!raw) return '';
  const num = Number(String(raw).replace(/\D/g, ''));
  return exhibitors.find((e) => e.id === raw || Number(e.code) === num)?.id || '';
}

function renderStands() {
  ui.stand.insertAdjacentHTML('beforeend', exhibitors
    .map((exp) => `<option value="${escapeHtml(exp.id)}">${escapeHtml(standLabel(exp))}</option>`)
    .concat('<option disabled>──────────</option>', `<option value="${UNLISTED}">Não estou na lista</option>`)
    .join(''));
  const fromQuery = standFromQuery();
  if (fromQuery) storeStand(fromQuery);
  const initial = fromQuery || readStoredStand();
  if (initial === UNLISTED || exhibitors.some((e) => e.id === initial)) ui.stand.value = initial;

  const stored = readStoredUnlisted();
  ui.unlistedName.value = stored.name;
  ui.unlistedCode.value = stored.code;
}

function unlistedExhibitor() {
  const name = ui.unlistedName.value.trim();
  const code = ui.unlistedCode.value.trim();
  return name ? { unlisted: true, name, code } : null;
}

function optionCards(list, name) {
  return list.map((t) => `
    <label class="support-type${t.wide ? ' support-type--wide' : ''}">
      <input class="support-type__input" type="radio" name="${name}" value="${escapeHtml(t.id)}" />
      <span class="support-type__body">
        ${t.foto
          ? `<img class="support-type__thumb" src="${escapeHtml(t.foto)}" alt="" width="56" height="56" decoding="async" />`
          : `<span class="support-type__icon" aria-hidden="true">${t.icon}</span>`}
        <span>${escapeHtml(t.label)}</span>
      </span>
    </label>`).join('');
}

function renderTypes() {
  ui.types.innerHTML = optionCards(TIPOS, 'tipo');
  ui.productList.innerHTML = optionCards(PRODUTOS, 'produto');
}

function currentSelection() {
  const exp = ui.stand.value === UNLISTED ? unlistedExhibitor() : exhibitors.find((e) => e.id === ui.stand.value) || null;
  const tipo = getTipo(ui.form.querySelector('input[name="tipo"]:checked')?.value);
  const produto = tipo?.needsProduto ? getProduto(ui.form.querySelector('input[name="produto"]:checked')?.value) : null;
  const detalhes = ui.details.value;
  return { exp, tipo, produto, detalhes };
}

/** O que falta para enviar, na ordem do formulário. */
function missingField({ exp, tipo, produto, detalhes }) {
  if (!exp && ui.stand.value === UNLISTED) return { el: ui.unlistedName, message: 'Escreva o nome da sua barraca para o suporte te encontrar.' };
  if (!exp) return { el: ui.stand, message: 'Selecione a sua barraca.' };
  if (!tipo) return { el: ui.types.querySelector('input'), message: 'Escolha do que você precisa.' };
  if (tipo.needsProduto && !produto) return { el: ui.productList.querySelector('input'), message: 'Escolha qual produto você precisa.' };
  if (tipo.required && !detalhes.trim()) return { el: ui.details, message: `${tipo.detailsLabel || 'Detalhes'}: escreva um texto curto antes de enviar.` };
  return null;
}

function update() {
  const sel = currentSelection();
  const { exp, tipo, produto } = sel;

  ui.unlistedBox.hidden = ui.stand.value !== UNLISTED;
  ui.menuHelp.hidden = tipo?.id !== 'cardapio';
  ui.products.hidden = !tipo?.needsProduto;
  ui.productAuth.hidden = !produto?.autorizacao;
  const hint = tipo?.hint || 'Se possível, descreva brevemente o que aconteceu.';
  ui.detailsHint.textContent = hint;
  ui.details.placeholder = hint;
  ui.details.required = Boolean(tipo?.required);
  ui.detailsLabel.innerHTML = tipo?.required
    ? `${escapeHtml(tipo.detailsLabel || 'Detalhes')} <span class="support-optional">(obrigatório)</span>`
    : 'Detalhes <span class="support-optional">(opcional)</span>';

  const missing = missingField(sel);
  if (exp && tipo && (!tipo.needsProduto || produto)) {
    const text = buildMessage({ evento, ...sel });
    ui.preview.textContent = text;
    ui.preview.classList.remove('support-preview--empty');
    ui.send.href = whatsappUrl(evento.suporte.whatsapp, text);
  } else {
    ui.preview.textContent = exp && tipo?.needsProduto
      ? 'Escolha o produto para ver a mensagem.'
      : 'Selecione a barraca e o tipo de solicitação para ver a mensagem.';
    ui.preview.classList.add('support-preview--empty');
    ui.send.href = whatsappUrl(evento.suporte.whatsapp, '');
  }
  ui.send.setAttribute('aria-disabled', String(Boolean(missing)));
  if (!missing) hideError();
  else if (!ui.error.hidden) ui.error.textContent = missing.message;
  [ui.details, ui.unlistedName].forEach((el) => { if (missing?.el !== el) el.removeAttribute('aria-invalid'); });
}

function showError(message) {
  ui.error.textContent = message;
  ui.error.hidden = false;
}

function hideError() {
  ui.error.hidden = true;
  ui.error.textContent = '';
  [ui.details, ui.unlistedName].forEach((el) => el.removeAttribute('aria-invalid'));
}

function onSendClick(event) {
  const sel = currentSelection();
  const missing = missingField(sel);
  if (missing) {
    event.preventDefault();
    showError(missing.message);
    if (missing.el === ui.details || missing.el === ui.unlistedName) missing.el.setAttribute('aria-invalid', 'true');
    missing.el.focus();
    missing.el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  // Atualiza o horário da mensagem no momento do toque (o link segue o padrão do <a>).
  ui.send.href = whatsappUrl(evento.suporte.whatsapp, buildMessage({ evento, ...sel }));
  showToast('Abrindo o WhatsApp… é só tocar em Enviar na conversa.', 4000);
}

async function boot() {
  setupTheme();
  captureInstallPrompt();
  registerServiceWorker();
  bindInstallButton($('#btn-install-app'));
  scheduleInstallNotice();
  Object.assign(ui, {
    status: $('#app-status'),
    form: $('#support-form'),
    stand: $('#support-stand'),
    unlistedBox: $('#support-unlisted'),
    unlistedName: $('#support-unlisted-name'),
    unlistedCode: $('#support-unlisted-code'),
    types: $('#support-types'),
    products: $('#support-products'),
    productList: $('#support-products-list'),
    productAuth: $('#support-products-auth'),
    menuHelp: $('#support-menu-help'),
    details: $('#support-details'),
    detailsLabel: $('#support-details-label'),
    detailsHint: $('#support-details-hint'),
    preview: $('#support-preview'),
    error: $('#support-error'),
    send: $('#support-send'),
    phone: $('#support-phone'),
  });
  $('#btn-toggle-theme').addEventListener('click', toggleTheme);

  try {
    const [ev, data] = await Promise.all([loadJson('./data/evento.json'), loadJson('./data/expositores.json')]);
    if (!ev.suporte?.whatsapp) throw new Error('data/evento.json: "suporte.whatsapp" não configurado');
    evento = ev;
    exhibitors = [...(data.expositores || [])].sort((a, b) => String(a.code).localeCompare(String(b.code), 'pt-BR', { numeric: true }));
  } catch (err) {
    console.error(err);
    ui.status.classList.add('app-status--error');
    ui.status.innerHTML = `Não foi possível carregar a tela de suporte.<br><small>${escapeHtml(err.message)}</small>`;
    return;
  }

  ui.status.textContent = '';
  ui.phone.textContent = evento.suporte.whatsappRotulo || `+${evento.suporte.whatsapp}`;
  renderStands();
  renderTypes();

  ui.stand.addEventListener('change', () => {
    storeStand(ui.stand.value);
    if (ui.stand.value === UNLISTED && !ui.unlistedName.value) requestAnimationFrame(() => ui.unlistedName.focus());
  });
  [ui.unlistedName, ui.unlistedCode].forEach((el) => el.addEventListener('input', storeUnlisted));
  ui.form.addEventListener('change', update);
  ui.form.addEventListener('input', update);
  ui.form.addEventListener('submit', (event) => event.preventDefault());
  ui.send.addEventListener('click', onSendClick);

  ui.form.hidden = false;
  update();
}

if (typeof document !== 'undefined') boot();
