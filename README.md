# 🎄 Espaço ANNAKÁ — Gastronomia no Natal | Circuito Pampulha

Plataforma web interativa do evento na **Praça São Francisco de Assis, em frente à Igrejinha da Pampulha** (Belo Horizonte – MG), de **30/11/2026 a 06/01/2027**, com entrada gratuita.

**Produção:** https://coletivo-inspira.github.io/annaka/

Feita com **HTML5, CSS3 e JavaScript puro (ES Modules)**: sem frameworks e sem etapa de build. Os dados ficam em arquivos JSON que a produção atualiza direto pelo GitHub.

---

## ✨ Funcionalidades

| Área | O que faz |
| --- | --- |
| **Mapa interativo (SVG)** | Cartografia da península da Igrejinha (Lagoa, Rotatória Cremona, Orla, Av. Otacílio Negrão de Lima, The Pamp's, Casa Lagoa, Parque Guanabara) com a Praça, Árvore de Natal (16m), Casa do Papai Noel, banheiros, Entrada Principal e Caixas/Totens. As 28 barracas ficam em faixa única (Faixa Oeste 01–10, Alameda Igrejinha 11–21, Alameda Central 22–28), sem sobreposição. |
| **Câmera do mapa** | Arrastar para mover; zoom com +/−, roda do mouse, pinça no celular e teclado (setas, `+`, `−`, `0`); botão ⌖ para recentralizar. |
| **Barracas** | Marcadores arredondados na cor da categoria, número 01–28 e ícone vetorial sempre reto. O tooltip mostra "Barraca XX • Expositor" e o clique abre a gaveta com o cardápio. |
| **Busca global** | Por prato, bebida, categoria, expositor ou nº da barraca (`7`, `b07`, `barraca 7`), sem diferenciar acentos. Fica sincronizada entre Mapa, Cardápio e Expositores. No mapa, as barracas encontradas ganham pulso dourado e um selo com a quantidade de itens, e as demais ficam atenuadas; a câmera enquadra o resultado. |
| **Filtros** | Chips por categoria: Carnes & Brasa, Lanches & Pastéis, Comida Típica & Peixes, Bebidas & Drinks, Doces & Açaí, Kids & Lazer. |
| **Cardápio Geral** | Todos os itens com ordenação (Menor/Maior Preço, Nome A–Z, Expositor A–Z) e botão **Ver no Mapa**, que abre a aba Mapa já com zoom na barraca. |
| **Expositores** | Diretório dos 28 expositores com preço "a partir de", **Ver no Mapa** e **Cardápio**. |
| **Evento & Horários** | Datas, horários, atrações, endereço, pagamento SpotPass, rota no Google Maps e Instagram (@espacoannaka). |
| **Meu Roteiro ❤️** | O visitante favorita pratos e bebidas. A lista fica salva no navegador (localStorage), com total estimado, atalho para o mapa e **Copiar Roteiro (WhatsApp)**. |
| **Suporte ao Expositor** (`suporte.html`) | Página separada, só para expositores (link discreto no rodapé, `noindex`). Passo a passo em 4 etapas: o expositor escolhe a barraca, marca uma ou mais solicitações (Máquina e pagamentos — máquina com erro, bateria ou estorno/cancelamento —, Bobina, Fechamento de caixa, Alteração de cardápio com a lista de produtos a adicionar, remover ou mudar o preço, Solicitação de equipamento — Totem, Máquina ou Pirulito de caixa, com aviso de autorização prévia para Totem e Máquina — ou Outros), responde perguntas rápidas de triagem e revisa; o botão final abre o WhatsApp do suporte (`api.whatsapp.com/send`, que preserva os emojis; o `wa.me` os troca por "�") com a mensagem pronta, em tópicos com ícones. A **prioridade (P1 crítica a P5 programada)** é calculada pelas respostas, numa matriz impacto x urgência, e vai só na mensagem (a tela não mostra); as regras estão em `docs/COMO_ATUALIZAR_MAPA.md`. Número em `data/evento.json` → `suporte.whatsapp`; `?barraca=07` pré-seleciona a barraca. A opção **Não estou na lista** permite escrever o nome da barraca, e a mensagem chega marcada para cadastro. A aba **Informativos** (`suporte.html#informativos`) traz os avisos do evento (horários e fechamento de caixa por volta das 21h30), guias "resolva sozinho" da maquininha com botão que já marca a solicitação no formulário, e as orientações da Vigilância Sanitária (ofício PBH 500/2026, cartilha e infográficos), tudo em `data/informativos.json`. |
| **Modo Editor** | Arrastar barracas; editar nome, subtítulo, categoria, zona, X/Y, largura, altura e rotação; **trocar de lugar** com outra barraca; adicionar, editar e remover itens; **Baixar `expositores.json`**, Copiar/Importar JSON e Restaurar Padrão. |

Acessibilidade: HTML semântico, rótulos ARIA, navegação por teclado (inclusive nas barracas do mapa), foco preso em gaveta e modais (`Esc` fecha), `prefers-reduced-motion` e layout mobile-first (pensado para quem chega pelo QR Code). Não há `alert()`/`confirm()` nativos: o site usa modais próprios e toasts.

---

## 🗂️ Estrutura

```
.
├── .github/workflows/deploy.yml   # CI/CD: valida dados e publica no GitHub Pages
├── assets/
│   ├── icons/                     # favicon + ícones SVG das 6 categorias
│   ├── img/                       # imagem de compartilhamento (Open Graph), logos e infográficos (img/informativos/)
│   └── docs/                      # PDFs dos informativos (ofício e cartilha da Vigilância Sanitária)
├── css/
│   ├── tokens.css                 # Variáveis (:root): cores, fontes, sombras, espaçamentos
│   ├── base.css                   # Reset, tipografia, utilitários, botões e formulários
│   ├── layout.css                 # Header, Hero, navegação, cartões, rodapé, gaveta, modais, toast
│   ├── map.css                    # Mapa SVG, barracas, tooltip, controles e animações
│   └── suporte.css                # Tela de Suporte ao Expositor
├── data/
│   ├── evento.json                # Metadados, horários, atrações, pagamento e créditos do rodapé
│   ├── categorias.json            # 6 categorias: cores, ícone (arquivo) e glyph vetorial do mapa
│   ├── expositores.json           # 28 barracas: posição, zona, categoria e cardápio
│   └── informativos.json          # Aba Informativos do suporte: avisos, maquininha e Vigilância Sanitária
├── js/
│   ├── main.js                    # Entrada: carrega os JSONs e conecta tudo
│   ├── suporte.js                 # Entrada da Tela de Suporte: passo a passo + envio pelo WhatsApp
│   ├── suporte-triagem.js         # Catálogo, perguntas, matriz de prioridade e texto da mensagem
│   ├── informativos.js            # Aba Informativos da Tela de Suporte (abas, guias e infográficos)
│   ├── theme.js                   # Tema claro/escuro (compartilhado pelas duas páginas)
│   ├── state.js                   # Estado global + localStorage (roteiro, rascunho do editor, hero)
│   ├── utils.js                   # BRL, escape XSS, busca sem acentos, toast, diálogos, download
│   ├── map/
│   │   ├── mapEngine.js           # Câmera: pan, zoom (scroll/botões/pinça/teclado), centralização
│   │   ├── mapRenderer.js         # Desenho das barracas, legendas e tooltip
│   │   └── mapEditor.js           # Modo Editor: arrastar, editar, swap, cardápio, exportar/importar
│   └── views/
│       ├── drawerView.js          # Gaveta da barraca (cardápio por subcategoria)
│       ├── menuView.js            # Cardápio Geral
│       ├── exhibitorsView.js      # Diretório de expositores
│       ├── infoView.js            # Evento & Horários + rodapé de créditos
│       └── roteiroView.js         # Meu Roteiro (❤️) + cópia para WhatsApp
├── docs/COMO_ATUALIZAR_MAPA.md    # Guia rápido para a produção
├── index.html
├── suporte.html                   # Tela de Suporte ao Expositor (WhatsApp)
├── .nojekyll
└── .gitignore
```

Todos os caminhos são relativos (`./css/...`, `./js/...`, `./data/...`), então o site funciona tanto na raiz de um domínio quanto em subdiretório (`https://usuario.github.io/annaka/`).

---

## 💻 Rodar localmente

O site usa `fetch()` para ler os JSONs e ES Modules, então **precisa de um servidor HTTP**. Abrir o `index.html` direto (`file://`) não funciona.

```bash
python3 -m http.server 8080
# ou
npx serve .
```

Depois acesse http://localhost:8080 (ou http://localhost:8080/?editor=1 para já abrir no Modo Editor).

---

## 🚀 Publicação (GitHub Pages)

O workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) roda:

- em **todo push/merge na `main`**: job `validate` (valida, monta e envia o pacote) e depois job `deploy`, que publica no Pages;
- em **Pull Requests para a `main`**: só o `validate`, para pegar erros antes do merge;
- **manualmente** pela aba *Actions* (`workflow_dispatch`).

Ao montar o pacote, o workflow acrescenta `?v=<commit>` em cada CSS/JS das páginas e em cada `import` entre módulos, para o navegador nunca misturar arquivos de publicações diferentes (o Pages guarda cache por ~10 min). Se mesmo assim a tela de suporte vier com página e script desencontrados, ela se recarrega sozinha uma vez; se não resolver, mostra um link "Toque aqui para recarregar".

O `validate` confere a sintaxe de todos os `data/*.json`, ids e números de barraca únicos, categorias válidas, preços numéricos, a existência dos arquivos obrigatórios e dos caminhos referenciados no `index.html`, e a sintaxe dos módulos JS. Também avisa (sem bloquear) se duas barracas se sobrepõem no mapa. Um erro de vírgula no cardápio, portanto, **nunca derruba o site em produção**: o deploy simplesmente não acontece e o site anterior continua no ar.

### Ativar o Pages (uma vez só)

1. No GitHub, abra **Settings → Pages**.
2. Em **Build and deployment → Source**, selecione **GitHub Actions** (não use *Deploy from a branch*).
3. Pronto: cada merge na `main` publica o site em cerca de 30 segundos.

