# Contrato entre o servidor e as telas

Para quem faz as telas. Os tipos estão em `shared/contrato.ts`, os textos de erro e de evento nas duas línguas em
`shared/mensagens.ts`: importe de lá em vez de copiar daqui.

## Regras gerais

- Tudo fica em `/api/`, no mesmo endereço das telas. Corpo e resposta em JSON; corpo de formulário até 4 KB. Só os arquivos dos
  goals vão e voltam em bytes.
- A sessão é um cookie que o JavaScript não enxerga. O `fetch` normal já o manda; não há nada para guardar na tela.
- `POST` só é aceito vindo do próprio site (o navegador cuida disso) e, se tiver corpo, com `Content-Type: application/json`.
- Horas são milissegundos desde 1970. Mostrar datas como na planilha: `mm/dd/yy`, nas duas línguas (só o
  alto das telas usa `dd/mm/aa` em português).
- Erro é sempre `{ "erro": "<código>", ... }`. Mostre `ERROS[codigo][lingua]`; nunca o código cru.
- **`401 sem_sessao` em qualquer rota = ir para a tela de entrada** e jogar fora os dados que estavam na memória (a pessoa
  saiu, foi bloqueada ou removida).

## Qualquer pessoa

| Rota | Corpo | Certo | Erros próprios |
| --- | --- | --- | --- |
| `GET /api/situacao` | | `{instalado, configurado}` | |
| `POST /api/instalar` | `{codigo, nome, login, senha}` | `201` igual a `GET /api/eu`, já entra | `codigo_errado`, `ja_instalado`, os da senha |
| `POST /api/cadastro` | `{nome, login, senha, papel}` (`papel`: `player` ou `staff`; sem ele vale `player`) | `202 {ok, estado:"esperando"}` | `nao_instalado`, os da senha |
| `POST /api/entrar` | `{login, senha}` | `200` igual a `GET /api/eu` | `login_ou_senha`, `esperando`, `bloqueado`, `recusado` |
| `POST /api/senha-nova/conferir` | `{codigo}` | `{nome, login, expiraEm}` | `link_invalido` |
| `POST /api/senha-nova` | `{codigo, senha}` | `200` (não entra sozinho) | `link_invalido`, os da senha |

- `instalado: false` → mostrar a tela do primeiro administrador. `configurado: false` → faltam as variáveis secretas.
- Essa mesma tela tem que abrir **sempre** em `/instalar`, mesmo com o site instalado (sem link para ela em lugar nenhum): é a
  saída se o primeiro administrador (o dono do site) esquecer a senha. Cada código vale uma vez; trocado na hospedagem, vale
  de novo, e quem entra por ele passa a ser o dono.
- **Cadastro com usuário que já existe responde igual** a um cadastro novo. Não tente avisar "este usuário já existe": é de
  propósito, para o cadastro não entregar quem usa o site. O texto certo é "Pedido enviado. O administrador precisa aceitar."
  (Quem tentar entrar depois percebe a diferença; risco aceito, com limite de tentativas.)
- `login` pode ser um apelido ou um e-mail: 3 a 60 letras, em minúsculas (o servidor converte), formato em
  `FORMATO_DO_LOGIN`. `nome`: 2 a 60 letras.
- Senha: 10 a 128 letras. Use `problemaDaSenha(senha, login, nome)` de `shared/senha.ts` para avisar enquanto a pessoa
  digita; o servidor confere de novo e também recusa as mais usadas do mundo (`senha_comum`).
- Link de senha nova: abre `/nova-senha#<codigo>`. Leia `location.hash`, tire-o da barra na hora
  (`history.replaceState(null, '', '/nova-senha')`), chame `conferir` e mostre "Senha nova para <nome>".
- Em `muitas_tentativas` vem `espera` (segundos). Mostre quanto falta e não tente sozinho.

## Quem entrou (qualquer pessoa aceita)

| Rota | Corpo | Certo |
| --- | --- | --- |
| `GET /api/eu` | | `{pessoa: {id, nome, login, papel, jogador, dono?}, vendo?, escondidos, admin?: {esperando, remessaSegurada}}` (`dono: true` só na conta do dono; `escondidos`: as telas e os quadrados que esta conta não vê; `vendo`: abaixo) |
| `POST /api/sair` | | `{ok}`, com `Clear-Site-Data: "cache"`: o navegador apaga as cópias guardadas dos anexos |
| `POST /api/sair-de-todos` | | `{ok}`: cai em todos os aparelhos, inclusive neste; o mesmo `Clear-Site-Data` |
| `POST /api/minha-senha` | `{atual, nova}` | `{ok}`: os outros aparelhos caem, este continua. Erro: `senha_atual_errada` |
| `GET /api/dados` | | a remessa (abaixo), sem o que esta conta não vê. Erro: `404 sem_dados` |
| `GET /api/dados/situacao` | | `{versao, recebidaEm, conferidaEm, escondidos, agendaAte, logos, planilha?: {contato, segurada, descartada}}` |
| `GET /api/agenda` | | `{agenda: {eventos, de, ate, recebidaEm}}`, ou `{agenda: null}` se ela nunca chegou. Erro: `404 nao_existe` para quem não vê `inicio.agenda` |
| `GET /api/logos` | | `{versao, logos: {<chave>: {claro?, escuro?}}}`: as logos de time enviadas em People que esta conta vê (abaixo) |

