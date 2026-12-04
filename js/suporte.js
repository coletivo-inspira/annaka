/**
 * Tela de Suporte ao Expositor (suporte.html), em 4 passos: barraca, do que
 * precisa (pode marcar vários), perguntas de triagem e revisão. O botão final
 * abre o WhatsApp do suporte com a mensagem pronta.
 *
 * A prioridade de cada item sai das respostas (ver `suporte-triagem.js`) e vai
 * só na mensagem do WhatsApp: a tela não mostra P1 a P5.
 *
 * `?barraca=07` na URL pré-seleciona a barraca (útil para QR Code em cada stand).
 */
import { $, $$, copyText, escapeHtml, showToast } from './utils.js';
import { setupTheme, toggleTheme } from './theme.js';
import { bindInstallButton, captureInstallPrompt, registerServiceWorker, scheduleInstallNotice } from './install-app.js';
import { setupInformativos } from './informativos.js';
import {
  ACOES_CARDAPIO, AVISO_AUTORIZACAO, MOVIMENTO, TIPOS, buildMessage, faltandoChamado, fotosPendentes,
  getTipo, montarChamado, novoItemCardapio, standLabel, whatsappUrl,
} from './suporte-triagem.js';

const STAND_KEY = 'annaka.natal.suporte.barraca.v1';
const UNLISTED_KEY = 'annaka.natal.suporte.fora-da-lista.v1';
/** Valor do <select> para "Não estou na lista". */
const UNLISTED = 'fora-da-lista';
const NOMES_PASSOS = { 1: 'Sua barraca', 2: 'Do que você precisa', 3: 'Algumas perguntas', 4: 'Revisar e enviar' };
/** Chave das respostas da pergunta do movimento, que vale para o chamado inteiro. */
const CHAVE_MOVIMENTO = 'movimento';
const MAX_ITENS_CARDAPIO = 15;

const ui = {};
let evento = null;
let exhibitors = [];
const state = { step: 1, respostas: {}, movimento: '' };
let uid = 0;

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

/* ---------------------------------------------------------------------------
   Passo 1: barraca
   --------------------------------------------------------------------------- */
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

function currentExp() {
  return ui.stand.value === UNLISTED ? unlistedExhibitor() : exhibitors.find((e) => e.id === ui.stand.value) || null;
}

/* ---------------------------------------------------------------------------
   Passo 2: do que precisa (seleção múltipla)
   --------------------------------------------------------------------------- */
function card(t, name) {
  return `
    <label class="support-type${t.wide ? ' support-type--wide' : ''}">
      <input class="support-type__input" type="checkbox" name="${escapeHtml(name)}" value="${escapeHtml(t.id)}" />
      <span class="support-type__body">
        ${t.foto
          ? `<img class="support-type__thumb" src="${escapeHtml(t.foto)}" alt="" width="56" height="56" decoding="async" />`
          : `<span class="support-type__icon" aria-hidden="true">${t.icon}</span>`}
        <span class="support-type__text"><span>${escapeHtml(t.label)}</span></span>
      </span>
    </label>`;
}

function renderTypes() {
  ui.types.innerHTML = TIPOS.map((t) => card(t, 'tipo')).join('');
  ui.suboptions.innerHTML = TIPOS.filter((t) => t.opcoes).map((t) => `
    <div class="support-options" data-sub="${escapeHtml(t.id)}" role="group" aria-labelledby="sub-${escapeHtml(t.id)}-title" hidden>
      <p class="support-options__title" id="sub-${escapeHtml(t.id)}-title"><span aria-hidden="true">${t.icon}</span> ${escapeHtml(t.opcoesTitulo)}</p>
      <div class="support-types">${t.opcoes.map((o) => card(o, `opcao-${t.id}`)).join('')}</div>
      ${t.opcoes.some((o) => o.autorizacao) ? `
      <p class="support-auth" data-auth role="note" hidden>
        <strong><span aria-hidden="true">⚠️</span> ${escapeHtml(AVISO_AUTORIZACAO)}</strong>
        O suporte vai confirmar com a produção antes de levar.
      </p>` : ''}
    </div>`).join('');
}