> Neste repositório o Pages já está configurado com *Source: GitHub Actions*.

---

## 🔄 Atualizar barracas e cardápios durante o evento

Resumo (o passo a passo completo está em [docs/COMO_ATUALIZAR_MAPA.md](docs/COMO_ATUALIZAR_MAPA.md)):

1. Abra o site com `?editor=1` ou clique em **✏️ Editar Mapa**.
2. Arraste as barracas, use **🔁 Trocar de lugar**, edite nomes, categorias e itens/preços.
3. Clique em **⬇️ Baixar expositores.json**.
4. No GitHub, substitua `data/expositores.json` (*Add file → Upload files* ou o lápis de edição) e faça **Commit** na `main`, ou abra um Pull Request e faça o **Merge**.
5. O GitHub Actions valida e publica sozinho, e os visitantes veem a versão nova ao recarregar.

As edições feitas no Modo Editor ficam como **rascunho só no seu navegador** até você publicar o JSON. Visitantes sempre veem o `data/expositores.json` publicado.

### Fluxo Git recomendado

```bash
git checkout -b feat/atualiza-cardapio
# substitua data/expositores.json pelo arquivo baixado
git add data/expositores.json
git commit -m "Atualiza cardápio da Barraca 07"
git push -u origin feat/atualiza-cardapio
# abra o PR → o validate roda → Merge na main → deploy automático
```

---

## 🎨 Identidade visual

- **Cores:** vinho `#2D0205` `#4E060B` `#740B11` `#991B1B`, dourado `#F4C453` `#FDE68A` `#B88116`, marfim `#FDF8F0` `#FAF1E2`.
- **Fontes (Google Fonts):** Playfair Display (títulos), Great Vibes ("no Natal"), Inter (interface).
- Selo inclinado **ESPAÇO ANNAKÁ**, Hero recolhível e rodapé com moldura dourada e estrela central (Realização, Apoio Cultural e Parceiros, editáveis em `data/evento.json`).

### Liquid Glass (interface)

A interface usa o estilo **Liquid Glass**: superfícies translúcidas com `backdrop-filter` (desfoque e saturação), reflexo especular no topo, bordas de luz internas e sombras em camadas sobre um fundo vinho aveludado com brilhos dourados. Os tokens ficam em `css/tokens.css` (`--glass-*`, `--sheen`, `--edge-*`) e as classes base `.glass`, `.glass-dark` e `.glass-gold` em `css/base.css`.

- **Celular primeiro:** texto base de 16px, alvos de toque de no mínimo 44px, barra de abas inferior flutuante (Mapa, Cardápio, Barracas, Evento, Roteiro), cardápio da barraca em *bottom sheet* de altura total (arraste para baixo para fechar) e mapa dimensionado para caber entre os filtros e a barra de abas. O toque até 24px de uma barraca também a abre.
- **Fallbacks:** sem suporte a `backdrop-filter`, as superfícies ficam sólidas. `prefers-reduced-transparency` remove a transparência, `prefers-contrast: more` usa fundos opacos e `prefers-reduced-motion` desliga as animações.

- **Tema claro/escuro:** o botão ☀️/🌙 do header alterna o tema e salva a escolha no navegador (`localStorage`). Sem escolha salva, o site segue o `prefers-color-scheme` do aparelho. O tema é aplicado no `<head>` antes da pintura, então não pisca.

### Logos do rodapé

As logos ficam em `assets/img/parceiros/` e são configuradas em `data/evento.json` (`creditos`: `logo`, `legenda` e `provisorio`).

| Parceiro | Arquivo | Situação |
| --- | --- | --- |
| Prefeitura de Belo Horizonte | `pbh-brasao.svg` | **Oficial:** brasão publicado pela PBH, via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bras%C3%A3o-Belo-Horizonte.svg) (CC0) |
| ANNAKÁ Eventos, Belotur, Leonart Eventos, M Produções, Krug Bier, SpotPass e Ampla Digital | `*.svg` | **Provisório:** arte tipográfica na paleta do evento |

Para trocar uma arte provisória pela oficial, substitua o arquivo SVG/PNG com o mesmo nome (ou ajuste o `logo` no JSON) e remova `"provisorio": true`.

---

## 📄 Créditos

Realização **ANNAKÁ Eventos** • Apoio Cultural **Belotur | Prefeitura de Belo Horizonte** • Parceiros **Leonart Eventos, M Produções, Krug Bier, SpotPass e Ampla Digital** • Instagram oficial: [@espacoannaka](https://www.instagram.com/espacoannaka/)