`pessoa.papel` é `player`, `staff` (coach, analista, manager) ou `admin`. Player e staff veem as mesmas telas; o que é do
administrador (abaixo) só ele abre. O tipo escolhido no pedido é só um pedido: o administrador vê e muda.
`admin` só vem para administrador: é o número da bolinha ("3 pedidos esperando") e o aviso de remessa segurada.
`pessoa.jogador` é o nome do jogador ligado a esta conta (o do título das colunas na planilha) ou `null` (comissão, ou o
administrador ainda não ligou). A tela de jogador abre nele; se o nome não existir nos dados, vale como `null`.

### O administrador vendo como Player ou Staff

Com o cabeçalho `X-Ver-Como: player` (ou `staff`), um **administrador** recebe em `GET /api/eu`, `/api/dados`, `/api/dados/situacao`,
`/api/logos`, `/api/agenda` e `/api/goals` o mesmo que uma conta daquele tipo, sem jogador ligado e sem goals próprios (os privados não aparecem para
Player). `GET /api/eu` vem com `vendo: true` e `pessoa.papel` é o escolhido; sem `admin` e sem `dono`. Todo `POST` em `/api/goals`
responde `403 so_olhar`: nesse modo nada é gravado. O resto (sair, trocar a senha, `/api/admin`) não muda, porque a sessão continua
sendo a dele. De qualquer outra conta, ou com outro valor, o cabeçalho é ignorado: ninguém ganha nada mandando ele.

### Os dados

```ts
{ formato: 1, tabelas: { mapas: T, rounds: T, eventos: T } }   // T = { primeiraLinha: number, linhas: string[][] }
```

- `linhas[0]` são os títulos. `linhas[i]` é a linha `primeiraLinha + i` da planilha. Toda célula é texto, como a planilha
  mostra. Linha pode ser mais curta que a dos títulos (o resto é vazio); linha em branco vem como `[]`.
- **`tabelas` é exatamente o que a biblioteca das contas recebe**: `lerPlanilha(remessa.tabelas)`.
- O texto chega comprimido com gzip (o navegador abre sozinho). Baixe uma vez, calcule tudo na tela.
- A resposta traz `ETag` e `X-Recebida-Em`. O navegador não guarda a resposta (`no-store`), então guarde a versão na
  memória e mande `If-None-Match: <ETag>`: se nada mudou, volta `304` sem corpo.
- Para perceber dado novo com a tela aberta: `GET /api/dados/situacao` a cada 1 ou 2 minutos, só com a aba visível, e baixar
  de novo quando `versao` mudar. (Cada pedido conta no limite grátis de 100 mil por dia.)
- `recebidaEm` = quando estes dados chegaram. `conferidaEm` = a última vez que a planilha disse "continua igual". Mostrar
  "Atualizado em" com `conferidaEm`.
- `planilha` só vem para administrador, e é dela que sai o aviso do alto das telas: `segurada` = chegaram dados bem menores, que
  esperam a decisão (na hora, com o link para People); `contato` (a última vez que a planilha falou com o site, com ou sem mudança)
  há mais de 1 hora = a planilha parou; contato recente e `conferidaEm` há mais de 1 hora = ela fala, e nada do que manda entra, menos
  com `descartada` (ela continua com a versão que um administrador descartou, ou da qual voltou): aí só o quadro em People diz.
- Links (`Round URL`, `VOD LINK`, `Link`) só viram link na tela depois de passar por `linkSeguro()` (`shared/colunas.ts`),
  com `target="_blank" rel="noopener noreferrer"`. Texto da planilha nunca entra como HTML.
- Não guarde os dados em `localStorage` nem parecido: quem for removido não pode continuar com eles no aparelho.

### Os goals

O que se pede ao time ou a um jogador, escrito no site (`shared/goals.ts`). Quem vê a aba lê os que a visão deixa e cria os dele;
mudar, apagar e trocar o progresso, só Staff, administradores e quem criou (os outros: `403 so_comissao`). `mexe`, em cada goal da
resposta, diz se é o caso da conta que pediu.