const tipoMarcado = (id) => Boolean(ui.types.querySelector(`input[name="tipo"][value="${CSS.escape(id)}"]:checked`));
const opcoesMarcadas = (tipo) => $$(`input[name="opcao-${CSS.escape(tipo.id)}"]:checked`, ui.suboptions)
  .map((input) => tipo.opcoes.find((o) => o.id === input.value))
  .filter(Boolean);

function updateTypes() {
  $$('[data-sub]', ui.suboptions).forEach((panel) => {
    const tipo = getTipo(panel.dataset.sub);
    panel.hidden = !tipoMarcado(tipo.id);
    const auth = panel.querySelector('[data-auth]');
    if (auth) auth.hidden = !opcoesMarcadas(tipo).some((o) => o.autorizacao);
  });
}

/** Itens escolhidos, na ordem da tela: [{ tipo, opcao }]. */
function selecionados() {
  return TIPOS.filter((t) => tipoMarcado(t.id)).flatMap((tipo) => (tipo.opcoes
    ? opcoesMarcadas(tipo).map((opcao) => ({ tipo, opcao }))
    : [{ tipo, opcao: null }]));
}

const montar = () => montarChamado(selecionados(), state.respostas, state.movimento);

function respostasDe(chave) {
  if (!state.respostas[chave]) state.respostas[chave] = {};
  return state.respostas[chave];
}

/* ---------------------------------------------------------------------------
   Passo 3: perguntas de triagem
   --------------------------------------------------------------------------- */
function itemDaChave(chave) {
  if (chave === CHAVE_MOVIMENTO) return { perguntas: [MOVIMENTO] };
  const [tipoId, opcaoId] = chave.split(':');
  const tipo = getTipo(tipoId);
  return opcaoId ? tipo?.opcoes?.find((o) => o.id === opcaoId) : tipo;
}

const respostasDaChave = (chave) => (chave === CHAVE_MOVIMENTO ? { movimento: state.movimento } : respostasDe(chave));

function questionHtml(p, chave, r) {
  const id = `support-q-${++uid}`;
  const attrs = `data-leaf="${escapeHtml(chave)}" data-q="${escapeHtml(p.id)}"${p.se && !p.se(r) ? ' hidden' : ''}`;
  if (p.tipo === 'escolha') {
    return `
      <div class="support-q" ${attrs}>
        <p class="support-q__label" id="${id}">${escapeHtml(p.texto)}</p>
        <div class="support-choices" role="radiogroup" aria-labelledby="${id}">
          ${p.opcoes.map((o) => `
          <label class="support-choice">
            <input class="support-choice__input" type="radio" name="${escapeHtml(`${chave}__${p.id}`)}" value="${escapeHtml(o.valor)}"${r[p.id] === o.valor ? ' checked' : ''} />
            <span class="support-choice__body">${escapeHtml(o.rotulo)}</span>
          </label>`).join('')}
        </div>
      </div>`;
  }
  const valor = escapeHtml(r[p.id] || '');
  const placeholder = escapeHtml(p.placeholder || '');
  return `
    <label class="field support-q" ${attrs}>
      <span class="field__label">${escapeHtml(p.texto)} <span class="support-optional">(${p.obrigatorio ? 'obrigatório' : 'opcional'})</span></span>
      ${p.multilinha
        ? `<textarea class="textarea support-details" rows="3" maxlength="${p.max || 300}" placeholder="${placeholder}">${valor}</textarea>`
        : `<input class="input" type="text" maxlength="${p.max || 120}" placeholder="${placeholder}" value="${valor}" />`}
    </label>`;
}

function tipHtml(o, chave, index, r) {
  const link = o.link ? ` <a href="${escapeHtml(o.link.href)}">${escapeHtml(o.link.rotulo)}</a>` : '';
  return `<p class="support-tip" data-leaf="${escapeHtml(chave)}" data-tip="${index}"${o.se && !o.se(r) ? ' hidden' : ''}><span aria-hidden="true">💡</span> ${escapeHtml(o.texto)}${link}</p>`;
}

