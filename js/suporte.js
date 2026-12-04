/**
 * Tela de Suporte ao Expositor (suporte.html): o expositor escolhe a barraca e o
 * tipo de solicitação, e o botão abre o WhatsApp do suporte com a
 * mensagem pronta, nos mesmos modelos combinados no grupo.
 *
 * Cada solicitação tem prioridade fixa (P1 a P5), mostrada na tela e no início
 * da mensagem, para o suporte atender primeiro o que é mais crítico.
 *
 * `?barraca=07` na URL pré-seleciona a barraca (útil para QR Code em cada stand).
 */
import { $, copyText, escapeHtml, showToast } from './utils.js';
import { setupTheme, toggleTheme } from './theme.js';
import { bindInstallButton, captureInstallPrompt, registerServiceWorker, scheduleInstallNotice } from './install-app.js';
import { setupInformativos } from './informativos.js';

const STAND_KEY = 'annaka.natal.suporte.barraca.v1';
const UNLISTED_KEY = 'annaka.natal.suporte.fora-da-lista.v1';
/** Valor do <select> para "Não estou na lista". */
const UNLISTED = 'fora-da-lista';

/** P1 é a mais urgente. `bolinha` vai na tela e na mensagem do WhatsApp. */
export const PRIORIDADES = {
  1: { rotulo: 'Crítica', bolinha: '🔴', descricao: 'Atendida antes de todas as outras solicitações.' },
  2: { rotulo: 'Alta', bolinha: '🔴', descricao: 'Atendida logo depois das críticas.' },
  3: { rotulo: 'Média', bolinha: '🟠', descricao: 'Atendida assim que as urgentes forem resolvidas.' },
  4: { rotulo: 'Baixa', bolinha: '🟡', descricao: 'Atendida por ordem de chegada, depois das mais urgentes.' },
  5: { rotulo: 'Programada', bolinha: '🔵', descricao: 'Depende de organização da produção e pode levar mais tempo.' },
};

export const AVISO_AUTORIZACAO = 'Sujeito a autorização prévia da produção do evento.';

const equipamento = (id, label, foto, nome, extra = {}) => ({
  id,
  label,
  foto,
  prioridade: 5,
  autorizacao: true,
  frase: (s) => `Preciso de ${nome} no stand ${s}.`,
  hint: 'Opcional: quantidade ou algum recado para o suporte.',
  ...extra,
});

/**
 * Categorias da tela. Uma categoria tem `prioridade` própria ou uma lista de
 * `opcoes` (cada uma com a sua). `frase(stand)` segue os modelos do grupo.
 */
const CATALOGO = [
  {
    id: 'maquina',
    label: 'Máquina e pagamentos',
    icon: '💳',
    opcoesTitulo: 'O que está acontecendo?',
    opcoes: [
      {
        id: 'estorno',
        label: 'Estorno / cancelamento de venda',
        icon: '🧾',
        prioridade: 1,
        frase: (s) => `Preciso cancelar/estornar uma venda, por favor venha ao stand ${s}.`,
        hint: 'Se possível, informe o valor e o horário da venda.',
      },
      {
        id: 'falha',
        label: 'Máquina travou / com erro',
        icon: '🛠️',
        prioridade: 1,
        frase: (s) => `Deu um problema na máquina, por favor venha ao stand ${s}.`,
        hint: 'Se possível, descreva brevemente o que aconteceu.',
      },
      {
        id: 'bateria',
        label: 'Bateria acabando',
        icon: '🔋',
        prioridade: 2,
        frase: (s) => `A bateria da máquina está acabando, por favor venha ao stand ${s}.`,
        hint: 'Opcional: algum recado para o suporte.',
        wide: true,
      },
    ],
  },
  {
    id: 'fechamento',
    label: 'Fechamento de caixa',
    icon: '🔒',
    prioridade: 3,
    frase: (s) => `Vou encerrar as vendas e preciso fazer o fechamento de caixa. Por favor, venha ao stand ${s}.`,
    hint: 'Opcional: informe o horário em que vai encerrar (ex.: vou sair mais cedo, às 20h).',
  },
  {
    id: 'bobina',
    label: 'Bobina',
    icon: '🧻',
    prioridade: 4,
    frase: (s) => `Estou precisando de bobina, stand ${s}. Por favor, me encontrar.`,
    hint: 'Opcional: quantas bobinas você precisa.',
  },
  {
    id: 'cardapio',
    label: 'Alteração de cardápio',
    icon: '📋',
    prioridade: 4,
    frase: (s) => `Altere cardápio, barraquinha: ${s}. Vou enviar o cardápio em anexo.`,
    hint: 'Opcional: descreva as mudanças. Depois de enviar, mande a foto do cardápio na conversa.',
  },
  {
    id: 'outros',
    label: 'Outros',
    icon: '✍️',
    prioridade: 4,
    frase: (s) => `Solicitação do stand ${s}.`,
    hint: 'Escreva o que você precisa.',
    detailsLabel: 'Descreva a solicitação',
    required: true,
  },
  {
    id: 'equipamento',
    label: 'Solicitação de equipamento',
    icon: '📦',
    opcoesTitulo: 'Qual equipamento você precisa?',
    opcoes: [
      equipamento('totem', 'Totem', './assets/img/produtos/totem.webp', 'um totem', { icon: '🖥️' }),
      equipamento('maquina', 'Máquina', './assets/img/produtos/maquina.webp', 'uma máquina', { icon: '💳' }),
      equipamento('pirulito', 'Pirulito de caixa', './assets/img/produtos/pirulito-de-caixa.webp', 'um pirulito de caixa', { icon: '🍭', autorizacao: false, wide: true }),
    ],
  },
];