| Rota | Corpo | Certo | Erros próprios |
| --- | --- | --- | --- |
| `GET /api/goals` | | `{goals: [...]}`, só os que esta conta vê, do mais novo ao mais velho | |
| `POST /api/goals` | `{jogador, privado, lado, texto, prazo, anexo}` | `201 {goal}`; nasce com o progresso `novo` | `goals_demais` (500 somados; 100 de cada Player), `envio_incompleto` |
| `POST /api/goals/:id` | os mesmos campos, todos | `{goal}` | `envio_incompleto` |
| `POST /api/goals/:id/progresso` | `{progresso}`: `novo`, `andando` ou `feito` | `{goal}`; `feitoEm` é a hora em que ficou feito | |
| `POST /api/goals/:id/apagar` | | `{ok}`: apaga também o anexo | |
| `POST /api/goals/anexos` | `{nome, tamanho}` (`tamanho` em bytes, como texto) | `201 {id, pedaco}` | `grande_demais`, `sem_espaco` (4 GB somados; 1 GB de cada Player) |
| `POST /api/goals/anexos/:id/pedacos/:n` | os bytes do pedaço `n`, a partir de 0 | `{ok}` | `tipo_de_arquivo`, `grande_demais`, `envio_incompleto` |
| `POST /api/goals/anexos/:id/apagar` | | `{ok}`: desiste de um envio que ainda não está em goal nenhum | |
| `GET /api/goals/anexos/:id` | | o arquivo | |

- Formulário não aceita texto vazio: "nenhum" se escreve `-`. `jogador`: o nome do título das colunas ou `-` (o time
  todo). `privado`: `sim` ou `nao` (sem ele, uma página de antes de o campo existir: o novo é de todos, e o
  que já existia fica como estava). `lado`: `ambos`, `atk` ou `def`. `prazo`: `AAAA-MM-DD` ou `-`. `anexo`: o id de um envio inteiro ou `-`.
- O servidor limpa o texto (espaços juntos, uma quebra de linha por vez) e devolve o goal como ficou: mostrar o da
  resposta. O máximo é `MAXIMO_DO_GOAL`, contado como o `length` do JavaScript.
- Ao mudar: `privado` só vai quando a caixinha mudou, para não desfazer o que outra pessoa marcou com a janela aberta. O mesmo `anexo` continua, outro entra no lugar e `-` tira. O que sai é apagado na hora e não volta. O
  progresso não passa por aqui.
- Goal **privado** só sai do servidor (lista e anexo) para Staff, administradores, o próprio jogador (o ligado à conta) e quem criou.
  `criadorPlayer` diz quem criou, se é um Player (o jogador da conta ou o nome dela): a tela usa para dizer quem vê, pelo nome.
  O do time nunca é privado: `campo_invalido` com `campo: "privado"`.
- Goal que a conta não vê é igual ao que não existe: `404 nao_existe` (também quando outra pessoa acabou de apagar:
  recarregar a lista). Criar um que ela não veria, ou passar um para um jogador que ela não vê: `campo_invalido` com
  `campo: "jogador"`.
- O nome do jogador vale sem diferença entre maiúsculas e minúsculas, no goal, na conta e na visão. O servidor não confere se ele
  está na planilha: quem saiu dela continua com os goals dele.
- Os goals não dependem da remessa. Conta que só vê esta aba recebe em `/api/dados` a remessa sem linha nenhuma da planilha.
- `envio_incompleto` com `campo: "anexo"`: o envio não terminou, já está em outro goal ou foi apagado. Enviar o arquivo de novo.

**Mandar um arquivo.** `POST /api/goals/anexos` dá o `id` e o tamanho de cada pedaço (`pedaco`, em bytes). Mandar os
pedaços em ordem, um de cada vez, todos com esse tamanho e o último com o que sobrar. Sem resposta (a rede caiu) ou com
`interno`, mandar o mesmo de novo: o que já chegou não é gravado duas vezes, e o pedido novo derruba o velho que ainda estivesse
chegando (esse termina em `envio_incompleto`). Com o último pedaço o envio está inteiro e o
`id` vale no goal.

- O tipo sai dos primeiros bytes, não do nome: imagem (JPEG, PNG, GIF, WebP), vídeo (MP4, MOV, WebM) ou PDF, cada um até
  `MAXIMO_DO_ANEXO`. Por isso `tipo_de_arquivo` e o limite de cada tipo só aparecem no primeiro pedaço; nos dois casos,
  e quando vem mais do que o dito, o envio inteiro é jogado fora.
- Nome com mais de `MAXIMO_DO_NOME_DO_ANEXO` letras é cortado, sem perder a extensão. Ao baixar, a extensão segue o tipo de verdade:
  a foto `.heic` que a tela mandou como JPEG desce `.jpg`.
- Envio que ainda não está num goal só existe para quem mandou, enquanto vir a aba. Cada pessoa tem no
  máximo 3 (começar outro apaga o mais velho), e o que passar de um dia sem uso some.

