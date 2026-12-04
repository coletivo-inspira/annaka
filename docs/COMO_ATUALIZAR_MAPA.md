# 🗺️ Como atualizar o mapa e os cardápios

Guia rápido para a equipe de produção do **Espaço ANNAKÁ — Gastronomia no Natal**. Não precisa instalar nada: basta um navegador e acesso ao repositório no GitHub.

---

## Opção A — Pelo Modo Editor (recomendado)

### 1. Abrir o editor

Abra o site com `?editor=1` no final do endereço:

```
https://coletivo-inspira.github.io/annaka/?editor=1
```

Ou clique em **✏️ Editar Mapa** no topo da página. Uma barra amarela **MODO EDITOR** aparece.

### 2. Ajustar as barracas

| Quero… | Como |
| --- | --- |
| **Mover** uma barraca | Arraste no mapa. No teclado: selecione a barraca com `Tab` e use as setas (`Shift` + seta move 10 px). |
| **Trocar duas barracas de lugar** | Clique na barraca → **🔁 Trocar de lugar com outra barraca** → escolha a outra. Posição, número e zona são trocados em 1 clique. |
| **Mudar nome, subtítulo ou zona** | Clique na barraca e edite os campos no topo da gaveta. |
| **Mudar a categoria** (cor e ícone) | Campo **Categoria**: o mapa atualiza na hora. |
| **Mudar tamanho ou girar** | Campos **Largura**, **Altura** e **Rotação (°)**. O número e o ícone continuam retos. |
| **Ajuste fino da posição** | Campos **Pos X** e **Pos Y**. |
| **Adicionar item ao cardápio** | Na seção **🍽️ Cardápio**, última linha: subcategoria (ex.: *Bebidas*), nome e preço → **+** (ou `Enter`). |
| **Editar item / preço** | Altere direto na lista. Salva ao sair do campo. |
| **Remover item** | Botão **✕** ao lado do item. |
| **Aviso na barraca** | Campo **Observação** (aparece em destaque no cardápio da barraca). |

> As alterações ficam salvas **só no seu navegador** (rascunho) até você publicar. Os visitantes não as veem antes disso.

### 3. Baixar o arquivo

Clique em **⬇️ Baixar expositores.json** na barra amarela. O arquivo baixado já está no formato certo.

### 4. Publicar no GitHub

1. Abra o repositório no GitHub e entre na pasta `data/`.
2. Clique em **Add file → Upload files** e arraste o `expositores.json` baixado (ele substitui o atual).
3. Escreva uma mensagem (ex.: *"Troca Barraca 05 com 12 e atualiza preços"*).
4. Escolha **Commit directly to the `main` branch** ou crie um Pull Request e clique em **Merge**.

### 5. Conferir

Abra a aba **Actions** do repositório. Em menos de 1 minuto o workflow **Deploy Automático — GitHub Pages** fica verde ✅ e o site é atualizado. Recarregue a página para ver.

Se ficar vermelho ❌, o arquivo tem algum erro. Clique no workflow para ver a mensagem (ex.: *"número de barraca repetido"*). **O site antigo continua no ar** até a correção.

### Outras ações da barra do editor

- **📋 Copiar JSON**: copia o conteúdo para colar no editor do GitHub (lápis ✏️ em `data/expositores.json`).
- **📂 Importar JSON**: carrega um `expositores.json` (arquivo ou texto colado) para continuar a edição em outro computador.
- **↺ Restaurar Padrão**: descarta o rascunho do navegador e volta à versão publicada.

---

## Opção B — Editando o JSON direto no GitHub

Para corrigir um preço rápido: abra `data/expositores.json` no GitHub, clique no lápis ✏️ e edite. Cada item do cardápio ocupa uma linha:

```json
{"cat":"Chopp","name":"Chopp Cristal 300ml","price":12},
```

- `price` é um número com **ponto** como separador decimal (`39.9`, nunca `39,90`) e sem `R$`.
- Toda linha termina com vírgula, **menos a última** de cada lista.

### Campos de cada barraca

| Campo | Significado |
| --- | --- |
| `id` | Identificador fixo do expositor (não mude; é usado no roteiro dos visitantes). |
| `code` | Número da barraca no mapa (`"01"` a `"28"`). Não pode repetir. |
| `name` / `subtitle` | Nome do expositor e descrição curta. |
| `category` | `carnes`, `lanches`, `tipica`, `bebidas`, `doces` ou `lazer` (definidas em `data/categorias.json`). |
| `zone` | `Faixa Oeste (Orla)`, `Alameda Igrejinha` ou `Alameda Central`. |
| `x`, `y` | Centro da barraca no mapa (viewBox 1200 × 780). |
| `w`, `h`, `angle` | Largura, altura (padrão 26) e rotação em graus. |
| `note` | Observação opcional mostrada na gaveta. |
| `items` | Cardápio: lista de `{ "cat": subcategoria, "name": item, "price": preço }`. |

