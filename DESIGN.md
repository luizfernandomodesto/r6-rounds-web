# Desenho do site

O visual é o "mix" aprovado: painel claro e calmo, **um bloco índigo por tela com a resposta principal**, ataque em
laranja cheio e defesa em azul cheio. O claro é o padrão; o escuro é o mesmo desenho com outras cores ("Claro e escuro", mais abaixo). Quem abre a tela é jogador no celular: tem que entender sem ler
instrução.

## Três regras

1. **Uma tela, uma pergunta.** A Home responde "como o time está". A resposta fica no bloco índigo; o resto é apoio, em
   cartões. No celular, a primeira tela mostra poucos números e os cartões secundários começam fechados, com uma
   linha que já diz o resultado.
2. **Texto seco.** Só rótulo que diz o que é o número ("Winrate", "VODs", "Maps By Winrate"). Título,
   coluna, aba, rótulo e botão têm maiúscula em **cada palavra**, nas duas línguas; contagem ("81 scrims"), nota explicativa e
   frase com ponto ficam como frase. Sem frase de efeito, sem conversa, sem exclamação ou pergunta, sem dica fofa, sem travessão. Nada de "we / our / you / your" nem
   "nós / nosso / você / seu". Vale também para erro, aviso e estado vazio. `testes/textos.test.ts` reprova o texto que
   quebrar a regra, inclusive os avisos do motor e as mensagens do servidor; exceção só entra na lista `EXCECOES` dele,
   com o motivo.
3. **Nada de fachada.** Botão, filtro ou link que aparece funciona. O que os dados não têm vira uma frase curta no lugar
   do gráfico, nunca um número inventado.

**Alinhamento.** Número, porcentagem, placar e marca curta ficam no meio da coluna, bem embaixo do título (a seta de ordenar não
entra na conta); nome, data e texto, à esquerda. Na tabela completa, tudo no meio. O percurso do navegador mede isso.

Inglês é a primeira língua (o padrão de todo mundo, nunca pelo idioma do navegador); português pelo botão EN | BR (com as bandeiras; no topo, em telas de menos de 360 px, só as letras), à
vista em todas as telas, com o botão claro / escuro ao lado. Datas em mm/dd/yy nas duas, como na planilha; só o alto das telas (período, "Atualizado" e o aviso de planilha sem envio) muda para dd/mm/aa em português. A hora
do "Atualizado" é a do relógio do aparelho de quem olha. Os textos ficam em `telas/src/textos/`, um arquivo por área.

## Medidas (`telas/src/estilo/tokens.css`)

| O quê (tokens) | Claro | Escuro |
| --- | --- | --- |
| Fundo, cartão, por cima (`--fundo --card --por-cima`) | `#F4F6FB`, `#FFFFFF`, `#FFFFFF` | `#0E1220`, `#171C2D`, `#222942` |
| Suave: miolo de cartão, trilho de escolha (`--suave`) | `#F5F7FB` | `#1F2539` |
| Linhas (`--linha --linha-2`) | `#E5E9F2`, `#EEF1F7` | `#2B3249`, `#242B3F` |
| Texto forte, médio, fraco (`--tinta --tinta-2 --tinta-3`) | `#101729`, `#414C66`, `#5C6780` | `#E9ECF5`, `#B9C0D4`, `#A3ABC2` |
| Ação como fundo: menu ativo, botão (`--acao`) | `#4527DA` | `#5038DE` |
| Ação como texto, linha e contorno (`--acao-t`) | `#4527DA` | `#A79BFF` |
| Barra na cor da ação (`--barra-t`) | `#4527DA` | `#8F80F7` |
| Ataque / texto / fundo suave (`--atk --atk-t --atk-s`) | `#E8590C` / `#A84300` / `#FFF0E4` | `#F47A36` / `#FFA26E` / `#3A2519` |
| Defesa / texto / fundo suave (`--def --def-t --def-s`) | `#1F62E8` / `#1649B8` / `#E8EFFF` | `#5A8DFF` / `#8DB3FF` / `#1B2B50` |
| Bom / texto / fundo suave (`--bom --bom-t --bom-s`) | `#0F9B6C` / `#07704C` / `#E3F6EE` | `#2FB98A` / `#55D6A5` / `#15332C` |
| Ruim / texto / fundo suave (`--ruim --ruim-t --ruim-s`) | `#E0444E` / `#B82734` / `#FDEBED` | `#F0616B` / `#FF919A` / `#3B2029` |
| Empate (`--empate`) | `#99A2B7` | `#7D88A6` |
| Empate no bloco índigo: anel, legenda e o "D" dos últimos 5, cinza cheio (pedido do analista) (`--p-empate`) | `#C6C8CC` | `#C6C8CC` |

| O quê | Valor |
| --- | --- |
| Ganhos / perdidos ("142 / 134", "7–5") | sempre verde e vermelho (Bom e Ruim), até numa coluna de ataque ou de defesa: `Par` |
| Placares da busca de VODs | uma cor só (pedido do analista): verde ganho, vermelho perdido, cinza empate, também em cada metade: `Placar` |
| Cantos | cartão 20 px, miolo 14 px, botão 12 px |
| Corpo | 13, 14,5 e 17 px; nada menor que 13 px |

Letras: **Figtree** no texto e **Bricolage Grotesque** nos títulos e números, servidas pelo próprio site
(`telas/src/estilo/fontes/`, com as licenças). O site não pede nada a outro endereço (a política de segurança bloqueia), menos as logos dos times e as fotos dos
jogadores da tela Stats, que são do servidor da Ubisoft (`LogoDaFonte`, `FotoDaFonte`, liberado em `telas/public/_headers`); se uma falhar, ficam as iniciais.
As fotos dos mapas são as do jogo (Ubisoft), servidas pelo próprio site em dois tamanhos (`telas/public/mapas/`). `mix.css` é o desenho; `ajustes.css` é o que o site precisou
além dele; `escuro.css` é o pouco que o escuro precisa além de trocar os tokens.

## Claro e escuro

**Ver como (só administrador).** O olho ao lado da lua (`VerComo`) abre Administrator, Staff e Player, e o site passa a aparecer como
aquela conta o vê: o servidor manda os dados dela, sem o que está escondido em Visibility. Durante a visita o botão fica na cor da ação
(com o nome, de 1500 px para cima), nada é gravado, e a tela que aquela conta não abre vai para a primeira que ela vê. Fica só na aba do
navegador, até ela fechar. Conta Staff ou Player nunca vê o botão (pedido do analista). Onde o topo é justo, só o do administrador
aperta: saem as bandeiras e, abaixo de 350 px, o nome do site.

O claro é o padrão de todo mundo; o tema do aparelho não conta. O botão da lua e do sol fica ao lado do EN | BR em todo lugar em
que ele aparece (topo, entrada, espera, Account Settings) e troca com um toque. A escolha fica no aparelho e vale na hora nas outras
abas abertas.

- **Sem clarão.** `telas/public/tema.js` marca `<html data-tema="escuro">` antes da primeira pintura (script dentro do HTML é
  proibido pelas regras de segurança). Depois, quem troca é `nucleo/tema.ts`, que também muda `color-scheme` e a cor da barra do
  navegador. Um teste confere que os dois deixam a página igual.