**Mostrar um arquivo.** O endereço de `GET /api/goals/anexos/:id` vai direto no `src` de `<img>` e `<video>` ou no `href`
(o PDF abre na aba). A sessão e a visão são conferidas a cada pedido: o navegador guarda a cópia, mas pergunta antes de usar
(`304` se ela serve). Com `Range` vem um `206` de até 4 MB por vez, e o `<video>` pede o resto sozinho. A conferência é no
começo do pedido: a conta bloqueada no meio de um download termina o que já descia (no máximo um arquivo) e não começa outro.

### As partidas oficiais

Vêm de um site de estatísticas, pelo coletor (`ferramentas/partidas.ts`), e não da planilha. Tipos e regras: `shared/partidas.ts`.

**Os times daqui não são os dos treinos**, mesmo com o nome igual: nome e logo são os da fonte, sem apelido, sem nome exibido e sem as logos de
People. Nada das oficiais importa `shared/times.ts` nem `servidor/logos.ts`, e vice-versa (`testes/nome-cru.test.ts` confere).

| Rota | Corpo | Resposta | Erros próprios |
| --- | --- | --- | --- |
| `GET /api/partidas` | | `{partidas, ligas}`, da mais nova à mais velha, sem veto nem números; `ligas` tem a liga e a temporada dos campeonatos da lista; para administradores também `situacao` | `nao_achei` para quem não vê a tela |
| `GET /api/partidas/logos` | | `{logos}`: a imagem de cada time da lista, pelo nome dele, pronta para o `src` (`data:image/webp`). Quem não está aparece com as iniciais | `nao_achei` |
| `GET /api/partidas/:id` | | `{partida}`; `veto`, `numeros` (dos times) e `jogadores` vêm `null` para quem não os vê. Os dois últimos andam juntos em Visibility | `nao_achei` |
| `GET /api/admin/partidas` | | `{situacao, config, guardadas, semPartida, invalidas, ultima, relendo, chave}` | |
| `POST /api/admin/partidas/config` | `{tudo, campeonatos, times, combinar, dias, pausa, teto, intervalo}`: `tudo` é `sim` ou `nao`; listas com um nome por linha; `-` = vazio | o mesmo do `GET` | `campo_invalido` |
| `POST /api/admin/partidas/pausar` | | o mesmo do `GET` | |
| `POST /api/admin/partidas/retomar` | | o mesmo do `GET` | |
| `POST /api/admin/partidas/reler` | | o mesmo do `GET`; as próximas rodadas leem todas de novo | |
| `POST /api/admin/partidas/:id/desfazer` | | o mesmo do `GET`; desfaz a última gravação e **pausa** a sincronização | `estado_errado` se não é a última |
| `POST /api/admin/partidas/chave` | | `{chave}`, uma vez só | |

- Número que a fonte não tem, inclusive placar, é `null`, e a tela escreve um traço: nunca zero. Rounds por lado em cada mapa e bans de operador não existem na fonte.
- O apelido do jogador e o nome do time são os da fonte, sem mexer. No filtro, `times` pede o nome inteiro: só maiúscula, acento e espaço a mais não contam.
- `tudo` traz todas as partidas da fonte: as listas continuam guardadas, mas não valem; `dias` continua valendo. Sem `tudo` e sem lista nenhuma, nada é lido nem aparece.
- Só aparece o que está no filtro de agora: o que saiu dele continua guardado e volta se o filtro voltar.
- `situacao.fase`: `sem_chave`, `sem_filtro`, `pausada` (por alguém, de propósito), `falhou` (nada foi gravado), `parcial` (a fonte caiu no meio, e só
  entrou o que já tinha sido lido; `sucessoEm` continua sendo o da última completa), `nunca`, `atrasada` (mais de dois intervalos e uma hora sem notícia),
  `filtro_novo` (a lista mudou depois da última rodada, ou ela foi desfeita), `carregando` (o teto de páginas deixou partidas para a próxima) ou `em_dia`.

**O coletor** fala por quatro rotas assinadas como as da planilha, com uma chave só dele (a de uma não abre as da outra):
`/api/envio/partidas/estado` (o filtro e o que já está guardado), `/api/envio/partidas` (em gzip: as lidas, as conferidas, o caminho das logos e o tamanho da fonte), `/api/envio/partidas/logos`
(em gzip, depois das partidas: as imagens novas, em WebP de até 144 × 108) e `/api/envio/partidas/falha`. A gravação é uma transação só e exige a `base` lida no estado: o envio feito antes de alguém desfazer ou
mudar o filtro é recusado (`velha`), e o mesmo envio repetido recebe a mesma resposta, sem gravar de novo. Pausada, recusa (`estado_errado`). Fonte vazia ou mais de 10% menor não entra (`vazia`, `muito_menor`).

- **O que já está guardado não some numa releitura** (`semPerder`): a parte que veio vazia (mapas, veto, números ou jogadores) ou só com traços fica como estava e, se a
  página trouxe `#N/A` em algum lugar (`comErro`), também a que viria com menos dados. O resto da partida é atualizado, e a
  página é aberta de novo na rodada seguinte, até vir inteira.