---

## Outros dados do evento

- **Horários, atrações, endereço, pagamento, Instagram e créditos do rodapé:** `data/evento.json`.
- Para deixar o botão **Editar Mapa** visível **só** com `?editor=1`, mude `"somenteComQueryString"` para `true` em `data/evento.json`.
- **Cores e ícones das categorias:** `data/categorias.json` (ícones em `assets/icons/`).

---

## 🛠️ Tela de Suporte ao Expositor

Página só para os expositores, fora da navegação dos visitantes (há apenas um link discreto no rodapé):

```
https://coletivo-inspira.github.io/annaka/suporte
```

A tela é um passo a passo com **Voltar** e **Avançar**:

1. **Sua barraca** (já vem marcada se o expositor usou a tela antes ou abriu pelo QR da barraca).
2. **Do que você precisa?** Pode marcar mais de uma opção; Máquina e Equipamento abrem as sub-opções.
3. **Algumas perguntas** de triagem, só dos itens marcados, com dicas antes de chamar (ex.: pedir bobina emprestada ao vizinho, reiniciar a máquina).
4. **Revisar e enviar:** recado opcional, resumo e o botão **Enviar pelo WhatsApp**. O WhatsApp abre com a mensagem pronta para o número do suporte.

### Prioridades (P1 = mais urgente)

A prioridade é calculada pelas respostas e vai **só na mensagem** (`🔴 *[P1] SUPORTE — ...*` e a linha `*Prioridade:*`), para você ver na notificação o que atender primeiro. A tela não mostra P1 a P5, para o expositor não exagerar nas respostas. Com vários itens, o chamado fica com a prioridade do mais urgente, e cada item aparece na mensagem com a sua prioridade e as respostas da triagem. O link usa `api.whatsapp.com/send`, porque o `wa.me` troca os emojis por "�".

**Incidentes** usam a matriz impacto x urgência. A urgência é o movimento da barraca ("Como está o movimento agora?"); o impacto vem das respostas do item:

| Impacto \ Movimento | Alto (fila) | Médio | Baixo |
| --- | --- | --- | --- |
| **Alto** (não consegue vender) | 🔴 P1 | 🔴 P2 | 🟠 P3 |
| **Médio** (vende com dificuldade) | 🔴 P2 | 🟠 P3 | 🟡 P4 |
| **Baixo** (não afeta as vendas agora) | 🟠 P3 | 🟡 P4 | 🔵 P5 |

| Item | Impacto |
| --- | --- |
| Máquina travou / com erro | Sem outra máquina funcionando: alto. Com outra máquina: médio. |
| Bateria acabando | Com outra máquina com bateria: baixo. Sem: menos de 10% alto, 10% a 20% médio, mais de 20% baixo. |
| Estorno / cancelamento | Cliente esperando no stand: médio. Senão: baixo. |
| Bobina | Ainda tem (acabando): baixo. Acabou e conseguiu emprestada: baixo. Acabou e ainda não pediu ao vizinho: médio. Acabou e ninguém tinha: alto. |
| Outros | "Isso está impedindo de vender?" Sim: alto. Em parte: médio. Não: baixo. |

**Solicitações** têm prioridade fixa: Fechamento de caixa 🟠 P3 se for encerrar em até 30 minutos (🟡 P4 se for mais tarde), Alteração de cardápio 🟡 P4 e Solicitação de equipamento 🔵 P5.

Tudo isso fica em `CATALOGO`, em `js/suporte-triagem.js`: as perguntas de cada item (`perguntas`), as dicas (`orientacoes`), a regra de impacto (`impacto`) ou a prioridade fixa (`prioridade`). A matriz está em `MATRIZ` e os rótulos dos níveis em `PRIORIDADES`, no mesmo arquivo.

