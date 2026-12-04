/**
 * Triagem do chamado de suporte: catálogo de solicitações, perguntas de cada
 * item, matriz de prioridade e texto da mensagem do WhatsApp.
 *
 * A prioridade de um incidente sai da matriz impacto x urgência (padrão ITIL):
 * o impacto vem das respostas do item (consegue vender ou não?) e a urgência
 * vem do movimento da barraca. Solicitações têm prioridade fixa. Um chamado
 * pode ter vários itens; a prioridade dele é a do item mais urgente.
 *
 * Só lógica, sem acesso à página: pode ser importado no Node.
 */
import { formatBRL } from './utils.js';

/** P1 é a mais urgente. `bolinha` vai na mensagem do WhatsApp. */
export const PRIORIDADES = {
  1: { rotulo: 'Crítica', bolinha: '🔴' },
  2: { rotulo: 'Alta', bolinha: '🔴' },
  3: { rotulo: 'Média', bolinha: '🟠' },
  4: { rotulo: 'Baixa', bolinha: '🟡' },
  5: { rotulo: 'Programada', bolinha: '🔵' },
};

export const AVISO_AUTORIZACAO = 'Sujeito a autorização prévia da produção do evento.';

/* ---------------------------------------------------------------------------
   Matriz de prioridade
   --------------------------------------------------------------------------- */
const NIVEL = { alto: 0, medio: 1, baixo: 2 };

/** Linhas: impacto alto, médio, baixo. Colunas: urgência alta, média, baixa. */
export const MATRIZ = [
  [1, 2, 3],
  [2, 3, 4],
  [3, 4, 5],
];

export function prioridadePorMatriz(impacto, urgencia) {
  if (!(impacto in NIVEL) || !(urgencia in NIVEL)) return null;
  return MATRIZ[NIVEL[impacto]][NIVEL[urgencia]];
}

/* ---------------------------------------------------------------------------
   Perguntas
   --------------------------------------------------------------------------- */
/**
 * Pergunta de múltipla escolha (sempre obrigatória quando visível).
 * `opcoes`: [valor, texto na tela, texto na mensagem (opcional)].
 * `se(respostas)` esconde a pergunta enquanto for falso.
 */
const escolha = (id, texto, curto, opcoes, extra = {}) => ({
  id,
  tipo: 'escolha',
  texto,
  curto,
  opcoes: opcoes.map(([valor, rotulo, resumo]) => ({ valor, rotulo, resumo: resumo || rotulo })),
  ...extra,
});

const campo = (id, texto, curto, extra = {}) => ({ id, tipo: 'texto', texto, curto, obrigatorio: false, ...extra });

const SIM_NAO = [['sim', 'Sim'], ['nao', 'Não']];

/** Pergunta única do chamado, feita quando algum item depende do movimento. */
export const MOVIMENTO = escolha('movimento', 'Como está o movimento na sua barraca agora?', 'Movimento agora', [
  ['alto', '🔥 Muito movimento, com fila', 'Alto (com fila)'],
  ['medio', '🙂 Movimento normal', 'Médio'],
  ['baixo', '😌 Pouco movimento', 'Baixo'],
]);

export const ACOES_CARDAPIO = {
  adicionar: { rotulo: 'Adicionar item', icon: '➕', comValor: true },
  remover: { rotulo: 'Remover item', icon: '➖', comValor: false },
  alterar: { rotulo: 'Alterar preço', icon: '✏️', comValor: true },
};

/* ---------------------------------------------------------------------------
   Catálogo
   Cada item escolhível (a categoria ou uma das suas `opcoes`) tem:
   - `impacto(r)`: 'alto' | 'medio' | 'baixo' → prioridade pela matriz (usa o movimento);
   - ou `prioridade(r)`: número fixo de 1 a 5 (solicitações).
   `natureza` é 'incidente' ou 'solicitacao' (ou função das respostas).
   --------------------------------------------------------------------------- */