- **Página com defeito** fica de fora, é contada em `invalidas` e volta na rodada seguinte, por último. A rodada para sem gravar nada se, numa só vez, aparecerem
  mais do que **10% das páginas que ela vai abrir, e no mínimo 2** (`limiteDeTortas`): aí é a fonte que mudou de jeito. As que já vinham com defeito não contam.
  Uma página que a fonte nunca entrega (um 500 só dela) também é só uma página com defeito: quem diz que a fonte caiu é a página seguinte.
  Também para se quase todas (mais de 90%) vierem sem jogadores.
- **Parcial:** a fonte para de responder (rede, 429 ou 5xx, depois das tentativas) e o que já tinha sido lido entra, com `parcial` dizendo o motivo. Uma recusa
  (401, 403) não: a rodada para na hora e nada é gravado. Desfazer serve para a parcial como para qualquer outra.
- **Logos:** o coletor só busca caminhos da própria fonte, sem seguir desvio, com até 3 MB e 25 milhões de pontos, e converte tudo para WebP (o SVG também: ele
  nunca é guardado). O servidor confere de novo. Cada uma é pedida outra vez quando o caminho muda, ou uma vez por semana com a marca da fonte (304 = não baixa).
  Um SVG com imagem embutida ou comprimido é recusado. Uma que falha não para nada (a anterior do time continua), e desfazer uma gravação de partidas não mexe nas logos.
- As guardadas no formato antigo aparecem na lista e são relidas sozinhas, uma vez, para ganhar os números dos times.

### Stats agregados (r6tv.online)

Estatísticas de mapas, times, jogadores e operadores vindas de r6tv.online (winrates, picks, bans, performance). O coletor (`ferramentas/scraper/`) roda no GitHub Actions, processa os JSON públicos da fonte e manda para o site.

| Rota | Corpo | Resposta | Erros |
|------|-------|----------|-------|
| `GET /api/stats` | | o JSON processado (tipos em `shared/stats.ts`), com `Content-Encoding: gzip`, `ETag`, `X-Recebida-Em` e `X-Conferida-Em`; para administradores também `X-Aviso` (`pausada`, `recusada` ou `atrasada`) | `sem_dados` se nunca chegou, `nao_existe` para quem não vê a tela |
| `GET /api/admin/stats` | | `{atual, aviso, recusa, pausa, anteriores, chave}` | |
| `POST /api/admin/stats/:id/voltar` | | o mesmo do `GET`; põe uma versão anterior no ar e **pausa** a coleta | `estado_errado` se ela não existe mais |
| `POST /api/admin/stats/retomar` | | o mesmo do `GET` | |
| `POST /api/admin/stats/chave` | | `{chave}`, uma vez só | |

- A aba escondida (`stats.times`, `stats.bombsites`, `stats.jogadores`, `stats.operadores`) não sai do servidor, e o `ETag` muda junto. Os nomes e as logos dos times ficam: são o filtro das outras abas.

**O coletor de stats** manda por `/api/envio/stats` (gzip do JSON processado, assinado com a chave dele): `{situacao, tamanho}`. Os mesmos dados repetidos recebem `sem_mudanca` sem gravar de novo (a hora da coleta não conta), e com a coleta pausada a resposta é `pausada`.
São recusados, e o que está no ar continua: `formato` (falta algo que a tela percorre), `vazia` e `muito_menor` (mais de 10% a menos que antes em mapas, eventos, times, jogadores, operadores, bombs ou rounds; `aceitar_queda: true` no JSON
deixa passar). As 5 últimas versões ficam guardadas. Sem coleta há mais de 49 horas, o site avisa o administrador.

O time de um jogador é o do evento mais recente, pela `ORDEM_DOS_EVENTOS` de `ferramentas/scraper/parser.py`: **evento novo entra nela, no lugar em que aconteceu na temporada**. A ordem da própria fonte não serve, porque lista por último o Six Invitational, que abre a temporada.

### A agenda

Os eventos do time, que o script da planilha lê no Google Agenda (`shared/agenda.ts`). O site só mostra.

- Evento com hora é `{titulo, inicio, fim}`, em milissegundos: cada pessoa vê a hora do aparelho dela. Evento de dia inteiro é
  `{titulo, de, ate}`, em `AAAA-MM-DD`, com o último dia incluído: é o mesmo dia para todo mundo. `ehDeDiaInteiro(e)` separa os dois.
- **O dia de quem olha sai de `eventosDoDia(eventos, dia)`**, já na ordem: os de dia inteiro primeiro. Não faça a conta na tela: um
  evento pode atravessar a meia-noite, e há dias de 23 e de 25 horas. No que atravessa, `inicio` ou `fim` é de outro dia.
- `titulo` vem numa linha só, com até `MAXIMO_DO_TITULO` letras, e pode ser `''`: a tela diz "Busy" (Ocupado).
- `de` e `ate` são o primeiro e o último dia que o script leu. Lista vazia num dia entre eles = nada marcado; fora deles, ou com
  `agenda: null`, não dá para saber: não diga que o dia está livre.