function menuRowHtml(l, i, total) {
  const acao = ACOES_CARDAPIO[l.acao] || ACOES_CARDAPIO.adicionar;
  return `
    <li class="support-menu__row${acao.comValor ? '' : ' support-menu__row--sem-valor'}" data-menu-row="${i}">
      <div class="support-menu__head">
        <span class="support-menu__num">Produto ${i + 1}</span>
        ${total > 1 ? `<button type="button" class="support-menu__remove" data-menu-remove="${i}" aria-label="Remover produto ${i + 1}">✕ Remover</button>` : ''}
      </div>
      <label class="field support-menu__wide">
        <span class="field__label">O que fazer?</span>
        <select class="select" data-menu-field="acao">
          ${Object.entries(ACOES_CARDAPIO).map(([valor, a]) => `<option value="${valor}"${l.acao === valor ? ' selected' : ''}>${a.icon} ${escapeHtml(a.rotulo)}</option>`).join('')}
        </select>
      </label>
      <label class="field support-menu__nome">
        <span class="field__label">Nome do produto</span>
        <input class="input" type="text" maxlength="60" data-menu-field="nome" placeholder="Ex.: Pastel de queijo" value="${escapeHtml(l.nome)}" />
      </label>
      <label class="field" data-menu-valor${acao.comValor ? '' : ' hidden'}>
        <span class="field__label">Valor (R$)</span>
        <input class="input" type="text" inputmode="decimal" maxlength="10" data-menu-field="valor" placeholder="Ex.: 12,00" value="${escapeHtml(l.valor)}" />
      </label>
      <label class="support-check" data-menu-foto${l.acao === 'remover' ? ' hidden' : ''}>
        <input type="checkbox" data-menu-field="foto"${l.foto ? ' checked' : ''} />
        <span><span aria-hidden="true">📷</span> Vou mandar foto deste produto</span>
      </label>
    </li>`;
}

function menuHtml(itens) {
  return `
    <div class="support-menu" data-menu>
      <p class="support-q__label">Quais produtos você quer adicionar, remover ou mudar o preço?</p>
      <ol class="support-menu__list">${itens.map((l, i) => menuRowHtml(l, i, itens.length)).join('')}</ol>
      <button type="button" class="btn btn--wine btn--sm support-menu__add" data-menu-add${itens.length >= MAX_ITENS_CARDAPIO ? ' hidden' : ''}><span aria-hidden="true">➕</span> Adicionar outro produto</button>
      <p class="support-hint"><span aria-hidden="true">📷</span> O WhatsApp não leva foto pelo link. Marque <strong>Vou mandar foto</strong> e, depois de enviar a mensagem, mande as fotos na mesma conversa.</p>
    </div>`;
}

function blockHtml(icon, title, body) {
  return `
    <div class="support-qblock">
      <p class="support-qblock__title"><span aria-hidden="true">${icon}</span> <span>${escapeHtml(title)}</span></p>
      ${body}
    </div>`;
}

function renderQuestions() {
  const chamado = montar();
  const blocks = [];
  if (chamado.precisaMovimento) {
    blocks.push(blockHtml('🚦', 'Movimento', questionHtml(MOVIMENTO, CHAVE_MOVIMENTO, { movimento: state.movimento })));
  }
  for (const it of chamado.itens) {
    const r = respostasDe(it.chave);
    if (it.item.cardapio && !r.itens?.length) r.itens = [novoItemCardapio()];
    const parts = [
      ...(it.item.orientacoes || []).map((o, i) => tipHtml(o, it.chave, i, r)),
      ...(it.item.perguntas || []).map((p) => questionHtml(p, it.chave, r)),
    ];
    if (it.item.cardapio) parts.push(menuHtml(r.itens));
    if (it.item.autorizacao) {
      parts.push(`<p class="support-auth" role="note"><strong><span aria-hidden="true">⚠️</span> ${escapeHtml(AVISO_AUTORIZACAO)}</strong> O suporte vai confirmar com a produção antes de levar.</p>`);
    }
    blocks.push(blockHtml(it.item.icon || it.tipo.icon, it.opcao ? `${it.tipo.label}: ${it.opcao.label}` : it.tipo.label, parts.join('')));
  }
  ui.questions.innerHTML = blocks.join('');
}

