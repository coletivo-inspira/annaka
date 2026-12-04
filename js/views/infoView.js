/**
 * Aba "Evento & Horários" (dados de data/evento.json), rota no Google Maps,
 * Instagram oficial e rodapé de créditos (Realização, Apoio Cultural, Parceiros).
 */
import { escapeHtml } from '../utils.js';


/** Agenda pública: datas ISO locais do evento, sem depender do fuso do visitante. */
function renderAgenda(evento) {
  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const itens = [...(evento.programacao || [])].sort((a,b) => a.data.localeCompare(b.data) || a.horario.localeCompare(b.horario, 'pt-BR', { numeric: true }));
  const cards = (lista) => lista.map(a => {
    const date = new Date(a.data + 'T12:00:00-03:00');
    const dia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' }).format(date);
    const mes = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'America/Sao_Paulo' }).format(date).replace('.', '');
    return `<article class="natal-agenda__card">
      <div class="natal-agenda__date"><span>${escapeHtml(dia)}</span><strong>${escapeHtml(a.data.slice(8,10))}</strong><span>${escapeHtml(mes)}</span></div>
      <div class="natal-agenda__body"><p class="natal-agenda__meta">${escapeHtml(a.categoria || 'Atração')} · <time datetime="${escapeHtml(a.data)}">${escapeHtml(a.horario)}</time></p>
        <h4>${escapeHtml(a.titulo)}</h4><p>${escapeHtml(a.descricao || '')}</p>
        <p class="natal-agenda__place">📍 ${escapeHtml(a.local || evento.local.referencia)}</p>
      </div><span class="natal-agenda__symbol" aria-hidden="true">${escapeHtml(a.icone || '★')}</span>
    </article>`;
  }).join('');
  const proximas = itens.filter(a => a.data >= hoje), anteriores = itens.filter(a => a.data < hoje);
  return `<section class="natal-agenda" id="agenda-publica" aria-labelledby="agenda-title">
    <div class="natal-agenda__heading"><div><p class="natal-agenda__eyebrow">★ A magia acontece aqui</p><h3 id="agenda-title">Programação de Natal</h3><p>Escolha seu dia e venha viver o Natal com a gente.</p></div><span class="natal-agenda__free">Entrada gratuita</span></div>
    <h4 class="natal-agenda__group">Próximas atrações</h4>
    ${proximas.length ? cards(proximas) : '<p class="natal-agenda__empty">Novas atrações serão divulgadas conforme confirmação da produção. Confira também os horários e atrações recorrentes abaixo.</p>'}
    <p class="natal-agenda__note">Agenda em atualização. Acompanhe <a href="${escapeHtml(evento.instagram.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(evento.instagram.usuario)}</a> para novidades.</p>
    ${anteriores.length ? `<details class="natal-agenda__past"><summary>Atrações anteriores (${anteriores.length})</summary>${cards(anteriores)}</details>` : ''}
  </section>`;
}