- `recebidaEm` anda a cada mudança e, sem mudança, a cada 6 horas mais ou menos. Passou de um dia, a agenda parou de chegar.
- A Home pede ao abrir, a cada 2 minutos com a aba à vista e ao voltar a ela. `agendaAte`, de `GET /api/dados/situacao`, diz antes se há
  agenda, para o quadro não aparecer e sumir. Ela não muda a `versao` dos dados. O texto é de fora do site: nunca entra como HTML.

### As logos dos times

As que vêm com o site são arquivos (`telas/public/times`); as enviadas em People ficam no banco e ganham delas. `<chave>` é o time:
`chaveDoTime(nome)`, de `shared/times.ts`, a mesma regra dos dois lados (maiúscula, espaço, sigla e apelido). A imagem vem dentro da
resposta, como `data:`: não há endereço por imagem, nada fica no cache do navegador, e a lista toda vai num pedido só (no máximo 1,5 MB
de imagens somadas; uma costuma ter 6 KB). No modo sem imagem enviada fica a do site; se o time não tem uma, a
enviada vale para os dois. Quem escolhe é `logoCompleta` (`times.ts`).

- **Quem não pode saber o adversário não descobre por aqui**: Player e Staff só recebem as logos dos times que estão nas colunas de nome
  que `GET /api/dados` manda para eles, e a do principal quando a coluna tem o time de base ("Araras AC" usa a
  logo de "Araras"). Time adicionado à mão que ainda não está na planilha só o administrador recebe.
- `versao` só depende das que a conta vê ('' = nenhuma) e vem também em `logos`, de `GET /api/dados/situacao`: se for outra, a tela pede a
  lista de novo. Muda a cada imagem salva, mesmo igual à de antes, e a cada nome trocado.

**O nome que o site mostra** vem na mesma resposta, em `nomes: {<chave>: "For Fun"}` (sem nenhum trocado, o campo não vem). O
administrador troca em People; a planilha não muda, e o nome dela continua sendo o de tudo por dentro: contas, filtros, endereços
(`?nome=Packer`), logos. Ele fica em `nomes_dos_times`, que a remessa da planilha nunca toca.

- **Todo lugar que escreve o nome de um time usa `getTeamDisplayName`** (`shared/times.ts`; nas telas, `useTeamDisplayName`), e a busca
  acha pelos dois. `testes/nome-cru.test.ts` reclama de quem escreve `.adversario` direto numa tela; o que chega em
  outra variável, quem pega é o teste do navegador (`e2e/logos.spec.cjs`).
- Player e Staff só recebem o nome dos times que estão nos dados deles; o do principal não vai por causa do time de base.
- O site não deixa dar a um time o nome de outro: `nome_de_outro_time`, com `time` dizendo de qual. Vale o nome da planilha, qualquer apelido de
  `NOMES_DOS_TIMES` e o que já foi dado a outro, sem olhar maiúscula, espaço nem ponto. Se depois a
  planilha trouxer um time com um nome já dado, os dois aparecem iguais e People avisa. Numa lista de escolher, dois iguais levam o nome da
  planilha junto (`nomesParaEscolher`).

## Administrador (os outros recebem `403 so_administrador`)