- **Camadas.** No escuro quase não há sombra: o que está por cima é mais claro (fundo, cartão, menu e janela). Dentro do menu, da
  folha e da janela as peças sobem junto (o segundo bloco do escuro em `tokens.css`).
- **Índigo.** Como fundo (`--acao`) recebe texto branco; como texto, linha e contorno é outro token (`--acao-t`), bem mais claro
  no escuro. Nunca use um no lugar do outro. O bloco da resposta é o índigo mais forte da tela: os botões e o menu ativo ficam um
  pouco abaixo dele, e o laranja do ataque é mais fundo que no claro para não chamar antes.
- **Papel.** Imprimir sai sempre no claro: os tokens do escuro ficam dentro de `@media screen`, e `nucleo/tema.ts` põe o claro
  (as logos e os ícones) enquanto o navegador monta as folhas.
- **Logos.** A de tinta escura tem a versão `-escuro` (a mesma logo com a tinta clara), em `COM_VERSAO_ESCURA` (`times.ts`); a do
  time também. Foto de pessoa e de mapa não muda. A enviada em People ganha da que vem com o
  site, no modo dela; num time sem logo do site, uma só vale nos dois modos.

**Cor nova** é sempre token em `tokens.css`, com o valor dos dois temas: fundo, texto e desenho são tokens separados quando a mesma
cor não serve para os três. `telas/src/estilo/cores.test.ts` reprova: cor solta fora de `tokens.css` (as exceções, quase todas em
cima do bloco índigo, estão lá com o motivo), token que só existe num tema, texto com contraste abaixo de 4,5 e ponto, linha,
contorno de campo ou foco abaixo de 3; e token no lugar errado (cor cheia em letra ou contorno, cor de letra em fundo: no claro muitas
são a mesma cor, e o erro só aparece no escuro). Cor solta é código, função (`rgb`, `oklch`, `color-mix`...) ou nome (`white`), no CSS e nas
telas; a lista de exceções diz também quais cores cada seletor pode ter.

Larguras: até 899 px é celular (uma coluna, menu embaixo, filtros numa folha que sobe, cartões que abrem); de 900 px em
diante é computador (menu no topo, grade, tudo aberto).

## Componentes (`telas/src/componentes/`)

| Componente | Para que |
| --- | --- |
| `Moldura`, `Idioma`, `Tema`, `VerComo`, `Cabeca` | Topo com a logo da 100 Thieves e o nome do site (`Marca`; só do lado de dentro: entrada, cadastro, espera, título e ícone da aba não mostram de que time é), menu (Home, Maps, Strats, Players, VODs, Rounds, Goals, Stats: uma palavra cada, os números antes das listas depois o que se escreve no site e, no fim, o cenário; pedido do analista. São oito, menos as telas escondidas da conta: em cada largura de 900 a 1420 px o menu aperta o que falta, no fim de `ajustes.css`; com os oito, os ícones saem até 1600 px, e na barra do celular cada item é tão largo quanto o nome), EN &#124; BR, claro / escuro, ver como (só administrador) e conta; barra de baixo no celular; título da tela |
| `Topo` | O alto de toda tela com filtros: é ele que diz onde eles ficam, e nenhuma página os põe em outro lugar (ver "O lugar dos filtros") |
| `Filtros`, `EscolhaDeMapas`, `EscolhaDeTier`, `EscolhaDeVarios`, `Adversarios`, `Datas`, `Campo` | Um botão "Filters" no celular (folha) e quatro seletores no computador; mapas e tiers com caixinhas (`EscolhaDeTier`: nenhuma ou as três marcadas = "All Tiers"; `tiers=12` no endereço); adversários com busca, "Recent", A a Z e caixinhas (vários ao mesmo tempo); os bombs com caixinhas também (`EscolhaDeVarios`, pedido do analista): com um mapa, os dele; com vários, debaixo do nome e da foto de cada mapa (`bomb=(Bank) CEO,(Bank) Tellers` no endereço). Marcar um bomb não mexe nos mapas escolhidos, e a lista aberta não sai do lugar enquanto se marca |
| `LogoDoOperador`, `Operador` | A logo do operador, com a sigla ao lado ou no mouse em cima; **todo operador citado leva a imagem dele, no site inteiro** (pedido do analista): nos bans, nas tabelas, no que está ligado nos filtros e nos resumos (`Ditos`); sigla sem logo fica com as letras; no lugar de um ban, "-" vira o símbolo de proibido (No ban) e "?" a interrogação (Unknown ban), em vermelho |
| `Grade` | Os quadrados de uma tela, cada um com uma letra no molde do computador e no da tela média; tira os que a conta não vê e estica os vizinhos no lugar deles (`nucleo/grade.ts`) |
| `TimesDaLiga` | As logos dos outros 9 times da NAL no alto da busca de VODs; tocar numa é marcar a caixinha do time na coluna Opponent (várias ao mesmo tempo; apagada = nenhum scrim com os filtros ligados). As logos ficam em `telas/public/times`, com a versão `-escuro` para fundo escuro quando a do fundo claro não serve |
| `LogoDoTime` | A logo do adversário, sempre ao lado do nome. Ela, `TimesDaLiga` e a prévia de People escolhem a imagem por `logoCompleta` (`times.ts`), a única regra do site: a enviada, a que vem com o site, o escudo do jogo. Lugar novo com logo de time usa isto, nunca o caminho do arquivo. O nome ao lado é sempre o de `useTeamDisplayName`, nunca o da planilha direto. A tela Stats é a exceção: lá os times e as logos são os da fonte (`LogoDaFonte`, sempre num quadrinho branco, porque quase todas têm tinta preta) |
| `Par`, `Placar` | Ganhos e perdidos lado a lado, verde e vermelho; na busca de VODs, o placar de uma cor só |
| `Anel`, `Tira` | A resposta principal: anel de vitórias, empates e derrotas e os últimos 5, com letra além da cor |
| `CartaoNumero`, `Faisca` | Número grande com "x de y" e linha de tendência no tempo |
| `Grafico`, `Dica` | Linhas no tempo em SVG próprio; o balão abre com mouse, teclado ou toque |
| `TituloExplicado` | O nome de uma das contas explicadas (as duas do OPK, KOST e Trade D%; o Rating não tem explicação, a pedido do analista) com o "i" ao lado e o balão que explica (o que a conta é, numa frase, sem exemplo). Abre ao passar o mouse, ao chegar pelo teclado ou ao tocar; Esc, tocar fora ou rolar fecha. Aberto pelo mouse ou pelo teclado, ele não recebe o clique: o botão que ficar embaixo dele continua funcionando. No título que ordena uma tabela, tocar no nome ordena e tocar no "i" explica. O lugar do balão (dele e do dos gráficos) sai de `lugarDaDica.ts`: nunca passa da tela |
| `Dobra` | Cartão que no celular abre com um toque |
| `TitulosComSeta` | Os títulos das colunas de uma lista, cada um com a seta que ordena por ele (os mapas e os bombs, em Maps) |
| `Seg`, `Barras`, `Miniatura` | Geral / Ataque / Defesa, barras finas, foto do mapa |
| `BarraDividida`, `BarraWDL` | Barra de várias cores: o mouse (ou o dedo) numa cor mostra o nome e a % dela, com as casas do número ao lado, e as outras clareiam (dentro de um link, o toque abre o link). O `Anel` faz igual. Barra nova de mais de uma cor usa a `BarraDividida` |
| `AvatarDoJogador`, `Retrato`, `Avatar`, `AvatarDaConta` | Foto do jogador (pelo nome na planilha; sem foto, iniciais ou desenho). A conta de usuário mostra a foto do jogador ligado a ela; sem jogador, as iniciais. **Tudo o que é de um jogador leva a foto dele** (pedido do analista, 28/12), também no celular |
| `Kd` | O K/D com as kills e as mortes na mesma coluna, "2.50 (10 / 4)" (pedido do analista, 28/12): kills e mortes nunca têm coluna própria ao lado dele |
| `Tabela` | Primeira coluna fixa, tocar no título ordena |
| `CardDoScrim` (`paginas/vods/`) | O card de um scrim, para copiar como imagem (só administrador). `card.ts` diz de quem é cada número; `desenho.ts` desenha, em `<canvas>`, a mesma imagem que aparece na janela e que se copia: 560 de largura, a 2x, sempre no escuro (`.sempre-escuro`, em `tokens.css`) |
| `Botao`, `Janela` | Botão e janela de confirmação (também mostra, uma vez, o link de senha e a senha da planilha) |
| `Estados` | Carregando, vazio, erro e aviso |