/** [mais urgente, menos urgente] da categoria. */
export function faixaPrioridade(tipo) {
  const niveis = tipo.opcoes ? tipo.opcoes.map((o) => o.prioridade) : [tipo.prioridade];
  return [Math.min(...niveis), Math.max(...niveis)];
}

/** Categorias da mais urgente para a menos urgente (ordem estável no empate). */
export const TIPOS = [...CATALOGO].sort((a, b) => faixaPrioridade(a)[0] - faixaPrioridade(b)[0]);

const getTipo = (id) => TIPOS.find((t) => t.id === id) || null;

/** Selo curto do cartão ("P4", "P1–P2"); o nome do nível vai só para leitores de tela. */
export function seloPrioridade(tipo) {
  const [min, max] = faixaPrioridade(tipo);
  return min === max
    ? { texto: `P${min}`, extenso: ` · ${PRIORIDADES[min].rotulo}` }
    : { texto: `P${min}–P${max}`, extenso: ` (de ${PRIORIDADES[min].rotulo} a ${PRIORIDADES[max].rotulo})` };
}

export function standLabel(exp) {
  return exp.code ? `${exp.code} — ${exp.name}` : exp.name;
}

function formatWhen(date) {
  const dia = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

/** Texto final da mensagem, em tópicos com ícones (formatação do WhatsApp: *negrito*, _itálico_). */
export function buildMessage({ evento, exp, tipo, opcao = null, detalhes = '', when = new Date() }) {
  const item = tipo.opcoes ? opcao : tipo;
  const nivel = item.prioridade;
  const { bolinha, rotulo } = PRIORIDADES[nivel];
  const stand = standLabel(exp);
  const extra = detalhes.trim();
  const lines = [
    `${bolinha} *[P${nivel}] SUPORTE — ${evento?.nomeCurto || 'Espaço ANNAKÁ'}*`,
    '',
    `🏪 *Barraca:* ${stand}${exp.unlisted ? ' *(NÃO ESTÁ NA LISTA)*' : ''}`,
    `${item.icon || tipo.icon} *Solicitação:* ${tipo.opcoes ? `${tipo.label}: ${opcao.label}` : tipo.label}`,
    `${bolinha} *Prioridade:* P${nivel} — ${rotulo}`,
    '',
    `💬 ${item.frase(stand)}`,
  ];
  if (item.autorizacao) lines.push('', `⚠️ *Importante:* ${AVISO_AUTORIZACAO}`);
  if (extra) lines.push('', `📝 *Detalhes:* ${extra}`);
  if (exp.unlisted) lines.push('', '❗ *Atenção:* expositor não cadastrado na lista do site. Favor cadastrar.');
  lines.push('', `🕒 _Enviado pela tela de suporte em ${formatWhen(when)}_`);
  return lines.join('\n');
}

/**
 * Link de conversa com o número do suporte. Usa api.whatsapp.com/send (o mesmo
 * destino do wa.me) porque o redirecionamento do wa.me troca emojis por "�".
 */
export function whatsappUrl(phone, text) {
  return `https://api.whatsapp.com/send?phone=${String(phone).replace(/\D/g, '')}&text=${encodeURIComponent(text)}`;
}

/* ---------------------------------------------------------------------------
   Página
   --------------------------------------------------------------------------- */
const ui = {};
let evento = null;
let exhibitors = [];
let renderedOptionsFor = null;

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
  return list.map((t) => {
    const [min] = faixaPrioridade(t);
    const selo = seloPrioridade(t);
    return `
    <label class="support-type${t.wide ? ' support-type--wide' : ''}">
      <input class="support-type__input" type="radio" name="${name}" value="${escapeHtml(t.id)}" />
      <span class="support-type__body">
        ${t.foto
          ? `<img class="support-type__thumb" src="${escapeHtml(t.foto)}" alt="" width="56" height="56" decoding="async" />`
          : `<span class="support-type__icon" aria-hidden="true">${t.icon}</span>`}
        <span class="support-type__text">
          <span>${escapeHtml(t.label)}</span>
          <span class="prio prio--${min}"><span aria-hidden="true">${PRIORIDADES[min].bolinha}</span> ${escapeHtml(selo.texto)}<span class="sr-only">${escapeHtml(selo.extenso)}</span></span>
        </span>
      </span>
    </label>`;
  }).join('');
}