| Rota | Corpo | Certo |
| --- | --- | --- |
| `GET /api/admin/usuarios` | | `{usuarios: [...]}`, quem espera vem primeiro |
| `POST /api/admin/usuarios/:id/:acao` | | `{ok}` |
| `POST /api/admin/usuarios/:id/jogador` | `{jogador}` (1 a 60 letras) | `{ok}`: liga a conta a um jogador |
| `POST /api/admin/usuarios/:id/link-de-senha` | | `201 {caminho, expiraEm}` |
| `POST /api/admin/pedidos/apagar` | | `{ok, apagados}`: apaga todos os que esperam e zera o limite de cadastros do dia |
| `GET /api/admin/registro?antes=<id>` | | `{eventos, proximo}`, 100 por vez, do mais novo ao mais velho; um ano, até 1000 eventos de goals, 1000 de logos e 5000 dos outros, para um não empurrar o outro para fora |
| `GET /api/admin/visao` | | `{escondidos: {player, staff}}`: o que cada função não vê |
| `POST /api/admin/visao/esconder` | `{papel, item}` | o mesmo de `GET /api/admin/visao`, já com a mudança |
| `POST /api/admin/visao/mostrar` | `{papel, item}` | o mesmo |
| `GET /api/admin/times` | | `{times: [{chave, nome, nosDados, adicionado}]}`: os da planilha, os escritos à mão e os que só têm a logo ou o nome guardado (os dois `false`: o nome mudou na planilha) |
| `POST /api/admin/times` | `{nome}` (até 40 letras) | `201 {chave}`; o que já existe, com qualquer jeito de escrever, só devolve a chave. Erros: `logos_cheias` (100 à mão), `nome_de_outro_time` |
| `POST /api/admin/times/:chave/nome` | `{nome}` (até 40 letras) | `{ok}`: o nome que o site mostra; o mesmo da planilha apaga o que havia. Erro: `nome_de_outro_time` |
| `POST /api/admin/times/:chave/nome/tirar` | | `{ok}`: volta ao da planilha |
| `POST /api/admin/times/:chave/logo/:modo` | os bytes da imagem (`application/octet-stream`); `modo`: `claro` ou `escuro` | `{ok}`. Erros: `imagem_invalida`, `grande_demais` (64 KB), `logos_cheias` (1,5 MB somados) |
| `POST /api/admin/times/:chave/logo/:modo/tirar` | | `{ok}` |
| `POST /api/admin/times/:chave/passar` | `{para, nome?, fica?}` (a chave de outro time, sem logo enviada; `nome`: `trocar`, com `fica` = o nome que vai sair, ou `manter`) | `{ok}`: o time mudou de nome na planilha, e a logo e o nome exibido vão junto. Erros: `ja_tem_nome` (os dois têm um e falta dizer qual fica, ou ele mudou enquanto isso), `nome_de_outro_time` (o nome que iria junto agora é de um time da planilha: restaurar antes) |
| `POST /api/admin/times/:chave/apagar` | | `{ok}`: só o que não está na planilha; as logos e o nome exibido dele saem também |
| `GET /api/admin/dados` | | `{atual, segurada, descartada, anteriores, conferidaEm, ultimaRecusa, chave}` |
| `POST /api/admin/dados/chave` | | `201 {chave, criadaEm}` |
| `POST /api/admin/dados/:id/usar` | | `{ok}`: a segurada passa a valer |
| `POST /api/admin/dados/:id/descartar` | | `{ok}`: a segurada é jogada fora; `descartada` fica `true` enquanto a planilha continuar com ela |
| `POST /api/admin/dados/:id/voltar` | | `{ok}`: volta para uma das anteriores, até a planilha mudar de novo |

| Ação | Quem pode receber | O que faz |
| --- | --- | --- |
| `aceitar` | esperando, recusado | passa a ver os dados |
| `recusar` | esperando | não entra; o pedido fica guardado e dá para aceitar depois |
| `bloquear` | aceito | cai na hora e não entra mais |
| `desbloquear` | bloqueado | volta a entrar, com a mesma senha |
| `remover` | qualquer um | cai na hora e a conta é apagada (pode se cadastrar de novo) |
| `admin` | aceito | vira administrador |
| `staff` / `player` | qualquer um | muda o tipo de conta; administrador deixa de ser, e quem vira staff deixa de estar ligado a um jogador |
| `desconectar` | aceito | cai de todos os aparelhos, mas pode entrar de novo |
| `sem-jogador` | qualquer um | tira o jogador ligado à conta |

- `usuarios[].jogador` é o jogador ligado (ou `null`). A lista para escolher sai dos dados (`dados.jogadores[].nome`): o
  servidor não lê a planilha e aceita qualquer nome de 1 a 60 letras. Ligar e desligar entram no registro.
- `bloquear`, `remover` e deixar de ser administrador também desligam o que a pessoa criou como administrador: os links de senha nova que
  gerou e as senhas da planilha, das partidas oficiais e dos stats, se foi ela quem gerou (`usuarios[].fezAChave`, `fezAChaveDasPartidas` e `fezAChaveDosStats`: avise na confirmação).
- `recusar` apaga o link de senha da pessoa.
- Situação errada para a ação (outra pessoa já resolveu): `409 estado_errado` → recarregar a lista.
- **Dono**: o primeiro administrador (`usuarios[].dono: true`, um só). `bloquear`, `remover`, `staff`, `player` e `desconectar`
  nele respondem `403 dono` para qualquer pessoa, inclusive outro administrador e ele mesmo; `link-de-senha` nele só ele
  mesmo gera. Como o dono é sempre um administrador aceito, o site nunca fica sem quem mande. Ligar a um jogador pode.
  A tela esconde esses botões na linha dele.
- Peça confirmação em `bloquear`, `remover`, `admin`, deixar de ser administrador, `desconectar`, `chave`, `usar` e `voltar`.
- Link de senha: mostre `location.origin + caminho` com um botão de copiar. **Aparece uma vez só**, vale um dia e uma vez.
- `chave` é a senha da planilha: **aparece uma vez só**. Gerar outra desliga a anterior; se `chave.existe`, avise antes.
- `segurada`: chegou uma remessa muito menor que a que está no ar (mais de 20% a menos). O site segue com a boa. Mostre os
  `avisos` (`antes` e `agora`) e os dois botões: usar mesmo assim, ou descartar.
  - Só conta a linha com as colunas-chave escritas (`colunasChave`, em `shared/colunas.ts`), e as células só dessas linhas. Se só somem linhas repetidas igualzinhas (a tabela tinha
    sido colada duas vezes), não é perda.
  - A cada contato da planilha a segurada é conferida de novo: acabou o motivo, entra sozinha (`dados_entraram_sozinhos` no
    registro); a planilha voltou a ter o que está no ar, a segurada some.