## Telas

- **Entrada** (antes de entrar não há nenhum dado do time): entrar, pedir acesso na mesma tela, esperando aprovação (a
  página percebe sozinha que foi aceita), conta bloqueada, senha nova por link e o primeiro administrador.
- **Home** (desenho do analista, 27/12): sempre os últimos 30 dias e o pool competitivo, sem filtro nenhum; os que estiverem no
  endereço não mudam nada nela e seguem para as outras telas. No alto, os quatro cartões empilhados (winrate, primeiros duelos, ataque,
  defesa) ao lado do gráfico no tempo, da mesma altura. Embaixo, na mesma linha, "Strats To Work On", "Maps To Work On", os goals
  abertos e a agenda. A tabela dos mapas saiu dela: a lista está em Maps. As regras dos dois quadros (`paginas/inicio/aTrabalhar.ts`):
  - **Strats:** as que ficaram abaixo de 50% com 3 rounds ou mais, a mais jogada primeiro e, no empate, a de pior winrate; ataque e
    defesa em listas separadas (até 6 linhas, repartidas entre as duas). A linha abre a strat em Strats.
  - **Maps:** o mapa com um bomb ou um lado abaixo de 50% (também com 3 rounds ou mais), só com o lado do problema e os bombs dele.
    Primeiro o que tem mais bombs assim; no empate, o de pior lado (até 4). A linha abre o mapa em Maps. Contam todos os bombs, também o
    que a conta da planilha perde pelo nome. Quem não vê o "Side Winrate" da Home não vê este quadro.

  A **agenda** é uma coluna estreita e em pé ao lado dos outros
  (pedido do analista: o que o time escreve lá é curto, como "DZ 5 maps"): só o dia escolhido, com o nome em cima e a hora
  embaixo, em blocos que enchem a altura (mostrar também os próximos dias foi tentado, e ele mandou tirar). A lista de um dia
  cheio rola por dentro, sem esticar os vizinhos. De 900 a 1399 px os quatro
  quadros de baixo ficam dois a dois; no celular vêm os cartões, a agenda, os goals, as strats, os mapas e o gráfico.
- **VODs** (`/vods`, pedido do analista: era um quadrado da Home e se chamou VOD Lookup): acha pelo adversário, pelo mapa ou pela data (todas as
  palavras têm que casar) e tem um botão grande que abre o vídeo no começo do mapa (sem fila de botões por mapa: a
  coluna Map já filtra, com vários ao mesmo tempo); no computador a linha mostra tudo e não abre. O nome do adversário
  nunca é cortado (pedido do analista: "DarkZero AC" sem o AC vira outro time). **Cada coluna
  tem o filtro da planilha**: o título abre a ordem (dia crescente e decrescente, A a Z, melhor placar...) e a lista de valores com
  caixinhas e quantos scrims cada um tem (o dia vem por mês, o resultado abre os placares). **A coluna Date tem o período**
  ("All Time", "Last 30 Days", "Last 7 Days" e "Custom Dates", com de e até): ou ele, ou os meses e dias das caixinhas. A tela **não
  tem os quatro filtros de cima** (pedido do analista: repetiam as colunas), e os escolhidos nas outras telas não valem aqui;
  continuam no endereço, intactos para quando a pessoa volta. Com menos de 1280 px, as
  colunas de bans somem da linha e tudo isso fica em "Filter and sort". 30 linhas por vez, e os títulos das colunas ficam
  presos no alto da janela. O texto, a ordem e os filtros ficam no endereço (`q`, `ord`, `vdia`, `vadv`, `vmapa`, `vres`...; o período é `vdia=30d` ou `vdia=2031-01-05..2031-02-01`).
  **O olho ao lado do Watch** (pedido do analista; só o administrador vê, e ele some em View As) abre o card daquele mapa: data por extenso, os
  dois times com o placar e a seta do lado de quem ganhou, o mapa com as parciais, e os bans num quadro à parte. **Attack e Defense no card são
  sempre os do próprio time**: o ataque do adversário é a nossa metade de defesa, nas parciais e nos bans (na tabela, as colunas são as nossas
  metades). **Os bans de cada time ficam numa linha só, na ordem do jogo** (pedido do analista): primeiro os da metade em que ele começou, uma barrinha, e os da
  outra, com o selo "Started ATK" ou "Started DEF" (em inglês nas duas línguas) embaixo do nome do time; nas parciais, o lado em que ele começou vem em cima. O começo sai dos três primeiros rounds do mapa, na aba dos rounds
  (`ladoDoComeco`); sem eles, ou se não concordam, não há selo, e os bans do ataque vêm antes dos da defesa. Vaga sem ban não aparece. O desenho é
  o mesmo em toda tela, também no celular (pedido do analista). Copy Image copia o PNG; se o navegador não deixar, ele é baixado e um aviso diz isso. Os botões ficam fora da imagem. No celular, com o
  olho, o dia desce uma linha.