export function renderInfo(evento) {
  const container = document.getElementById('info-content');
  const ig = evento.instagram;

  container.innerHTML = `
    ${renderAgenda(evento)}
    <div class="info-hero sparkle-bg natal-info-hero">
      <p class="hero__kicker"><span aria-hidden="true">🎄</span> Guia Oficial do Visitante</p>
      <h2 class="info-hero__title text-gold-gradient" id="info-title">${escapeHtml(evento.nome)}</h2>
      <p class="info-hero__text">${escapeHtml(evento.descricao)}</p>
      <div class="info-hero__actions">
        <a class="btn btn--gold btn--pill btn--lg" href="${escapeHtml(ig.url)}" target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">📸</span> Acompanhar ${escapeHtml(ig.usuario)} no Instagram</a>
        <a class="btn btn--ghost-light btn--pill btn--lg" href="${escapeHtml(evento.local.rotaUrl)}" target="_blank" rel="noopener noreferrer">
          <span aria-hidden="true">📍</span> Abrir Rota no Google Maps</a>
      </div>
    </div>

    <div class="info-grid">
      <section class="info-card" aria-labelledby="info-hours">
        <div class="info-card__icon" aria-hidden="true">⏰</div>
        <h3 class="info-card__title" id="info-hours">Datas e Horários</h3>
        <ul class="info-list">
          <li class="info-list__row"><span class="info-list__key">Período</span><span class="info-list__val">${escapeHtml(evento.periodo.rotulo)} (${escapeHtml(evento.periodo.dias)} dias)</span></li>
          ${evento.horarios.map((h) => `
            <li class="info-list__row"><span class="info-list__key">${escapeHtml(h.dias)}</span><span class="info-list__val">${escapeHtml(h.horario)}</span></li>`).join('')}
          <li class="info-list__row"><span class="info-list__key">Ingresso</span><span class="info-list__val info-list__val--free">${escapeHtml(evento.entrada)}</span></li>
        </ul>
      </section>

      <section class="info-card" aria-labelledby="info-attractions">
        <div class="info-card__icon" aria-hidden="true">🎄</div>
        <h3 class="info-card__title" id="info-attractions">Atrações recorrentes e experiências</h3>
        <ul class="info-list">
          ${evento.atracoes.map((a) => `
            <li class="info-list__item"><span aria-hidden="true">${escapeHtml(a.icone)}</span><span><strong>${escapeHtml(a.titulo)}</strong> — ${escapeHtml(a.descricao)}</span></li>`).join('')}
        </ul>
      </section>

      <section class="info-card" aria-labelledby="info-location">
        <div class="info-card__icon" aria-hidden="true">📍</div>
        <h3 class="info-card__title" id="info-location">Localização &amp; Pagamento</h3>
        <address class="info-address" style="font-style:normal">
          <strong>${escapeHtml(evento.local.nome)}</strong><br />
          ${escapeHtml(evento.local.referencia)}<br />
          ${escapeHtml(evento.local.endereco)}
        </address>
        <div class="info-pay">
          <strong>💳 ${escapeHtml(evento.pagamento.sistema)}:</strong> ${escapeHtml(evento.pagamento.descricao)}
          <div class="pay-tags">${evento.pagamento.formas.map((f) => `<span class="tag">${escapeHtml(f)}</span>`).join('')}</div>
        </div>
        <a class="btn btn--wine" href="${escapeHtml(evento.local.rotaUrl)}" target="_blank" rel="noopener noreferrer">🧭 Como chegar</a>
      </section>
    </div>`;
}

function creditLogo(entry) {
  const label = [entry.nome, entry.complemento].filter(Boolean).join(' ');
  if (!entry.logo) {
    return `<span class="partner partner--text"><span class="credit__name">${escapeHtml(entry.nome)}${entry.complemento ? `<small>${escapeHtml(entry.complemento)}</small>` : ''}</span></span>`;
  }
  return `
    <figure class="partner${entry.legenda ? ' partner--emblem' : ''}" title="${escapeHtml(label)}">
      <img src="${escapeHtml(entry.logo)}" alt="${escapeHtml(label)}" loading="lazy" decoding="async" />
      ${entry.legenda ? `<figcaption class="partner__caption" aria-hidden="true">${escapeHtml(entry.legenda)}</figcaption>` : ''}
    </figure>`;
}

function creditGroup(label, entries, modifier) {
  return `
    <div class="credit credit--${modifier}">
      <span class="credit__label">${escapeHtml(label)}</span>
      <div class="credit__logos">${entries.map(creditLogo).join('')}</div>
    </div>`;
}

export function renderFooter(evento) {
  const { realizacao, apoioCultural, parceiros } = evento.creditos;
  document.getElementById('footer-credits').innerHTML = [
    creditGroup('Realização', realizacao, 'realizacao'),
    creditGroup('Apoio Cultural', apoioCultural, 'apoio'),
    creditGroup('Parceiros', parceiros, 'parceiros'),
  ].join('');
}

/** Aplica links vindos do evento.json nos elementos estáticos do HTML. */
export function bindStaticLinks(evento) {
  document.querySelectorAll('[data-bind-href="instagram"]').forEach((a) => {
    a.href = evento.instagram.url;
  });
}