/** Mostra ou esconde as perguntas e dicas que dependem de outras respostas. */
function refreshConditionals() {
  $$('[data-leaf]', ui.questions).forEach((el) => {
    const item = itemDaChave(el.dataset.leaf);
    if (!item) return;
    const r = respostasDaChave(el.dataset.leaf);
    const def = el.dataset.q
      ? item.perguntas?.find((p) => p.id === el.dataset.q)
      : item.orientacoes?.[Number(el.dataset.tip)];
    if (def?.se) el.hidden = !def.se(r);
  });
}

function onQuestionInput(target) {
  const menuField = target.dataset.menuField;
  if (menuField) {
    onMenuInput(target, menuField);
    return;
  }
  const wrap = target.closest('.support-q');
  if (!wrap || (target.type === 'radio' && !target.checked)) return;
  const { leaf, q } = wrap.dataset;
  if (leaf === CHAVE_MOVIMENTO) state.movimento = target.value;
  else respostasDe(leaf)[q] = target.value;
  wrap.classList.remove('support-q--invalid');
  target.removeAttribute('aria-invalid');
  refreshConditionals();
}

function onMenuInput(target, field) {
  const row = target.closest('[data-menu-row]');
  const linha = respostasDe('cardapio').itens?.[Number(row?.dataset.menuRow)];
  if (!linha) return;
  linha[field] = target.type === 'checkbox' ? target.checked : target.value;
  target.removeAttribute('aria-invalid');
  if (field !== 'acao') return;
  const comValor = Boolean(ACOES_CARDAPIO[linha.acao]?.comValor);
  row.classList.toggle('support-menu__row--sem-valor', !comValor);
  row.querySelector('[data-menu-valor]').hidden = !comValor;
  const foto = row.querySelector('[data-menu-foto]');
  foto.hidden = linha.acao === 'remover';
  if (foto.hidden) {
    linha.foto = false;
    foto.querySelector('input').checked = false;
  }
}

function redrawMenu(focusIndex) {
  const menu = ui.questions.querySelector('[data-menu]');
  if (!menu) return;
  const { itens } = respostasDe('cardapio');
  menu.querySelector('.support-menu__list').innerHTML = itens.map((l, i) => menuRowHtml(l, i, itens.length)).join('');
  menu.querySelector('[data-menu-add]').hidden = itens.length >= MAX_ITENS_CARDAPIO;
  const target = menu.querySelector(`[data-menu-row="${focusIndex}"] [data-menu-field="nome"]`) || menu.querySelector('[data-menu-add]');
  target?.focus();
}

function onQuestionsClick(event) {
  const add = event.target.closest('[data-menu-add]');
  const remove = event.target.closest('[data-menu-remove]');
  if (!add && !remove) return;
  const r = respostasDe('cardapio');
  if (add) {
    r.itens.push(novoItemCardapio());
    redrawMenu(r.itens.length - 1);
  } else {
    const index = Number(remove.dataset.menuRemove);
    r.itens.splice(index, 1);
    redrawMenu(Math.max(0, index - 1));
  }
  refreshError();
}

/* ---------------------------------------------------------------------------
   Passo 4: revisão e envio
   --------------------------------------------------------------------------- */
function messages() {
  const chamado = montar();
  const base = { evento, exp: currentExp(), chamado, detalhes: ui.details.value };
  return { chamado, resumo: buildMessage({ ...base, mostrarPrioridade: false }), texto: buildMessage(base) };
}

function renderReview() {
  const { resumo, texto } = messages();
  ui.preview.textContent = resumo;
  ui.send.href = whatsappUrl(evento.suporte.whatsapp, texto);
}