function renderTypes() {
  ui.types.innerHTML = optionCards(TIPOS, 'tipo');
  ui.legend.innerHTML = Object.entries(PRIORIDADES).map(([nivel, p]) => {
    const itens = TIPOS.flatMap((t) => (t.opcoes
      ? t.opcoes.filter((o) => o.prioridade === Number(nivel)).map((o) => o.label)
      : t.prioridade === Number(nivel) ? [t.label] : []));
    return `
      <li class="support-legend__row">
        <span class="prio prio--${nivel}"><span aria-hidden="true">${p.bolinha}</span> P${nivel} · ${escapeHtml(p.rotulo)}</span>
        <span>${escapeHtml(p.descricao)}${itens.length ? ` <em>Ex.: ${escapeHtml(itens.join(', '))}.</em>` : ''}</span>
      </li>`;
  }).join('');
}

function renderOptions(tipo) {
  if (renderedOptionsFor === tipo?.id) return;
  renderedOptionsFor = tipo?.id || null;
  ui.options.hidden = !tipo?.opcoes;
  if (!tipo?.opcoes) return;
  ui.optionsTitle.textContent = tipo.opcoesTitulo;
  ui.optionList.innerHTML = optionCards(tipo.opcoes, 'opcao');
}

function currentSelection() {
  const exp = ui.stand.value === UNLISTED ? unlistedExhibitor() : exhibitors.find((e) => e.id === ui.stand.value) || null;
  const tipo = getTipo(ui.form.querySelector('input[name="tipo"]:checked')?.value);
  const opcaoId = ui.form.querySelector('input[name="opcao"]:checked')?.value;
  const opcao = tipo?.opcoes?.find((o) => o.id === opcaoId) || null;
  const detalhes = ui.details.value;
  return { exp, tipo, opcao, detalhes };
}

/** O item com prioridade própria: a opção escolhida ou a própria categoria. */
const leafOf = ({ tipo, opcao }) => (tipo?.opcoes ? opcao : tipo);

/** O que falta para enviar, na ordem do formulário. */
function missingField(sel) {
  const { exp, tipo, detalhes } = sel;
  const item = leafOf(sel);
  if (!exp && ui.stand.value === UNLISTED) return { el: ui.unlistedName, message: 'Escreva o nome da sua barraca para o suporte te encontrar.' };
  if (!exp) return { el: ui.stand, message: 'Selecione a sua barraca.' };
  if (!tipo) return { el: ui.types.querySelector('input'), message: 'Escolha do que você precisa.' };
  if (!item) return { el: ui.optionList.querySelector('input'), message: `${tipo.opcoesTitulo} Escolha uma opção.` };
  if (item.required && !detalhes.trim()) return { el: ui.details, message: `${item.detailsLabel || 'Detalhes'}: escreva um texto curto antes de enviar.` };
  return null;
}