const equipamento = (id, label, foto, nome, extra = {}) => ({
  id,
  label,
  foto,
  natureza: 'solicitacao',
  prioridade: () => 5,
  autorizacao: true,
  frase: (s) => `Preciso de ${nome} no stand ${s}.`,
  perguntas: [campo('recado', 'Quantidade ou recado para o suporte', 'Recado', { placeholder: 'Ex.: preciso de 2' })],
  ...extra,
});

const CATALOGO = [
  {
    id: 'maquina',
    label: 'Máquina e pagamentos',
    icon: '💳',
    opcoesTitulo: 'O que está acontecendo com a máquina?',
    opcoes: [
      {
        id: 'falha',
        label: 'Máquina travou / com erro',
        icon: '🛠️',
        natureza: 'incidente',
        frase: (s) => `Deu um problema na máquina, por favor venha ao stand ${s}.`,
        orientacoes: [{
          texto: 'Já tentou reiniciar a máquina? Muitos travamentos se resolvem em 1 minuto.',
          link: { href: '#info-travou', rotulo: 'Ver o passo a passo' },
        }],
        perguntas: [
          escolha('outra', 'Tem outra maquininha funcionando na sua barraca?', 'Outra máquina funcionando', SIM_NAO),
          campo('erro', 'O que aparece na tela?', 'Na tela', { placeholder: 'Ex.: "Sem comunicação", tela preta…' }),
        ],
        impacto: (r) => ({ nao: 'alto', sim: 'medio' })[r.outra] || null,
      },
      {
        id: 'bateria',
        label: 'Bateria acabando',
        icon: '🔋',
        natureza: 'incidente',
        frase: (s) => `A bateria da máquina está acabando, por favor venha ao stand ${s}.`,
        perguntas: [
          escolha('outra', 'Tem outra maquininha com bateria na sua barraca?', 'Outra máquina com bateria', SIM_NAO),
          escolha('nivel', 'Quanto de bateria ainda resta?', 'Bateria restante', [
            ['menos10', 'Menos de 10%'],
            ['10a20', 'Entre 10% e 20%'],
            ['mais20', 'Mais de 20%'],
          ], { se: (r) => r.outra === 'nao' }),
        ],
        impacto: (r) => {
          if (r.outra === 'sim') return 'baixo';
          if (r.outra !== 'nao') return null;
          return ({ menos10: 'alto', '10a20': 'medio', mais20: 'baixo' })[r.nivel] || null;
        },
      },
      {
        id: 'estorno',
        label: 'Estorno / cancelamento de venda',
        icon: '🧾',
        natureza: 'incidente',
        wide: true,
        frase: (s) => `Preciso cancelar/estornar uma venda, por favor venha ao stand ${s}.`,
        orientacoes: [{ texto: 'Não tente desfazer a venda sozinho: o suporte faz o estorno com segurança.' }],
        perguntas: [
          escolha('cliente', 'O cliente está esperando no stand?', 'Cliente esperando', SIM_NAO),
          campo('venda', 'Valor e horário da venda', 'Venda', { placeholder: 'Ex.: R$ 25,00 às 19h40' }),
        ],
        impacto: (r) => ({ sim: 'medio', nao: 'baixo' })[r.cliente] || null,
      },
    ],
  },
  {
    id: 'bobina',
    label: 'Bobina',
    icon: '🧻',
    natureza: (r) => (r.tem === 'nao' ? 'incidente' : 'solicitacao'),
    frase: (s) => `Estou precisando de bobina, stand ${s}. Por favor, me encontrar.`,
    orientacoes: [{
      se: (r) => r.tem === 'nao',
      texto: 'Enquanto o suporte não chega, peça uma bobina emprestada ao expositor ao lado. Assim você não para de vender.',
    }],
    perguntas: [
      escolha('tem', 'Ainda tem bobina na barraca?', 'Ainda tem bobina', [
        ['fim', 'Sim, mas está acabando'],
        ['nao', 'Não, acabou'],
      ]),
      escolha('emprestada', 'Já pediu uma emprestada ao expositor ao lado?', 'Bobina emprestada', [
        ['sim', 'Sim, consegui uma emprestada', 'Conseguiu emprestada'],
        ['ninguem', 'Pedi, mas ninguém tinha', 'Pediu, ninguém tinha'],
        ['naopedi', 'Ainda não pedi', 'Ainda não pediu'],
      ], { se: (r) => r.tem === 'nao' }),
      campo('quantidade', 'Quantas bobinas você precisa?', 'Quantidade', { placeholder: 'Ex.: 3', max: 20 }),
    ],
    impacto: (r) => {
      if (r.tem === 'fim') return 'baixo';
      if (r.tem !== 'nao') return null;
      return ({ sim: 'baixo', ninguem: 'alto', naopedi: 'medio' })[r.emprestada] || null;
    },
  },
  {
    id: 'fechamento',
    label: 'Fechamento de caixa',
    icon: '🔒',
    natureza: 'solicitacao',
    frase: (s) => `Vou encerrar as vendas e preciso fazer o fechamento de caixa. Por favor, venha ao stand ${s}.`,
    orientacoes: [{ texto: 'Por volta das 21h30 o suporte passa em todas as barracas para o fechamento. Só peça aqui se for encerrar antes.' }],
    perguntas: [
      escolha('quando', 'Quando você vai encerrar as vendas?', 'Vai encerrar', [
        ['agora', 'Agora ou em até 30 minutos', 'Agora / em até 30 min'],
        ['depois', 'Mais tarde', 'Mais tarde'],
      ]),
      campo('horario', 'Horário em que vai encerrar', 'Horário', { placeholder: 'Ex.: 20h', max: 20 }),
    ],
    prioridade: (r) => ({ agora: 3, depois: 4 })[r.quando] || null,
  },
  {
    id: 'cardapio',
    label: 'Alteração de cardápio',
    icon: '📋',
    natureza: 'solicitacao',
    cardapio: true,
    frase: (s) => `Preciso alterar o cardápio da barraquinha ${s}.`,
    perguntas: [],
    prioridade: () => 4,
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
  {
    id: 'outros',
    label: 'Outros',
    icon: '✍️',
    natureza: (r) => (r.impedindo === 'sim' || r.impedindo === 'parte' ? 'incidente' : 'solicitacao'),
    frase: (s) => `Solicitação do stand ${s}.`,
    perguntas: [
      campo('descricao', 'Descreva o que você precisa', 'Descrição', { obrigatorio: true, multilinha: true, max: 400 }),
      escolha('impedindo', 'Isso está impedindo você de vender?', 'Impede as vendas', [
        ['sim', 'Sim, não consigo vender', 'Sim'],
        ['parte', 'Em parte', 'Em parte'],
        ['nao', 'Não', 'Não'],
      ]),
    ],
    impacto: (r) => ({ sim: 'alto', parte: 'medio', nao: 'baixo' })[r.impedindo] || null,
  },
];

export const TIPOS = CATALOGO;

export const getTipo = (id) => TIPOS.find((t) => t.id === id) || null;

/** Chave de um item escolhido: "bobina" ou "maquina:falha". */
export const chaveItem = (tipo, opcao = null) => (opcao ? `${tipo.id}:${opcao.id}` : tipo.id);

export const usaMovimento = (item) => typeof item.impacto === 'function';

const visivel = (pergunta, r) => !pergunta.se || pergunta.se(r);

/* ---------------------------------------------------------------------------
   Cardápio
   --------------------------------------------------------------------------- */
export const novoItemCardapio = () => ({ acao: 'adicionar', nome: '', valor: '', foto: false });

/** "12", "12,5", "R$ 1.234,56" ou "12.50" → número; null se não for um valor válido. */
export function parseValor(text) {
  let raw = String(text ?? '').replace(/[^\d.,]/g, '');
  if (!raw) return null;
  if (raw.includes(',')) raw = raw.replace(/\./g, '').replace(',', '.');
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : null;
}

const linhaPreenchida = (l) => Boolean(String(l.nome || '').trim() || String(l.valor || '').trim());

function faltaCardapio(linhas = []) {
  const preenchidas = linhas.map((l, indice) => ({ ...l, indice })).filter(linhaPreenchida);
  if (!preenchidas.length) {
    return { indice: 0, campo: 'nome', mensagem: 'Cardápio: escreva pelo menos um produto que você quer mudar.' };
  }
  for (const l of preenchidas) {
    const n = l.indice + 1;
    if (!String(l.nome || '').trim()) return { indice: l.indice, campo: 'nome', mensagem: `Cardápio, item ${n}: escreva o nome do produto.` };
    if (ACOES_CARDAPIO[l.acao]?.comValor && parseValor(l.valor) === null) {
      return { indice: l.indice, campo: 'valor', mensagem: `Cardápio, item ${n}: informe o valor de "${l.nome.trim()}" (ex.: 12,00).` };
    }
  }
  return null;
}

/* ---------------------------------------------------------------------------
   Avaliação do chamado
   --------------------------------------------------------------------------- */
/** Primeira resposta que falta no item, ou null. */
export function faltandoItem(item, r = {}) {
  for (const p of item.perguntas || []) {
    if (!visivel(p, r)) continue;
    const valor = String(r[p.id] ?? '').trim();
    if (valor) continue;
    if (p.tipo === 'escolha') return { pergunta: p.id, mensagem: `${item.label}: ${p.texto}` };
    if (p.obrigatorio) return { pergunta: p.id, mensagem: `${item.label}: ${p.texto.toLowerCase()} antes de continuar.` };
  }
  if (item.cardapio) {
    const falta = faltaCardapio(r.itens);
    if (falta) return { cardapio: true, ...falta };
  }
  return null;
}

export function avaliarItem(item, r = {}, movimento = '') {
  const falta = faltandoItem(item, r);
  const impacto = usaMovimento(item) ? item.impacto(r) : null;
  let prioridade = null;
  if (!falta) prioridade = usaMovimento(item) ? prioridadePorMatriz(impacto, movimento) : item.prioridade(r);
  const natureza = typeof item.natureza === 'function' ? item.natureza(r) : item.natureza;
  return { falta, impacto, prioridade, natureza };
}

/**
 * `selecionados`: [{ tipo, opcao }] na ordem da tela. `respostas`: { [chave]: { [pergunta]: valor } }.
 * A prioridade do chamado só existe quando todos os itens estão respondidos.
 */
export function montarChamado(selecionados, respostas = {}, movimento = '') {
  const itens = selecionados.map(({ tipo, opcao = null }) => {
    const item = opcao || tipo;
    const chave = chaveItem(tipo, opcao);
    const r = respostas[chave] || {};
    return { tipo, opcao, item, chave, respostas: r, ...avaliarItem(item, r, movimento) };
  });
  const precisaMovimento = itens.some((i) => usaMovimento(i.item));
  const completo = itens.length > 0 && itens.every((i) => i.prioridade);
  return {
    itens,
    precisaMovimento,
    movimento,
    prioridade: completo ? Math.min(...itens.map((i) => i.prioridade)) : null,
    natureza: itens.some((i) => i.natureza === 'incidente') ? 'incidente' : 'solicitacao',
  };
}

/** O que falta responder no passo das perguntas: o movimento primeiro, depois cada item na ordem. */
export function faltandoChamado(chamado) {
  if (chamado.precisaMovimento && !chamado.movimento) {
    return { chave: 'movimento', pergunta: 'movimento', mensagem: MOVIMENTO.texto };
  }
  const item = chamado.itens.find((i) => i.falta);
  return item ? { chave: item.chave, ...item.falta } : null;
}

/** Itens do cardápio marcados com "vou mandar foto". */
export function fotosPendentes(chamado) {
  return chamado.itens
    .filter((i) => i.item.cardapio)
    .flatMap((i) => (i.respostas.itens || []).filter((l) => l.foto && linhaPreenchida(l)).map((l) => l.nome.trim()));
}

/* ---------------------------------------------------------------------------
   Mensagem do WhatsApp
   --------------------------------------------------------------------------- */
export function standLabel(exp) {
  return exp.code ? `${exp.code} — ${exp.name}` : exp.name;
}

function formatWhen(date) {
  const dia = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const hora = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

function linhasRespostas(item, r) {
  const lines = [];
  for (const p of item.perguntas || []) {
    if (!visivel(p, r)) continue;
    const valor = String(r[p.id] ?? '').trim();
    if (!valor) continue;
    const texto = p.tipo === 'escolha' ? p.opcoes.find((o) => o.valor === valor)?.resumo || valor : valor;
    lines.push(`• ${p.curto}: ${texto}`);
  }
  if (item.cardapio) {
    const linhas = (r.itens || []).filter(linhaPreenchida);
    for (const l of linhas) {
      const acao = ACOES_CARDAPIO[l.acao] || ACOES_CARDAPIO.adicionar;
      const valor = acao.comValor && parseValor(l.valor) !== null ? ` — ${formatBRL(parseValor(l.valor))}` : '';
      lines.push(`${acao.icon} ${acao.rotulo.replace(' item', '')}: ${l.nome.trim()}${valor}${l.foto ? ' 📷' : ''}`);
    }
    if (linhas.some((l) => l.foto)) lines.push('📷 _As fotos dos itens marcados vão em seguida, nesta conversa._');
  }
  return lines;
}

/**
 * Texto final, em tópicos com ícones (formatação do WhatsApp: *negrito*, _itálico_).
 * Com `mostrarPrioridade: false` sai o resumo da tela, sem os códigos P1 a P5.
 */
export function buildMessage({ evento, exp, chamado, detalhes = '', when = new Date(), mostrarPrioridade = true }) {
  const nome = evento?.nomeCurto || 'Espaço ANNAKÁ';
  const stand = standLabel(exp);
  const nivel = chamado.prioridade;
  const p = PRIORIDADES[nivel];
  const itens = [...chamado.itens].sort((a, b) => a.prioridade - b.prioridade);
  const varios = itens.length > 1;
  const extra = detalhes.trim();

  const lines = [
    mostrarPrioridade ? `${p.bolinha} *[P${nivel}] SUPORTE — ${nome}*` : `*SUPORTE — ${nome}*`,
    '',
    `🏪 *Barraca:* ${stand}${exp.unlisted ? ' *(NÃO ESTÁ NA LISTA)*' : ''}`,
    chamado.natureza === 'incidente' ? '🚨 *Tipo:* Incidente' : '📌 *Tipo:* Solicitação',
  ];
  if (chamado.precisaMovimento) {
    lines.push(`🚦 *${MOVIMENTO.curto}:* ${MOVIMENTO.opcoes.find((o) => o.valor === chamado.movimento)?.resumo || '—'}`);
  }
  if (mostrarPrioridade) lines.push(`${p.bolinha} *Prioridade:* P${nivel} — ${p.rotulo}${varios ? ' (do item mais urgente)' : ''}`);

  itens.forEach((it, i) => {
    const titulo = it.opcao ? `${it.tipo.label}: ${it.opcao.label}` : it.tipo.label;
    const selo = mostrarPrioridade && varios ? ` · ${PRIORIDADES[it.prioridade].bolinha} P${it.prioridade}` : '';
    lines.push('', `${it.item.icon || it.tipo.icon} *${varios ? `${i + 1}. ` : ''}${titulo}*${selo}`, `💬 ${it.item.frase(stand)}`);
    lines.push(...linhasRespostas(it.item, it.respostas));
  });

  if (itens.some((it) => it.item.autorizacao)) lines.push('', `⚠️ *Importante:* ${AVISO_AUTORIZACAO}`);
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