function onSendClick(event) {
  for (const step of [1, 2, 3]) {
    const missing = validateStep(step);
    if (missing) {
      event.preventDefault();
      goTo(step, { focus: false });
      showMissing(missing);
      return;
    }
  }
  // Atualiza o horário da mensagem no momento do toque (o link segue o padrão do <a>).
  const { chamado, texto } = messages();
  ui.send.href = whatsappUrl(evento.suporte.whatsapp, texto);
  showToast('Abrindo o WhatsApp… é só tocar em Enviar na conversa.', 4000);

  const fotos = fotosPendentes(chamado);
  ui.sentPhotos.hidden = !fotos.length;
  ui.sentPhotos.textContent = fotos.length ? `📷 Agora mande, na mesma conversa, a foto de: ${fotos.join(', ')}.` : '';
  ui.menuHelp.hidden = !chamado.itens.some((i) => i.item.cardapio);
  ui.sent.hidden = false;
  requestAnimationFrame(() => ui.sent.scrollIntoView({ behavior: 'smooth', block: 'center' }));
}

function startOver() {
  $$('input[type="checkbox"]', ui.types).concat($$('input[type="checkbox"]', ui.suboptions)).forEach((input) => { input.checked = false; });
  state.respostas = {};
  state.movimento = '';
  ui.details.value = '';
  updateTypes();
  goTo(2);
}

/* ---------------------------------------------------------------------------
   Navegação e validação
   --------------------------------------------------------------------------- */
/** O que falta no passo, com o campo para focar; null se está tudo certo. */
function validateStep(step) {
  if (step === 1) {
    if (currentExp()) return null;
    return ui.stand.value === UNLISTED
      ? { el: ui.unlistedName, message: 'Escreva o nome da sua barraca para o suporte te encontrar.' }
      : { el: ui.stand, message: 'Selecione a sua barraca.' };
  }
  if (step === 2) {
    const marcados = TIPOS.filter((t) => tipoMarcado(t.id));
    if (!marcados.length) return { el: ui.types.querySelector('input'), message: 'Escolha do que você precisa (pode marcar mais de uma opção).' };
    const semOpcao = marcados.find((t) => t.opcoes && !opcoesMarcadas(t).length);
    if (semOpcao) {
      return { el: ui.suboptions.querySelector(`input[name="opcao-${CSS.escape(semOpcao.id)}"]`), message: `${semOpcao.opcoesTitulo} Escolha uma opção.` };
    }
    return null;
  }
  if (step === 3) {
    const falta = faltandoChamado(montar());
    if (!falta) return null;
    if (falta.cardapio) {
      return { el: ui.questions.querySelector(`[data-menu-row="${falta.indice}"] [data-menu-field="${falta.campo}"]`), message: falta.mensagem, invalid: true };
    }
    const wrap = ui.questions.querySelector(`.support-q[data-leaf="${CSS.escape(falta.chave)}"][data-q="${CSS.escape(falta.pergunta)}"]`);
    const el = wrap?.querySelector('input, textarea');
    return { el, wrap, message: falta.mensagem, invalid: el?.type !== 'radio' };
  }
  return null;
}

function showError(message) {
  ui.error.textContent = message;
  ui.error.hidden = false;
}

function hideError() {
  ui.error.hidden = true;
  ui.error.textContent = '';
  $$('[aria-invalid]', ui.form).forEach((el) => el.removeAttribute('aria-invalid'));
  $$('.support-q--invalid', ui.form).forEach((el) => el.classList.remove('support-q--invalid'));
}