- **Maps** (`/maps`): o mapa se escolhe só no filtro de mapas, a mesma lista das outras telas (pedido do analista: uma faixa com os mapas em
  fila repetia o filtro, e saiu daqui e de Strats). Nenhum marcado, ou vários, é a tela que junta os mapas (`/maps/all`, abaixo); um marcado é a
  tela dele (`/maps?mapa=`); o endereço que não combina com os mapas dele se corrige sozinho. A lista continua aberta enquanto se
  marca. Com uma das duas telas escondida para o cargo: sem a que junta, a lista mostra um
  mapa por vez; sem a de um mapa, um só marcado também abre na que junta.
  **As duas têm os mesmos quadros, com os mesmos nomes e nos mesmos lugares** (pedido do analista: a que junta é a visão geral das telas de cada
  mapa): a foto, winrate, V, E, D (o mouse numa cor do anel acende o resultado dela ao lado e clareia os outros) e os últimos 5; ataque, defesa e primeiros duelos com tendência; **os mapas por winrate** (abaixo); o melhor e o pior bomb de cada lado
  com um quadradinho por round (o mouse, ou o dedo, num deles diz o resultado e o número do round, o
  adversário, a data e a strat, só para quem vê em outro lugar a de cada round, como o filtro de strat), e a lista dos bombs, cada um com a foto do mapa (tocar no nome mostra os
  jogadores daquele bomb naquele lado). **Ataque à esquerda e defesa à direita, separados** (pedido do analista: "sem que um filtro impacte no outro"; no celular, a defesa embaixo do
  ataque): cada lado tem o seu melhor e pior, a sua lista, as suas setas, o seu bomb aberto e o seu botão de ver todos. As setas são iguais às da VODs, cada uma em cima da coluna que ordena:
  **Map**, **Bombsite** (de A a Z), **Rounds** e **Winrate**, sempre só os daquele lado (o winrate dos dois lados somados ele não quer). A lista começa pelos mais jogados, com a seta de
  Rounds marcada; o segundo toque inverte. Com um mapa só, a seta de mapa sai, porque não teria o que ordenar. No empate, o mais jogado vem antes; bomb sem nenhum round com W ou L naquele lado
  leva um traço e fica no fim nos dois sentidos do winrate. A ordem de cada lado fica no endereço, com os nomes da aba Strats (`ord=winrate.desc&ordd=bomb.asc`); winrate dos rounds no tempo; **bans** (ataque à esquerda e defesa à direita, em cada um os nossos em cima e os do adversário embaixo); **winrate com OPK e com OPD** (quanto o time ganha
  dos rounds em que fez a primeira kill e dos em que sofreu a primeira morte, por lado: duas caixas embaixo dos três números do alto, pedido do analista); últimos rounds perdidos com o link; e os
  operadores. É um código só (`paginas/mapas`): quadro novo entra nas duas. As strats ficam só na aba Strats, e o quadro de jogadores só em Players (ele
  saiu daqui, e os bans ficaram no lugar: pedido do analista).
  **O ranking dos mapas fica ao lado da capa, embaixo dos três números e das duas caixas, e os bombs embaixo dos dois, na largura toda** (pedido do analista: é o que se espera ver ao abrir Maps; as
  medidas estão em `MOLDE`, em `Mapas.tsx`). Com mapas marcados, nenhum sai da lista nem muda de lugar ou de número: os marcados ficam acesos e os outros apagados (40%; embaixo do
  mouse ou com o foco do teclado, voltam). Por isso as telas de Maps recebem também os mapas que não estão marcados (`corteDoEndereco`), e cortam elas mesmas o resto. Tocar num mapa marca só
  ele, sem mexer na rolagem; tocar no único marcado desmarca. Sem nenhum scrim do marcado no filtro, a lista continua embaixo do aviso. Em cada lado e no total, o
  winrate e o **OPK** (a porcentagem é a OPK Conversion, e embaixo vai a quantidade; pedido do analista), cada um com a sua seta (`ordm=`), além de **Map** e **Scrims**; no fim da linha, o **winrate com OPK** e o **com OPD** do mapa, com os rounds ganhos e perdidos embaixo. As colunas ficam perto do nome do mapa, e os três winrates têm barra; a lista começa pelo maior winrate total. Os títulos dizem que
  número é (**Attack Winrate**, **Attack OPK**...). Na lista estreita só cabem três: os botões **Winrate** | **OPK** | **With OPK/OPD** em cima dos números trocam uns pelos outros, e a ordem passa para a coluna do mesmo lado. O OPK é um quadrado à parte na visibilidade
  (`rankingOpk`, dentro do `ranking`), e o winrate com OPK e com OPD é um só (`duelos`), nas caixas de cima e na lista; sem os dois, os botões viram uma palavra só, "Winrate". Com poucos rounds (ou primeiros duelos, no OPK), o mapa vai para o fim com o número apagado; o mapa sem nenhum scrim no filtro
  fica depois deles, com um traço. Em lista estreita, V/E/D vai embaixo do nome. Para o cargo que não vê o ranking, o gráfico no tempo sobe para o lugar dele.
- **Strats** (`/strats`): com todos os mapas, com vários ou com um só no filtro, as melhores strats (acima de 50%) e as piores (abaixo de 50%), cada linha com a foto do mapa e as colunas
  na ordem que o analista desenhou, as mesmas na lista de baixo: **Strat, Played, Wins, Losses, Winrate, OPK / OPD**. Em OPK / OPD, a porcentagem de cada um nos primeiros duelos (as duas somam
  100), e a coluna ordena pela de OPK; o que não tem conta fica no fim nos dois sentidos. As larguras são certas (`table-layout: fixed`): os títulos ficam no mesmo lugar em todos os quadros e não andam ao ordenar.
  O que cabe depende da largura do quadro (`@container strats`); o K/D da lista só entra na tabela onde cabe (`useCabeKd`), porque coluna escondida pelo estilo ainda toma largura das outras quando uma strat abre. No estreito, a barra da winrate vai para baixo do número e, até 629 px, os números ficam embaixo do nome, com a seta da ordem embaixo do título. Sem nenhuma com rounds bastantes (um mapa em 7 dias), uma linha só no lugar dos quadros vazios. **Ataque e defesa nunca se misturam nesta aba**: cada um tem os seus quadros (melhores, piores e a lista), com a cor do lado
  no alto. As melhores ficam ao lado das piores do mesmo lado, o ataque em cima e a defesa embaixo (pedido do analista, 28/12: antes era ataque de um lado e defesa do outro).
  Nas listas, o ataque à esquerda e a defesa à direita; com um lado escolhido, a lista ocupa a largura toda. Cada tabela tem a sua ordem e o seu "Show More". Entram as feitas 10 vezes ou mais; se faltam strats de um lado, 5 ou 3 (o número usado fica escrito, e o filtro de vezes
  manda nele). Embaixo, a lista com busca, que ordena por qualquer coluna; num mapa (`?mapa=Bank`), a dele. Tocar numa
  strat, na lista ou nas melhores e piores, abre ali mesmo (uma por vez) os números de cada jogador nela (**os campos da tabela de "All"** em Players, menos o Trade D%: Rating, K/D, KPR, SRV, KOST, OPK, OPD,
  OPK Conversion, OPK Round Conversion, 1vX e Plants no ataque ou Defuses na defesa; o bomb aberto em Maps usa a mesma tabela, `TabelaDeNumeros`, do maior Rating para o menor; conforme a largura do quadro ela se divide em duas ou três partes, uma embaixo da outra, e nada rola para o lado) e os rounds em que foi feita, com o vídeo. No alto do que abre fica o botão **Rounds With This Strat**, que leva a Rounds já com o mapa, o lado, o bomb e a strat dela. A winrate de uma strat conta só os rounds que
  já têm W ou L na planilha. Filtros próprios: lado, bombs e vezes feita.
- **Vários mapas juntos** (`/maps/all`, "Maps Overview" para o administrador), a primeira tela de Maps. O que muda da tela de um: a capa é um mosaico com a foto
  de cada mapa e o nome do filtro ("Competitive Pool", "Bank, Kafe"); o scrim, o bomb e o round dizem de que mapa são; e a lista de
  bombs de cada lado mostra os 5 mais jogados nele, e os outros num botão. Todo número é a soma das telas de cada mapa (`paginas/mapas/contas.test.ts`), menos o
  scrim ainda sem placar, que só a tela de um mapa conta. O melhor e o pior bomb saem dos que têm 12 rounds ou mais com W ou L naquele lado (faltando dois
  assim, dos com 6 ou mais, o mínimo da tela de um mapa); com a mesma porcentagem, não há "pior".