- **Trocar o número do suporte:** em `data/evento.json`, bloco `"suporte"`, campo `"whatsapp"` (só dígitos, com DDI e DDD, ex.: `5531973603477`) e `"whatsappRotulo"` (como o número aparece na tela).
- **Solicitação de equipamento:** o expositor escolhe **Totem**, **Máquina** ou **Pirulito de caixa**. Totem e Máquina mostram o aviso *"Sujeito a autorização prévia da produção do evento"*, que também vai na mensagem. A lista fica na categoria `equipamento` de `CATALOGO`, em `js/suporte-triagem.js` (`autorizacao: true` liga o aviso). As miniaturas são fotos reais em `assets/img/produtos/` (WebP quadrado de 160 px, ~4 KB); para trocar, substitua o arquivo com o mesmo nome.
- **Fechamento de caixa:** para quando o expositor vai encerrar (ex.: sair mais cedo) e precisa que o suporte vá fechar o caixa.
- **Expositor fora da lista:** no fim da lista de barracas há a opção **Não estou na lista**. O expositor escreve o nome (e o número do stand, se souber) e a mensagem chega marcada como *NÃO ESTÁ NA LISTA*, com o aviso "Favor cadastrar". Para cadastrar, adicione a barraca em `data/expositores.json` (Modo Editor ou edição direta).
- **QR Code da tela:** no fim da página há o botão **QR Code e link do suporte** (recolhido por padrão). Ao tocar, aparece o QR Code de `https://annaka.inspira.dev.br/suporte.html`, o link e os botões **Copiar link** e **Compartilhar** (compartilhamento do celular ou WhatsApp). O QR fica em `assets/img/qrcode-suporte.svg`; se o endereço mudar, gere um novo QR com o mesmo nome e atualize o link em `suporte.html`.
- **QR Code por barraca:** acrescente `?barraca=07` ao endereço (`.../suporte?barraca=07`) para a barraca já vir selecionada. A última barraca escolhida também fica salva no celular do expositor.
- **Alteração de cardápio:** o expositor monta a lista de produtos: o que fazer (adicionar, remover ou alterar preço), o nome e o valor. Cada produto sai numa linha da mensagem (ex.: `➕ Adicionar: Pastel de queijo — R$ 12,00 📷`). O WhatsApp não anexa arquivos pelo link, então quem marca **Vou mandar foto** recebe, depois do envio, o lembrete de mandar as fotos daqueles produtos na mesma conversa. Quando terminar de atualizar, avise para ele tocar em **Atualizar cardápio** na máquina (menu lateral → fim da lista; leva cerca de 1 minuto).

### Aba Informativos

A tela de suporte tem duas abas: **Chamar suporte** (o formulário) e **Informativos**. Para abrir direto nos informativos, use `https://annaka.inspira.dev.br/suporte.html#informativos`. Para abrir já num assunto, use `#info-` seguido do `id` dele (ex.: `suporte.html#info-bobina`, `suporte.html#info-fechamento`).

Todo o conteúdo fica em `data/informativos.json`, dividido em `secoes` (Avisos do evento, Maquininha, Vigilância Sanitária). Cada item de `itens` aceita:

| Campo | Para quê |
| --- | --- |
| `id` | Identificador único, minúsculo e sem acento (ex.: `troca-de-bobina`). Também é o link `#info-<id>`. |
| `titulo`, `icone` | Título e emoji do item. |
| `texto` | Parágrafo de abertura. `**assim**` vira negrito. |
| `topicos` / `passos` | Lista com marcadores / lista numerada (passo a passo). |
| `atencao` | Caixa amarela de aviso. |
| `aberto: true` | O item já aparece aberto. |
| `horariosDoEvento: true` | Mostra os horários de `data/evento.json`. |
| `imagem` | `{ "src": "./assets/img/informativos/arquivo.webp", "alt": "descrição" }`. Toque na imagem abre em tamanho grande. |
| `pdf` | `{ "href": "./assets/docs/arquivo.pdf", "rotulo": "Texto do botão" }`. |
| `chamarSuporte` | Botão que volta ao passo a passo com a solicitação marcada (no passo 2, ou no 1 se a barraca ainda não foi escolhida): `{ "tipo": "maquina", "opcao": "falha", "rotulo": "Não resolveu? Chamar suporte" }`. Tipos: `maquina` (opções `estorno`, `falha`, `bateria`), `fechamento`, `bobina`, `cardapio`, `outros`, `equipamento`. |

- **Horário do fechamento de caixa:** item `fechamento`, na seção `evento`.
- **Infográficos novos:** salve como WebP com até 1000 px de largura (cerca de 150 KB) em `assets/img/informativos/`. Evite subir PDFs de imagem de vários MB: converta para WebP.
- O deploy confere se todo arquivo citado em `imagem` e `pdf` existe e se os `id` são únicos. Se algo estiver errado, o site antigo continua no ar.
