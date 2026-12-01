/**
 * Aba "Evento & Horários" (dados de data/evento.json), rota no Google Maps,
 * Instagram oficial e rodapé de créditos (Realização, Apoio Cultural, Parceiros).
 */
import { escapeHtml } from '../utils.js';

export function renderInfo(evento) {
  const container = document.getElementById('info-content');
  const ig = evento.instagram;

  container.innerHTML = `
    <div class="info-hero sparkle-bg">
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
        <h3 class="info-card__title" id="info-attractions">Atrações Especiais</h3>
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

function creditName(entry, hero = false) {
  return `<span class="credit__name ${hero ? 'credit__name--hero' : ''}">${escapeHtml(entry.nome)}${entry.complemento ? `<small>${escapeHtml(entry.complemento)}</small>` : ''}</span>`;
}

function creditGroup(label, entries, hero = false) {
  const sep = '<span class="credit__sep" aria-hidden="true">•</span>';
  return `
    <div class="credit">
      <span class="credit__label">${escapeHtml(label)}</span>
      <div class="credit__logos">${entries.map((e) => creditName(e, hero)).join(sep)}</div>
    </div>`;
}

export function renderFooter(evento) {
  const { realizacao, apoioCultural, parceiros } = evento.creditos;
  document.getElementById('footer-credits').innerHTML = [
    creditGroup('Realização', realizacao, true),
    creditGroup('Apoio Cultural', apoioCultural),
    creditGroup('Parceiros', parceiros),
  ].join('');
}

/** Aplica links vindos do evento.json nos elementos estáticos do HTML. */
export function bindStaticLinks(evento) {
  document.querySelectorAll('[data-bind-href="instagram"]').forEach((a) => {
    a.href = evento.instagram.url;
  });
}