- **Players** (`/players?jogador=&lado=`): um jogador por vez, com All / Attack / Defense, ou a opção **"All"** (a primeira da
  fila, `jogador=todos`; pedido do analista: antes a tabela ficava no fim da tela de cada jogador), com os cinco lado a lado nas
  colunas da aba Individual Stats, o winrate dos rounds do time, **três pizzas do primeiro duelo** (pedido do analista: OPK contra OPD do
  time, a parte de cada um nos OPKs e a de cada um nos OPDs), quem ficou por último (Last Alive) e o nome abrindo a tela dele. Nas pizzas
  a porcentagem vai dentro da fatia (fora, se ela for fina demais), a legenda diz de quem é e quantos são, e as fatias ficam na ordem dos
  jogadores, não na do tamanho, para as duas se compararem de olho. A cor de cada jogador é a que o analista escolheu: Atom azul, GMZ
  laranja, Hotancold verde, Spiritz rosa, Kason vermelho (`componentes/jogadores.ts`, tokens `--jog-...`); jogador novo fica com a que sobrar. A mesma cor
  aparece no anel da foto na fila de jogadores, no botão de quem está escolhido e no fundo do cartão dele (pedido do analista), em tons fundos
  (tokens `--p-jog-...`) para o branco, o verde de ganho e o rosa de perda continuarem fáceis de ler. O do Kason (e o anel dele) é vinho, e não vermelho vivo, para ninguém
  ler como coisa ruim: ganho e perda continuam só nos números, dentro dos quadros escuros. "All" e a comparação com o time seguem roxos. A tabela de "All"
  termina no **operador mais usado no ataque e na defesa** de cada um (pedido do analista), os mesmos do cartão; com um lado escolhido, só o dele, e só para a conta que já recebe operadores por outro quadrado. O que
  é do time todo fica só em "All", nunca na tela de um jogador (pedido do analista); o botão leva a logo do time. O cartão: melhor mapa (com a foto do
  mapa e o Rating nele), hora média do primeiro duelo, operadores mais usados, **o Rating no número grande**, contra a média do time,
  e a faixa com K/D (kills / mortes), KPR, KOST, **OPK / OPD com a OPK Conversion** (no lugar do Trade D%, que fica só na tabela de "All"; pedido do
  analista), sobrevivência e objetivos (Plants ou Defuses com um lado escolhido), na mesma ordem em toda largura. Entre o cartão e o Rating By Map, as
  **tags empilhadas**, no formato dos números da Home (pedido do analista; `paginas/jogadores/Tags.tsx`): **Winrate With OPK** e **Winrate With OPD** (o
  winrate do time nos rounds com o OPK e com o OPD dele, com os nomes de Maps) e, para dar a altura do quadro ao lado, **Attack Rating** e **Defense Rating**
  contra o time. A linha de cada uma junta os dias em blocos de 1, 7 ou 28, o menor em que o período cabe em 14 pontos. Com um lado no filtro, o Rating do
  outro continua no lugar, apagado. No tablet ficam numa fila só; no celular, duas em cada linha. Depois delas, mais fino, o **Rating By Map** (pedido do
  analista): todos os mapas, com o Rating dele **no ataque, na defesa e no total**, cada um com uma barra e a marca do time naquele mapa e lado, e cada título
  ordena a lista (pedido do analista; `ordm=`, que acompanha de um jogador para o outro). Começa pelo maior total, ou pelo lado do filtro; sem rounds num lado, um traço, no fim nos dois
  sentidos. Com mapas marcados no filtro, os outros continuam ali, apagados, como em Maps; com um lado, os Ratings que não são dele.
  Embaixo, o desempenho no tempo, aberto, e ao lado dele a comparação com o time; o resto fechado no celular, com o resultado escrito no
  cartão: mapa de duelos, operadores e, na última fila, relógio, rounds ganhos e perdidos e situação do round, os três da mesma altura. Não há quadro de primeiros duelos: os números
  dele estão no cartão e nas tags (pedido do analista).
  Quem aparece: o do endereço, senão o ligado à conta, senão o último escolhido no aparelho; nenhum, "All" (conta que não vê
  nenhum quadrado de "All": a tela pede para escolher).
- **Uma strat citada** fora da aba Strats (na lista de Rounds, no round aberto e no Round Tracker da tabela completa) tem uma setinha ao lado do nome: abre um
  balão com o mesmo botão (`paginas/rounds/StratComSeta.tsx`). O período, o tier e o adversário vão junto; resultado e scrim saem. Quando a lista já é a daquela
  strat, a setinha some. A lista de Rounds mostra a strat em toda largura, no celular também (pedido do analista). O filtro de strat existe para quem vê em algum lugar os rounds de cada uma.
- **Rounds** (`/rounds?mapa=&lado=&res=&bomb=&strat=`): a faixa (winrate dos rounds, ataque, defesa, primeiros duelos e os
  últimos 20, 10 no celular) e a lista, do scrim mais novo ao mais antigo, 25 por vez. A linha inteira abre o round; o
  botão ao lado abre o vídeo. Voltar do round cai no mesmo ponto da lista. A primeira kill e a primeira morte se chamam OPK e OPD no site inteiro; por extenso, só a explicação embaixo de "Winrate With OPK" e "Winrate With OPD", em Maps.
  A lista de duelos (`/rounds/duels`) saiu em 28/12, por desnecessária (pedido do analista): o endereço antigo abre a de Rounds. As kills e
  mortes de cada round, com o vídeo no momento, continuam no round aberto, e o mapa de duelos, em Players.
- **Um round** (`/rounds/round?...`): ganho ou perdido, lado, bomb, strat, primeiro duelo, o botão do round, as kills
  e mortes em ordem com o relógio e o link de cada uma, a linha da Round Data e anterior / próximo do mesmo jogo.
- **Full table** (`/rounds/table?aba=`): Round Tracker como a planilha mostra, e a Round Data e a Kill Timings cruas,
  com os mesmos filtros. 50 linhas por vez.