function showMissing(missing) {
  showError(missing.message);
  missing.wrap?.classList.add('support-q--invalid');
  if (missing.invalid || missing.el === ui.unlistedName) missing.el?.setAttribute('aria-invalid', 'true');
  missing.el?.focus({ preventScroll: true });
  (missing.wrap || missing.el)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/** Com o aviso de erro aberto, atualiza o texto (ou some) conforme a pessoa corrige. */
function refreshError() {
  if (ui.error.hidden) return;
  const missing = validateStep(state.step);
  if (missing) ui.error.textContent = missing.message;
  else hideError();
}

function goTo(step, { focus = true } = {}) {
  state.step = step;
  ui.steps.forEach((el) => { el.hidden = Number(el.dataset.step) !== step; });
  if (step === 3) renderQuestions();
  if (step === 4) {
    ui.sent.hidden = true;
    renderReview();
  }
  ui.progressLabel.textContent = `Passo ${step} de 4 · ${NOMES_PASSOS[step]}`;
  ui.progressSegs.forEach((seg, i) => seg.classList.toggle('is-done', i < step));
  ui.back.hidden = step === 1;
  ui.next.hidden = step === 4;
  ui.send.hidden = step !== 4;
  ui.sendNote.hidden = step !== 4;
  hideError();
  if (!focus) return;
  ui.progress.scrollIntoView({ behavior: 'smooth', block: 'start' });
  ui.steps[step - 1].querySelector('.support-step__title')?.focus({ preventScroll: true });
}

function onNext() {
  const missing = validateStep(state.step);
  if (missing) {
    showMissing(missing);
    return;
  }
  if (state.step < 4) goTo(state.step + 1);
}

function onFormChange(event) {
  if (ui.questions.contains(event.target)) onQuestionInput(event.target);
  ui.unlistedBox.hidden = ui.stand.value !== UNLISTED;
  updateTypes();
  if (state.step === 4) renderReview();
  refreshError();
}

/**
 * Marca a solicitação pedida por um guia dos Informativos e leva o expositor ao
 * passo 2 (ou ao 1, se ainda não escolheu a barraca).
 */
export function selecionarSolicitacao(tipoId, opcaoId = null) {
  if (!ui.form || ui.form.hidden) return;
  const tipoInput = ui.types.querySelector(`input[name="tipo"][value="${CSS.escape(tipoId)}"]`);
  if (!tipoInput) return;
  tipoInput.checked = true;
  if (opcaoId) {
    const opcaoInput = ui.suboptions.querySelector(`input[name="opcao-${CSS.escape(tipoId)}"][value="${CSS.escape(opcaoId)}"]`);
    if (opcaoInput) opcaoInput.checked = true;
  }
  updateTypes();
  const semBarraca = Boolean(validateStep(1));
  goTo(semBarraca ? 1 : 2);
  showToast(semBarraca ? 'Solicitação marcada! Primeiro, escolha a sua barraca.' : 'Solicitação marcada! Confira e toque em Avançar.', 3500);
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
    progress: $('#support-progress'),
    progressLabel: $('#support-progress-label'),
    stand: $('#support-stand'),
    unlistedBox: $('#support-unlisted'),
    unlistedName: $('#support-unlisted-name'),
    unlistedCode: $('#support-unlisted-code'),
    types: $('#support-types'),
    suboptions: $('#support-suboptions'),
    questions: $('#support-questions'),
    details: $('#support-details'),
    preview: $('#support-preview'),
    sent: $('#support-sent'),
    sentPhotos: $('#support-sent-photos'),
    menuHelp: $('#support-menu-help'),
    again: $('#support-again'),
    error: $('#support-error'),
    back: $('#support-back'),
    next: $('#support-next'),
    send: $('#support-send'),
    sendNote: $('#support-send-note'),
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
    ui.steps = $$('[data-step]', ui.form).sort((a, b) => a.dataset.step - b.dataset.step);
    ui.progressSegs = $$('.support-progress__seg', ui.progress);
    if (ui.steps.length !== 4) throw new Error('Passos do formulário ausentes na página');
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
  ui.form.addEventListener('change', onFormChange);
  ui.form.addEventListener('input', onFormChange);
  ui.form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (state.step < 4) onNext();
  });
  ui.questions.addEventListener('click', onQuestionsClick);
  ui.next.addEventListener('click', onNext);
  ui.back.addEventListener('click', () => goTo(Math.max(1, state.step - 1)));
  ui.send.addEventListener('click', onSendClick);
  ui.again.addEventListener('click', startOver);

  ui.form.hidden = false;
  ui.unlistedBox.hidden = ui.stand.value !== UNLISTED;
  updateTypes();
  goTo(1, { focus: false });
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