function update() {
  // As opções são redesenhadas antes da leitura: trocar de categoria limpa a opção marcada.
  renderOptions(getTipo(ui.form.querySelector('input[name="tipo"]:checked')?.value));
  const sel = currentSelection();
  const { exp, tipo } = sel;
  const item = leafOf(sel);

  ui.unlistedBox.hidden = ui.stand.value !== UNLISTED;
  ui.menuHelp.hidden = tipo?.id !== 'cardapio';
  ui.optionAuth.hidden = !item?.autorizacao;

  ui.priority.hidden = !item;
  if (item) {
    const p = PRIORIDADES[item.prioridade];
    ui.priority.className = `support-priority prio-strip--${item.prioridade}`;
    ui.priority.innerHTML = `<strong><span aria-hidden="true">${p.bolinha}</span> Prioridade P${item.prioridade} · ${escapeHtml(p.rotulo)}</strong> ${escapeHtml(p.descricao)}`;
  }

  const hint = item?.hint || 'Se possível, descreva brevemente o que aconteceu.';
  ui.detailsHint.textContent = hint;
  ui.details.placeholder = hint;
  ui.details.required = Boolean(item?.required);
  ui.detailsLabel.innerHTML = item?.required
    ? `${escapeHtml(item.detailsLabel || 'Detalhes')} <span class="support-optional">(obrigatório)</span>`
    : 'Detalhes <span class="support-optional">(opcional)</span>';

  const missing = missingField(sel);
  if (exp && item) {
    const text = buildMessage({ evento, ...sel });
    ui.preview.textContent = text;
    ui.preview.classList.remove('support-preview--empty');
    ui.send.href = whatsappUrl(evento.suporte.whatsapp, text);
  } else {
    ui.preview.textContent = exp && tipo?.opcoes
      ? 'Escolha uma opção para ver a mensagem.'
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

/**
 * Marca a solicitação pedida por um guia dos Informativos e leva o expositor ao
 * próximo campo que falta (barraca, detalhes) ou ao botão de envio.
 */
export function selecionarSolicitacao(tipoId, opcaoId = null) {
  if (!ui.form || ui.form.hidden) return;
  const tipoInput = ui.types.querySelector(`input[name="tipo"][value="${CSS.escape(tipoId)}"]`);
  if (!tipoInput) return;
  tipoInput.checked = true;
  update();
  if (opcaoId) {
    const opcaoInput = ui.optionList.querySelector(`input[name="opcao"][value="${CSS.escape(opcaoId)}"]`);
    if (opcaoInput) opcaoInput.checked = true;
    update();
  }
  const missing = missingField(currentSelection());
  const target = missing && missing.el !== ui.details ? missing.el : tipoInput.closest('.support-step');
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  if (missing?.el === ui.stand || missing?.el === ui.unlistedName) missing.el.focus({ preventScroll: true });
  showToast(missing?.el === ui.stand ? 'Solicitação marcada! Agora escolha a sua barraca.' : 'Solicitação marcada! Confira e toque em Enviar pelo WhatsApp.', 3500);
}

/** QR Code e link da própria tela, para um expositor passar para outro. */
function setupShare() {
  const link = $('#support-share-link');
  const copy = $('#support-share-copy');
  const send = $('#support-share-send');
  if (!link || !copy || !send) return;
  const url = link.href;
  send.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(`Tela de suporte do Espaço ANNAKÁ para expositores: ${url}`)}`;
  copy.addEventListener('click', async () => {
    showToast((await copyText(url)) ? 'Link do suporte copiado!' : 'Não foi possível copiar. Toque e segure no link.');
  });
  if (!navigator.share) return;
  send.addEventListener('click', (event) => {
    event.preventDefault();
    navigator.share({ title: 'Suporte ao Expositor — Espaço ANNAKÁ', text: 'Tela de suporte para expositores', url })
      .catch((err) => { if (err?.name !== 'AbortError') window.open(send.href, '_blank', 'noopener'); });
  });
}

async function boot() {
  setupTheme();
  captureInstallPrompt();
  registerServiceWorker();
  bindInstallButton($('#btn-install-app'));
  scheduleInstallNotice();
  setupShare();
  Object.assign(ui, {
    status: $('#app-status'),
    form: $('#support-form'),
    stand: $('#support-stand'),
    unlistedBox: $('#support-unlisted'),
    unlistedName: $('#support-unlisted-name'),
    unlistedCode: $('#support-unlisted-code'),
    types: $('#support-types'),
    options: $('#support-options'),
    optionsTitle: $('#support-options-title'),
    optionList: $('#support-options-list'),
    optionAuth: $('#support-options-auth'),
    priority: $('#support-priority'),
    legend: $('#support-legend-list'),
    menuHelp: $('#support-menu-help'),
    details: $('#support-details'),
    detailsLabel: $('#support-details-label'),
    detailsHint: $('#support-details-hint'),
    preview: $('#support-preview'),
    error: $('#support-error'),
    send: $('#support-send'),
    phone: $('#support-phone'),
  });

  const eventoPromise = loadJson('./data/evento.json');
  setupInformativos({ evento: eventoPromise, onChamarSuporte: selecionarSolicitacao });

  try {
    const [ev, data] = await Promise.all([eventoPromise, loadJson('./data/expositores.json')]);
    if (!ev.suporte?.whatsapp) throw new Error('data/evento.json: "suporte.whatsapp" não configurado');
    evento = ev;
    exhibitors = [...(data.expositores || [])].sort((a, b) => String(a.code).localeCompare(String(b.code), 'pt-BR', { numeric: true }));
  } catch (err) {
    showLoadError(err);
    return;
  }

  try {
    const missing = Object.keys(ui).filter((key) => !ui[key]);
    if (missing.length) throw new Error(`Elementos ausentes na página: ${missing.join(', ')}`);
    start();
  } catch (err) {
    recoverFromStaleCache(err);
  }
}

function start() {
  $('#btn-toggle-theme').addEventListener('click', toggleTheme);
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
  forgetReload();
}

/* ---------------------------------------------------------------------------
   Recuperação de cache desencontrado
   Logo depois de uma publicação, o navegador pode juntar a página de uma versão
   com o script de outra (o GitHub Pages guarda arquivos por ~10 min). Nesse caso
   a página se recarrega uma vez com um endereço novo, que força tudo fresco.
   --------------------------------------------------------------------------- */
const RELOAD_KEY = 'annaka.natal.suporte.recarregado.v1';
const RELOAD_PARAM = 'atualizar';

function reloadUrl() {
  const url = new URL(window.location.href);
  url.searchParams.set(RELOAD_PARAM, String(Date.now()));
  return url.toString();
}

function forgetReload() {
  try {
    sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    /* sem sessionStorage */
  }
  const url = new URL(window.location.href);
  if (url.searchParams.has(RELOAD_PARAM)) {
    url.searchParams.delete(RELOAD_PARAM);
    window.history.replaceState(null, '', url);
  }
}

function recoverFromStaleCache(err) {
  console.error(err);
  let alreadyReloaded = false;
  try {
    alreadyReloaded = sessionStorage.getItem(RELOAD_KEY) === '1';
    if (!alreadyReloaded) sessionStorage.setItem(RELOAD_KEY, '1');
  } catch {
    alreadyReloaded = true;
  }
  if (!alreadyReloaded) {
    if (ui.status) ui.status.textContent = 'Atualizando a tela de suporte…';
    window.location.replace(reloadUrl());
    return;
  }
  showLoadError(err);
}

function showLoadError(err) {
  console.error(err);
  const status = ui.status || $('#app-status');
  if (!status) return;
  status.classList.add('app-status--error');
  status.innerHTML = `Não foi possível carregar a tela de suporte.
    <br><a href="${escapeHtml(reloadUrl())}">Toque aqui para recarregar</a>
    <br><small>${escapeHtml(err.message)}</small>`;
}

if (typeof document !== 'undefined') boot();