- **Goals** (`/goals`, pedido do analista): o que se pede ao time ou a um jogador, com lado, prazo, progresso e um anexo.
  Não vem da planilha: é escrito aqui, e a tela funciona sem ela. No alto, quantos estão abertos e, em vermelho, os atrasados, sempre só os que os
  filtros deixam na tela. O bloco do time é o índigo da tela, na largura toda, com os cartões sempre embaixo dele, lado a lado (`cartoesPorLinha`:
  linhas parecidas, no máximo cinco); depois, uma coluna por jogador, do mesmo jeito: a foto e a cor dele, quantos já foram, a barra e, embaixo, os
  cartões. Os blocos aparecem mesmo sem goal nenhum, também com filtro ("No goals").
  Cartões com imagem ou vídeo e as colunas se empilham sem buraco (`useEmpilhar`: cada um vai para a pilha mais curta, e a ordem de leitura não
  muda). O jogador da conta vem primeiro; quem saiu da planilha fica no fim, em cinza, enquanto tiver goal.
  O **cartão** diz o lado, o texto inteiro (só `https://` vira link), o anexo, o prazo e, no pé, o progresso na cor dele (cinza, índigo suave,
  verde). Hoje e amanhã em âmbar, atrasado em vermelho; feito nunca é atrasado, e a data passa a ser a do dia em que ficou pronto. Largo, o anexo
  vai para o lado do texto. Abertos pelo prazo mais perto, os sem prazo depois; os feitos ficam dobrados em "Done (3)".
  Qualquer conta que veja a aba cria: o "+" de cada um já abre a janela com o dono escolhido. Trocar o progresso no pé do cartão, editar e apagar é
  de Staff, administradores e quem criou; nos outros cartões o pé só mostra. O goal **privado** (caixinha na janela, só quando é para um jogador) leva
  o cadeado e "Private", e só aparece para Staff, administradores, o próprio jogador e quem criou.
  Imagem e vídeo abrem grandes por cima da tela (Esc ou tocar fora fecha); o PDF, em outra aba.
  A **janela de criar** pede uma data ou "No Due Date": sem uma das duas não salva, e diz o que falta. O anexo entra por botão, arrastando ou
  colando, e sobe enquanto se escreve; a imagem é diminuída antes, e o arquivo recusado diz o limite sem apagar o que já estava. Com algo escrito,
  tocar fora não fecha, e o X, o Esc e o "voltar" perguntam antes (`useVoltarFecha`); recarregar faz o navegador perguntar. Se a sessão acaba no
  meio, a entrada diz "Session ended." e o texto espera na volta (`paginas/goals/rascunho.ts`: só na memória da página, só para a mesma conta).
  Durante o envio, Cancel desiste do Create e continua na janela. Fechada, o foco volta para o botão que a abriu ou, se ele saiu da tela, para o
  vizinho; o aviso de erro fica embaixo da faixa presa no alto. Dois mexendo juntos: o goal que outra conta apagou avisa, e a lista se atualiza.
- **Stats** (`/stats`): os números do cenário inteiro, que também não vêm da planilha. Quatro abas (pedido do analista: escolher um time e ver tudo dele, parecido com a tela
  Maps; e escolher um evento ou um período e ver quem tem o melhor winrate em cada mapa e em cada bomb).
  **Ranking**: no bloco índigo, o melhor time do que está escolhido; ao lado, os times por winrate; embaixo, o melhor em cada mapa (com um mapa
  escolhido, em cada bomb dele, no ataque e na defesa) e quanto cada lado ganha em cada bomb. Tocar num mapa ou num bomb o escolhe; tocar num time abre a tela dele.
  **Teams**: os times em quadros, pela liga, com busca; com um aberto, a tela dele, montada como a Maps (o lugar no ranking, os últimos eventos, os mapas,
  os bombs, a evolução por evento, os bans, os jogadores e os operadores). **Players** e **Operators**: os líderes e a tabela, que **ordena tudo antes de cortar**.
  Os jogadores ficam em ordem pelo Rating, com a conta do site e os números da fonte. Filtros, sempre nesta ordem: mapa, eventos, período e, no fim, o time ou, no Ranking, o lado e o bomb. Tudo fica no endereço. A fonte soma os números **por evento**, sem a data de
  cada partida: um período é uma escolha de eventos (os que tiveram jogo nele contam por inteiro, e a tela diz isso ao lado das datas), e os dias de cada um estão em `paginas/stats/eventos.ts`.
  Quem tem poucos rounds não entra na disputa e fica no fim, marcado: o mínimo é um terço do time do meio, e nunca menos que 12 rounds (6 num bomb).
  Os bombs e os operadores a fonte só tem de uma parte das partidas (3% dos rounds no Six Invitational, perto de 83% no ano): abaixo de 95% o quadro
  diz quantos rounds cobre. Os números de um jogador contam também os rounds por outros times, e a tela do time diz isso. No alto, os dias cobertos e a data da coleta. Nasce à vista de todos; em
  Visibility se esconde a tela ou cada parte: sem os times, o ranking conta pelos bombs e nenhum time abre. Só o administrador vê o aviso de coleta pausada, recusada ou atrasada, com o link para People.
- **People** (`/people`, só administrador): quem está esperando (com a função pedida, que dá para mudar; aceitar ou recusar), quem tem acesso (tocar no nome
  abre: jogador da conta, último acesso, tornar ou tirar de administrador, desconectar, link de senha nova, bloquear e
  remover), bloqueados e recusados, os dados da planilha (último contato, linhas, avisos, remessa em espera, os
  avisos da leitura só para o dono do site, versões anteriores e a senha da planilha), os stats (última coleta, voltar para uma versão anterior, retomar e a chave) e o registro. Na linha do dono só aparece o jogador (e o link de senha, para ele
  mesmo); na própria linha não há bloquear, remover, desconectar nem mudança de função. O que derruba alguém pede
  confirmação.
  **Team Logos**, no fim (o botão no alto da página leva até lá): um cartão por time da planilha, mais os de "Add Team", com um quadro para
  Light Mode e outro para Dark Mode, cada um sobre o cartão daquele modo de verdade (`--p-modo-*`), seja qual for o que está na tela. Em
  cima, os que estão fora da planilha com uma logo guardada (o nome mudou: "Move Logo" passa para o novo), depois os sem logo, com a conta no título.
  O quadro é um botão, e também recebe o arquivo arrastado; diz de onde vem a imagem (enviada, igual à do outro modo, do site, do time
  principal). Escolhida a imagem, a janela mostra os dois modos, grande e do tamanho do site, e só o Save grava. Fundo de uma cor só em volta
  da logo: avisa e oferece "Remove Background", desligado de início; sai só o que está ligado à beirada, para o branco de dentro ficar. Chapa
  com sobra transparente em volta ou cantos redondos só conta se for branca ou preta: a de outra cor é da logo.
  O lápis ao lado do nome troca o que o site mostra (Enter salva, Esc cancela); trocado, embaixo fica "Sheet: Packer" e Restore. Se "Move
  Logo" leva a um time que já tem nome exibido, a janela pergunta qual fica.
  Undo desfaz a última mudança da logo do time enquanto a página está aberta e ninguém trocou de novo. Quem ganha a logo não muda de lugar na lista até a
  próxima visita, e o título da parte conta esses como "Added Now". A lista só aparece depois que as logos chegam.
- **Visibility** (`/visibility`, só administradores; também no menu da conta e no alto de People): um cartão por tela, com
  "Whole page" e os quadrados dela, e um interruptor para Player e outro para Staff. Vale na hora. Com a tela (ou o quadrado
  de fora) escondida, os de dentro ficam apagados e a escolha deles fica guardada. O bonequinho marca o que tem dados por
  jogador. A setinha que abre uma strat tem o seu interruptor (`strats.abrir`): sem ela, os jogadores e os rounds de cada strat também não
  saem do servidor. O botão para Rounds (`strats.irParaRounds`) e a setinha de Rounds (`rounds.setaDaStrat`) têm cada um o seu, e só aparecem para quem vê a lista de rounds. Tela escondida sai do menu, os links para ela viram texto (ou somem) e o endereço direto diz que não está
  disponível; quadrado escondido some e os outros ocupam o lugar (`componentes/Grade.tsx`).