- **Imagem de logo**: WebP ou PNG parado, até 144 x 108, conferido pelos bytes (`servidor/imagem.ts`). O navegador é que abre o arquivo
  escolhido (PNG, JPG, WebP ou SVG), apara, encolhe e converte; SVG nunca chega ao servidor.
- Os eventos das logos (`trocou_logo` e os outros) ficam na tabela `registro_a_parte`: a tela de versões anteriores a isto quebra com um
  tipo que não conhece, e assim dá para voltar o site sem perder People. `GET /api/admin/registro` junta as duas.
- `ultimaRecusa` diz por que a planilha não conseguiu mandar (por exemplo, `coluna_faltando` com `tabela` e `colunas`).

### O que cada função vê

`papel` é `player` ou `staff` (o administrador vê sempre tudo) e `item` é uma tela (`jogadores`) ou um quadrado (`mapas.bans`). A
lista é a de `shared/visao.ts`: cada quadrado diz ali quais partes da planilha usa. Vale na hora, e uma tela com todos os quadrados
escondidos também some.

O que está escondido não sai do servidor: em `GET /api/dados`, as colunas que nenhum quadrado à vista usa vêm em branco
(`shared/corte.ts`). As linhas e os títulos ficam no lugar. A versão (`ETag`) muda junto, então a cópia que o navegador tinha não
serve mais. Quadrado novo: pôr em `QUADRADOS` com tudo o que ele usa; se faltar algo, ele aparece vazio para quem não vê o resto.

Os goals (`goals.*` e `inicio.goals`), a agenda (`inicio.agenda`) as partidas oficiais (`partidas.*`) e os stats agregados (`stats.*`) não vêm da planilha: não usam parte nenhuma, e quem só vê isso não
recebe nem a lista de scrims.

## O envio da planilha (só o script do Google usa)

`POST /api/envio/conferir` com `{"versao": "<sha256 do JSON>"}` responde `{precisa, situacao}`. Se `precisa`, vem
`POST /api/envio` com a remessa em gzip, que responde `{situacao: "gravada" | "sem_mudanca", linhas}`. Os dois são assinados:

```
texto      = "site-v1\n" + caminho + "\n" + hora + "\n" + numero + "\n" + sha256hex(corpo)
X-Site-Hora: <milissegundos>   X-Site-Numero: <16 a 64 letras, usado uma vez só>
X-Site-Assinatura: hmacSha256hex(chave, texto)        Content-Type: application/octet-stream
```

A hora pode estar até 10 minutos fora. Limites: 3 MB comprimidos, 20 MB abertos. Erros: `assinatura` e `data_fora` (401),
`repetida`, `velha` e `muito_menor` (409), `grande_demais` (413), `formato`, `coluna_faltando` e `vazia` (422). Em
qualquer erro, o que estava no ar continua no ar.

`POST /api/envio/agenda`, assinado igual, traz a agenda em JSON sem gzip, até 200 KB:
`{"formato": 1, "de": "AAAA-MM-DD", "ate": "AAAA-MM-DD", "eventos": [...]}`, com os eventos da parte "A agenda" (até
`MAXIMO_DE_EVENTOS`). Responde `{situacao: "gravada" | "sem_mudanca", eventos: <quantos>}`. Só a última fica guardada. Campo que
sobra também é `formato`: o que não foi combinado (convidados, lugar, descrição) não entra. Erros: `assinatura`, `data_fora`,
`repetida`, `velha`, `grande_demais` e `formato`. Não mexe na `conferidaEm` dos dados nem entra no registro.

## Regras de segurança que a tela precisa respeitar

- O site montado tem uma política (CSP) que **barra** script e estilo dentro do HTML, `style="..."` escrito no HTML, `eval`,
  e imagem, fonte ou pedido para fora. `style={{...}}` do React funciona. Imagens de operador e de mapa: arquivos do próprio
  site. Se um dia precisar de outro endereço (miniatura de vídeo, por exemplo), ele entra pelo nome em `telas/public/_headers`.
- **O `npm run dev` não aplica essa política.** Antes de dar uma tela por pronta, confira com `npm run previa`
  (http://127.0.0.1:8787), com o console do navegador aberto.

## Gente e dados inventados para testar

`npm run dev` cria tudo. Senha de todos: `girafa azul 42 nuvens`. Usuários: `chefe` e `vice` (administradores), `ana`
(aceita), `espera` e `espera2` (esperando), `bloqueada`, `recusado`. `npm run dev -- --do-zero` recomeça.