- **Account** (`/account`): nome, usuário, função e jogador; trocar a senha (a regra aparece enquanto se digita); sair
  deste aparelho ou de todos; idioma e tema.

A página ocupa a tela toda, com uma margem pequena dos lados (`--margem`), até 2200 px (`--pagina`); de 1600 px para cima
a letra cresce um pouco. Números enchem a tela; formulários (entrada, conta) não esticam.

Os filtros ficam no endereço da página (dá para mandar o link) e acompanham a pessoa de tela em tela (a VODs só os
leva adiante: ela usa os das colunas dela).

**O lugar dos filtros** (pedido do analista: quem usa não pode ter que procurar ao trocar de aba) é o mesmo em Maps, Strats, Players,
Rounds e na tabela completa. No computador, uma fila só embaixo do título, a partir da esquerda, sempre nesta ordem: mapas, tier,
adversário e período; depois o lado (All, Attack, Defense, os três à vista); depois os bombs; por fim os que são só daquela tela e, na ponta,
"Clear Filters", que tira todos, o lado também. A Home não tem filtros. Um filtro novo entra no fim: nunca antes dos que já existem. No canto direito do título fica
só a troca de aba da tabela completa, que não é filtro. No celular, o botão "Filters" fica na ponta do título e, embaixo, o lado. A fila
acompanha a rolagem no mesmo ponto; sem largura, saem os filtros desligados, primeiro os da tela. O teste "os filtros ficam no mesmo lugar em
todas as abas" cobra isso. As exceções são a VODs, com os filtros nas colunas da lista (pedido
do analista), e a Goals, que não vem da planilha: no mesmo lugar ficam só os dela, os jogadores (o time é o primeiro) e o lado (um goal dos dois
lados vale nos dois), com nomes próprios no endereço (`gpara`, `glado`); e a Stats, que também não vem da planilha: no mesmo lugar, só os dela, com nomes próprios (`smapa`, `sev`, `sper`...).

## Regras de dados

- As contas são as dos painéis da planilha (`shared/painel/`). As telas não fazem conta nova de winrate, só juntam.
- Ranking com amostra mínima e a contagem à vista: mapa e primeiros duelos com menos de 12 rounds vão para o fim,
  marcados.
- **Nenhuma tela diz quantos rounds entraram numa conta, nem quantos ficaram de fora** (pedido do analista, 28/12: "não quero isso em
  nenhum lugar"), nem para o administrador. O que falta na planilha fica em People, em "Sheet Warnings", só para o dono do site.
- **O objetivo de uma strat, de um bomb ou de um round é Plant no ataque e Defuse na defesa** (pedido do analista, 28/12;
  `nomeDoObjetivo`); com os dois lados juntos, "Objectives".
- **Ataque sempre antes de defesa** (pedido do analista): à esquerda ou em cima, em cartão, coluna, filtro e legenda.
- **Nenhuma tela de números fala da planilha** (pedido do analista, 28/12): os avisos do motor (linha sem tier, coluna repetida) ficam só em
  People, dentro de "Sheet Data", fechados e só na conta do dono do site (`AvisosDaPlanilha`); os outros administradores não veem. O envio
  parado há mais de 1 hora avisa no alto das telas, só ao administrador (`useVeAvisos`). Todos veem "Updated", com a hora do último envio.
- **Gráfico no tempo** (pedido do analista): um ponto por dia quando o período escolhido tem até 6 semanas (7 dias, 30 dias ou
  datas); acima disso, e sem período, um ponto por semana, como na planilha. Só com a data final, o começo é o primeiro
  scrim dos mapas escolhidos.
- Não existe winrate por jogador: a planilha não diz quem jogou cada round.
- A % de cada bomb conta só os rounds que já têm W ou L, como a das strats (pedido do analista; a aba Bomb Stats da planilha conta também os sem
  marca, como não ganhos). "Rounds" na lista é quanto o bomb foi jogado naquele lado, com ou sem marca.
- Tela do mapa: melhor e pior bomb (num lado) só com 6 rounds ou mais com W ou L; a cor do
  winrate da strat só com 6 rounds ou mais. Os bombs que a planilha deixa de fora da conta ficam de fora aqui também:
  o bomb todo de fora não aparece.
- Tela do jogador: kills e mortes por round dividem só pelos rounds com kills preenchidas (como KPR, SRV e KOST): round em
  branco na planilha não é round com 0 kills. Melhor mapa com 12 rounds com kills; melhor e pior partida com 6; tendência é 5 mapas contra os 5
  antes. A hora média do primeiro duelo
  junta OPK e OPD. As médias de KOST e sobrevivência "do time" são a
  média entre os jogadores (a planilha não tem esse número pronto); o K/D do time é todas as kills por todas as mortes, e a
  OPK Conversion do time é todos os OPK por todos os duelos iniciais (OPK + OPD), o mesmo número na linha "Team" de "All", no
  "vs team" do cartão do jogador e na marca da comparação (Team Comparison). No Rating, a comparação marca a média entre os jogadores. A legenda dela diz só quem é o jogador e o que é a média
  (pedido do analista, 28/12: sem o "100 = best on the team").
- **O Rating é o número principal de um jogador** (pedido do analista, 28/12): tudo o que põe jogadores, ou os mapas e as partidas de um
  jogador, em ordem usa o Rating, e não o K/D. O K/D continua à vista, como um número a mais. A conta e os pesos são os que o analista passou
  (`shared/painel/src/rating.ts`): kills, sobrevivência, KOST, OPK, OPD, 1vX e plants, tudo por round com kills preenchidas; 1,00 é a média.
  O do time é a média dos jogadores. Um round sem kills não entra, mesmo com o OPK preenchido.
- **KOST** é a porcentagem de rounds em que o jogador matou, fez o objetivo, saiu vivo ou teve a morte trocada; cada round vale 1 ou 0. A aba
  Individual Stats da planilha tem uma estimativa com o mesmo nome: os dois números não são iguais.
- **Trade D%** (pedido do analista, como no site de estatísticas que ele usa) é a parte das mortes do jogador que foram trocadas: um companheiro
  matou, até 7 segundos depois (`JANELA_DE_TROCA`), o adversário que matou o jogador. Divide só pelas mortes com resposta (`mortesSabidas`). Sai da
  aba com a hora das kills e só existe onde ela tem o nome dos adversários. Só aparece na aba Players (pedido do analista, 28/12). Onde não há nomes, o KOST
  conta só kill, objetivo e sobrevivência. As trocas saem sempre dos rounds inteiros, e o filtro só escolhe quais rounds contam (`comMenosRounds`).
- **As duas contas do OPK** (pedido do analista) nunca trocam de nome, e os dois nomes são iguais nas duas línguas. **OPK Conversion**: dos
  duelos iniciais do jogador, a parte que ele ganhou, OPK / (OPK + OPD). **OPK Round Conversion**: dos rounds com o OPK dele, a
  parte que o time ganhou. Nas tabelas de jogadores ficam lado a lado, nessa ordem; sem nenhum duelo (ou sem OPK), "-". Na linha
  "Team", a primeira é a do time e a segunda fica vazia, por ser uma conta de cada jogador (como KPR, SRV e KOST). A explicação é uma só
  (`textos/conversao.ts`) e abre em todo lugar onde o nome é título de um número.
- Último vivo: enquanto há round de cinco mortes sem a hora de cada uma (não dá para saber quem ficou por último),
  o bloco não mostra porcentagem nenhuma por jogador, só o que é certo (rounds em que o jogador foi o único
  sobrevivente) e o número do time; o 1vX da planilha está na tabela de cima. Com todos os rounds sabidos, a porcentagem sai a partir de 10
  vezes (antes disso, "x of y").
- **Mapas:** o padrão de todas as telas é o pool competitivo (os mapas da Homepage; hoje, tudo menos o Consulate), e na Home é o único. "All
  maps" (`fora=1`) soma os de fora e acompanha a pessoa de tela em tela. Marcar um ou mais mapas (`mapa=Labs,Lair`) corta
  a tela só para eles e vale só naquela aba; em Maps, um marcado abre a tela dele. O corte é feito antes das
  contas (`nucleo/pool.ts`), então todos os números da tela seguem a mesma escolha: os de Players só ficam iguais aos da
  aba Individual Stats com "All maps". Na VODs quem manda é a coluna Map: nada marcado é o pool; o Consulate aparece
  marcado, em "All Maps" ou escrito na busca.
- O pé da Home e da tela de todos os mapas diz ao administrador, numa linha, o que está na busca de VODs e não entra nos números ("Not counted:
  no tier (2)"), e a soma fecha.

## Onde o site difere ou vai além do desenho

- O quinto destino do menu é "Players", como no desenho (e não "Me").
- Os três números do alto (ataque, defesa, primeiros duelos) têm linha de tendência no tempo. O winrate não tem
  (não estava no desenho e a linha sem nome confundia).
- A tela de todos os mapas mostra o pior mapa (com amostra) logo abaixo dos três primeiros, quando ele ficaria escondido.
- "Best game" e "Worst game" são de uma partida; "Best map" é a soma do mapa (antes os dois se chamavam "Best map").
- No mapa, o melhor e o pior bomb são por lado ("Best on attack"): misturados, a defesa quase sempre era o melhor.
- Round aberto: as colunas da linha do tempo têm título ("Clock", "Before"); "Round data" vem fechado no celular e
  não repete o que já está em cima.
- Cada scrim da busca de VODs leva à lista de rounds dele: na tela larga, onde a linha já mostra tudo e não abre, um clique em qualquer lugar dela
  (o botão do vídeo é o do vídeo); no celular e na janela estreita, pelo atalho da linha aberta. Em Maps, cada linha dos últimos scrims faz o mesmo,
  com a logo do adversário, no computador e no celular. Os filtros das outras telas vão junto, menos quando esconderiam esse scrim. A lista de rounds de um scrim só vai do round 1 ao último, na ordem em que foi jogado; a de
  todos começa pelos mais novos.
- No bloco índigo de Maps, o anel ("Winrate", a % e o total de scrims) e os três resultados ocupam a largura toda do quadro, um ao lado dos outros, e crescem com ele
  (medidas em `cqi`, a largura do quadro, e não a da janela). Cada resultado é um botão: abre a VODs só com os scrims dele, com o mapa, os tiers, os adversários e o
  período da tela já marcados nas colunas; a lista tem sempre a quantidade que o número mostra (`paginas/vods/vods.test.ts`). Com zero, não é botão (pedido do analista).
- Tocar numa partida do gráfico de desempenho filtra o mapa de duelos; há os botões Traded, Trade kills e
  Disadvantage; no celular, tocar no operador mostra OPK e OPD.
- No celular, o filtro escolhido aparece escrito embaixo do botão "Filters".
- Não estavam desenhados e seguem o mesmo jeito: menu da conta, carregando / vazio / erro / aviso, os formulários de
  entrada além de entrar e pedir acesso, a lista de todos os scrims e o cartão de primeiros duelos por mapa.
- Textos do desenho que quebravam a regra foram trocados ("Latest scrims" virou "Recent scrims"; saíram as dicas de
  ordenar e de arrastar).
- Sem caixa de pergunta a IA, busca geral ou notificações.
- People e Account não estavam desenhadas: cartões, linhas, botões e janelas do mesmo jeito das outras.
- Quem é removido ou bloqueado perde o acesso no servidor na mesma hora; a tela aberta cai no primeiro toque que troca
  de página, ao voltar para a aba ou, parada, em até 2 minutos.
- Os bans do mapa são quatro listas: o ataque à esquerda e a defesa à direita, com os nossos em cima e os do adversário embaixo, em toda largura (pedido
  do analista). Cada uma mostra o top 5, e "Show all" abre todo operador banido pelo menos uma vez: a barra e a
  porcentagem são dos scrims com ban marcado naquela metade.
- Maps ganhou o botão de filtros (o desenho não tinha), os blocos de bans e operadores e, nos rounds perdidos, o link
  "All rounds" (a lista já filtrada no mapa).
- Rounds: além dos filtros do desenho (mapa, lado, resultado, bomb, adversário), ficam à vista os de tier e período,
  porque valem em todas as telas e acompanham a pessoa. A faixa conta W e L sem o filtro de resultado (senão daria
  sempre 100% ou 0%).
- Rounds sem tier aparecem nas listas quando não há escolha de tier nem de adversário (nos números da Homepage, como na
  planilha, eles ficam de fora).
- As telas de um round e da tabela completa não estavam desenhadas: seguem as peças do desenho (bloco índigo, cartões,
  linhas, etiquetas).
- "Traded" (no mapa de duelos) é a mesma conta do Trade D%: o site junta o nome do adversário e a hora de cada linha, porque a planilha não tem essa coluna.
- Players ganhou os blocos "Last alive" e "All players" (o desenho não tinha). A faixa do
  cartão grande tem cinco números; no celular, o K/D e o OPK / OPD dividem a fileira de cima.
- O retrato do jogador é a foto do time (`telas/public/jogadores/`); jogador novo, sem foto, fica com um desenho na cor
  dele.
- A entrada tem só a logo do Rainbow Six (o "6", marca da Ubisoft, em `componentes/LogoR6.tsx`) e "Rainbow Six Stats", nas duas
  línguas (pedido do analista); nada do time.
- As logos dos operadores vêm do pacote `r6operators` (`telas/public/operadores/`, licença na pasta); as de `snake`, `noo` e `sentry` (esta, a mandada pelo analista)
  são imagens `.webp`. A planilha escreve o Sentry `SENT`; `SEN` é a Sens.
- Mapa de duelos: tocar na área escolhe a bolinha mais perto (as setas passam uma a uma); as palavras "Advantage" e
  "Disadvantage" têm fundo claro para não sumirem nas bolinhas. Com muitos duelos as bolinhas se sobrepõem: os botões
  Kills, Deaths, First duels, After plant, Traded, Trade kills e Disadvantage reduzem.
- Operadores só aparecem onde a planilha tiver as colunas preenchidas; sem isso o bloco diz só que não há dado.

## Como conferir

```bash
npm run conferir                # tipos, estilo, testes (inclusive o da regra de texto) e montagem
npm run e2e                     # o caminho de uma pessoa, em computador e celular
npm run fotos -- /tmp/fotos     # fotos com dados inventados; acusa erro no console e rolagem de lado
```

Só foi conferido no Chromium. Falta celular de verdade, Safari e Firefox.
