# Site dos treinos

Mostra os números dos treinos para quem você aceitar. **A planilha continua sendo o banco de dados dos treinos:** o site só lê.
Ninguém escreve na planilha por aqui, e o site nem sabe o endereço dela.

Só os **Goals** são escritos no site, por qualquer pessoa aceita: o que se pede ao time ou a um jogador, com prazo, progresso e uma
imagem, um vídeo ou um PDF. O marcado como privado só aparece para Staff, administradores, o próprio jogador e quem criou. Eles ficam guardados no próprio site e não vão para a planilha.

- Cada pessoa cria usuário e senha e fica esperando. **Só vê alguma coisa depois que você aceita.**
- Você aceita, recusa, bloqueia e remove. Quem você remove perde o acesso na hora, mesmo com o site aberto.
- A planilha manda os dados a cada 10 minutos, só quando algo mudou.
- Junto vai a **agenda do time**, a que se chama "100T R6" no seu Google Agenda: só o nome, o começo e o fim de cada evento, de ontem até
  daqui a 15 dias. O site só mostra; quem marca e desmarca é você, no Google.

## Colocar no ar (uma vez só, uns 20 minutos)

O passo a passo para quem não programa está em [COLOCAR_NO_AR.md](COLOCAR_NO_AR.md).

Você vai precisar de uma conta grátis na [Cloudflare](https://dash.cloudflare.com/sign-up), sem cartão. **Ligue a verificação
em duas etapas nela**: quem entra nessa conta manda no site.

**1. Publicar**

1. Na Cloudflare, abra **Workers & Pages** e escolha criar a partir de um repositório do GitHub.
2. O GitHub pergunta o que a Cloudflare pode ver: marque **Only select repositories** e escolha só o deste site.
3. Preencha: nome **`site-dos-treinos`** (tem que ser este), build command **`npm run build`**, deploy command
   **`npx wrangler deploy`**. Confirme e espere terminar.

**2. As duas senhas do servidor**

No site que acabou de aparecer: **Settings > Variables and Secrets > Add**, tipo **Secret**, uma de cada vez:

| Nome | O que colocar |
| --- | --- |
| `SEGREDO` | Um texto sorteado de 40 letras ou mais (o gerador de um guardador de senhas serve). Guarde uma cópia. **Nunca troque:** todo mundo perderia a senha. |
| `CODIGO_INSTALACAO` | Outro texto sorteado, de 12 letras ou mais. Você usa no próximo passo. |

**3. Virar administrador**

Abra o endereço do site (termina em `.workers.dev`). Ele pede o código de instalação, seu nome, usuário e senha. O código
vale uma vez só.

**4. Ligar a planilha**

1. No site: **People > Sheet data > Create new key** (em português: Pessoas > Dados da planilha > Gerar senha nova).
   Copie: ela aparece uma vez só.
2. Na planilha: **Extensões > Apps Script**. Se já houver código ali, crie um arquivo novo no **+**, com o nome
   `site`. Cole o conteúdo de [`google/site.gs`](google/site.gs) e salve.
   (Se o código que já estava lá tiver um `function onOpen`, apague o `onOpen` do arquivo novo e escreva `siteMenu_();`
   dentro do antigo.)
3. Feche e abra a planilha. Aparece o menu **Site**. Clique em **Atualizar agora**.
4. O Google pede permissão. Como o script é seu e não passou pela loja deles, ele avisa que "não foi verificado": clique em
   **Avançado** e continue. As permissões são: esta planilha (nenhuma outra), o Google Agenda, falar com um endereço de fora,
   mostrar o menu e rodar de tempos em tempos. Se aparecerem caixinhas para marcar, marque todas.
5. Cole o endereço do site e a senha da planilha. No fim, o aviso diz também o que houve com a agenda.
6. Deu certo? **Site > Ligar/Desligar atualização automática**.

O Google não oferece uma permissão de "só ler esta planilha", por isso a tela dele fala em ver e editar. O script não tem
nenhum comando de escrever, e um teste quebra se alguém colocar um.

Com a agenda é parecido. O texto do Google é largo, algo como ver, editar, compartilhar e até apagar **todas** as suas agendas. É o que ele pede
de qualquer script colado que use o Google Agenda; para pedir só leitura, seria preciso mexer no arquivo de configuração do projeto, que
os seus outros scripts também usam. O que o código faz é menos: procura a agenda "100T R6" pelo nome e lê o nome, o começo e o fim de
cada evento. Ele não abre as outras agendas, não muda nada, e a descrição, o lugar, os convidados e os links não saem da sua conta. Um
teste quebra se alguém colocar um comando a mais. A agenda tem outro nome? Troque em `nome: '100T R6'`, no começo do código.

## No dia a dia

| Aconteceu | O que fazer |
| --- | --- |
| Alguém esqueceu a senha | Na lista de usuários, gere um link de senha nova e mande para a pessoa. Vale um dia e uma vez. |
| **Você** esqueceu a senha | Na Cloudflare, troque `CODIGO_INSTALACAO` por outro texto. Abra o site em `/instalar` e use o código novo com o seu mesmo usuário. |
| O site diz que segurou uma remessa | A planilha veio com muito menos dados que antes. Se foi de propósito, clique em usar. Se não, descarte e veja o que sumiu. |
| O site diz que a planilha está sem envio | Na planilha, **Site > Situação** diz o que aconteceu na última vez, se está em pausa ou se o Google parou de chamar o script. **Site > Atualizar agora** manda na hora. |
| A Situação diz que a leitura está demorando | O Google está lento. A planilha passa a mandar com menos frequência (uns 50 minutos entre uma vez e outra, no máximo) e volta sozinha ao normal. Se uma leitura falhar nessa hora, o site pode avisar por uns minutos que está sem envio. |
| A Situação diz que o Google parou de chamar o script | O Google dá 90 minutos por dia para todos os scripts da sua conta. Com ele lento o dia inteiro, podem acabar: a planilha volta sozinha em até 24 horas, e **Site > Atualizar agora** funciona assim mesmo. |
| A Situação diz que a leitura não terminou | O Google corta o script aos 6 minutos (ou alguém cancelou). A planilha tenta de novo sozinha. O Google pode mandar um e-mail com "Exceeded maximum execution time": se foi uma vez ou outra, não precisa fazer nada. |
| Saiu uma versão nova do `google/site.gs` | Siga [Trocar o código da planilha](#trocar-o-código-da-planilha), logo abaixo. |
| A agenda não aparece ou está velha | **Site > Situação** diz o que houve. "Falta autorizar": use **Atualizar agora** e aceite a permissão. "Não achei uma chamada": o nome no Google Agenda tem que ser igual ao do código. Erro na leitura da agenda não para os treinos; a falta da permissão pode parar a atualização automática. |
| Mudou o título de uma coluna | O site avisa qual não achou e continua com os dados de antes. |
| O site diz que o espaço dos anexos encheu | Os anexos dos goals somam até 4 GB. Apague goals antigos com vídeo: o espaço volta na hora. |
| A senha da planilha vazou | Gere outra no site e digite na planilha (**Site > Endereço e senha do site**). A antiga para na hora. |
| Encheram a fila com pedidos falsos | **People > Delete all requests**: apaga quem está esperando e reabre os cadastros do dia. |
| Removeu ou rebaixou um administrador | Se a senha da planilha foi gerada por ele, ela para sozinha: gere outra e cole na planilha. |
| "Muitas tentativas" ao entrar, sem ser você errando | Alguém está chutando a senha do seu usuário: entre pelo celular ou computador de sempre (ele não é travado por isso) ou espere uma hora. |

A senha da planilha fica guardada na sua conta do Google, não no código: as outras pessoas que editam a planilha não a veem.

### Trocar o código da planilha

1. No GitHub, abra o arquivo [`google/site.gs`](google/site.gs) e clique em **Copy raw file** (copiar o arquivo).
2. Na planilha: **Extensões > Apps Script**. Na lista da esquerda, abra o arquivo do site (se você seguiu o passo a passo,
   ele se chama `site`). A segunda linha dele diz "Manda os dados desta planilha para o site dos treinos". Se não diz isso, é
   outro script: não mexa nele.
3. Apague tudo dentro desse arquivo e cole a versão nova. Não crie outro arquivo: com o código do site em dois, nenhum script
   do projeto funciona.
4. Algum **outro** arquivo da lista tem uma linha que começa com `function onOpen`? Então, no arquivo do site, apague o bloco
   `onOpen` (as três linhas, de `function onOpen() {` até a `}`). Com dois, o menu do outro script pode sumir. O outro tem que
   ter `siteMenu_();` dentro, que você pôs ao instalar.
5. Salve (Ctrl+S). Se apagou o arquivo errado, não salve: feche a página e abra de novo.
6. Volte para a planilha e use **Site > Atualizar agora**, logo depois de salvar. Deu certo se o aviso disser como ficaram os dados.

Não precisa digitar a senha de novo. Se a versão nova usa algo do Google que a antiga não usava, a janela de permissão aparece nesse
passo 6, uma vez: aceite como na primeira vez. **Não deixe para depois:** enquanto falta aceitar, o Google pode parar a atualização
automática. Uns 20 minutos depois, abra **Site > Situação**: a "Última vez" tem que ser recente. Se não for, desligue e ligue a
atualização automática.

**A versão com a agenda é um desses casos.** A permissão nova é a do Google Agenda ([o que ela diz e o que o código
faz](#colocar-no-ar-uma-vez-só-uns-20-minutos), no fim do passo 4). Publique o site antes de trocar o código; se trocar antes, a agenda
espera e vai sozinha depois.

## Partidas oficiais (sincronização automática)

A tela **Official Matches** (Partidas Oficiais) traz de um site de estatísticas as partidas dos campeonatos e times que você escolher, ou todas. Quem busca é o
GitHub, a cada 6 horas, sem o seu computador. Só entram as novas e as que mudaram. No começo só administradores veem a tela: para liberar, use
**Visibility**.

**Ligar (uma vez só)**

1. No site: **People > Official Matches**. Em **Selected**, escreva os campeonatos, os times (com o nome inteiro que a fonte usa) ou os dois; em **All Matches**, vêm todas, e só
   **Last Days** limita. Salve. Essa escolha fica só no banco do site: não aparece no GitHub.
2. Ali mesmo, **Create Sync Key**. Copie: ela aparece uma vez só.
3. No GitHub, neste repositório: **Settings > Secrets and variables > Actions > New repository secret**. Crie três:

| Secret | O que colocar |
| --- | --- |
| `PARTIDAS_FONTE` | O endereço do site de estatísticas, com `https://` e sem nada depois do domínio. Se ele abre com `www.`, escreva com `www.` |
| `PARTIDAS_SITE` | O endereço do seu site, do mesmo jeito |
| `PARTIDAS_CHAVE` | A chave do passo 2 |

4. No GitHub: **Actions > partidas > Run workflow**. Marque **ensaio** na primeira vez: ele confere tudo e não grava. Depois rode sem marcar.

**No dia a dia**

| O que você quer | Como |
| --- | --- |
| Conferir sem gravar (dry-run) | **Actions > partidas > Run workflow**, com **ensaio** marcado. O registro mostra quantas são novas, atualizadas, inalteradas e inválidas |
| Rodar agora | O mesmo, sem marcar nada |
| Ler tudo de novo | **People > Official Matches > Read All Again**. As próximas rodadas releem tudo, dentro do teto de páginas |
| Desfazer a última atualização | **Undo Last Update**, no mesmo quadro. O que mudou volta e a sincronização **fica pausada**, para o erro não entrar de novo. Para voltar: **Resume Sync** |
| Mudar de quanto em quanto tempo | O `cron` em `.github/workflows/partidas.yml` **e** o campo **Hours Between Syncs** no site, que só serve para avisar de atraso |
| Trazer todas | **People > Official Matches > All Matches**, com **Pages Per Sync** em 200. São uns 9 minutos a cada 200 partidas, e o resto fica para as próximas: para ir mais rápido, rode à mão mais vezes |
| O site diz que a sincronização foi parcial | A fonte parou de responder no meio. O que já tinha sido lido entrou, e a próxima rodada continua. Se não quiser o que entrou: **Undo Last Update** |
| O site diz que a sincronização falhou | O motivo está no aviso, e o que já estava no site não mudou. **Recusou o acesso** (401 ou 403): o coletor para e não insiste; fale com o dono da fonte. **Mudou de formato**: o coletor precisa de ajuste. **Bem menos dados**: se for virada de temporada, rode uma vez com **aceitar_queda** |
| O site diz que está atrasada | O GitHub desliga tarefas agendadas depois de 60 dias sem mudança no repositório. Ligue de novo em **Actions > partidas > Enable workflow** |
| Páginas da fonte vieram com defeito | Ficam de fora, são contadas no quadro e tentadas de novo na próxima. Passando de **10% das páginas da rodada (no mínimo 2)**, ela para sem gravar nada: a fonte deve ter mudado de jeito. Para trocar o limite por um número fixo, crie em **Variables** a `PARTIDAS_INVALIDAS_ACEITAS` |
| Um time aparece com as iniciais | A fonte não tem a logo dele, ou ela não deu para buscar: nesse caso o coletor tenta de novo no outro dia |
| Removeu o administrador que gerou a chave | Ela para de funcionar: gere outra e troque o Secret |

O registro do GitHub é público: ali só saem contagens e códigos HTTP, nunca nomes, endereços ou a chave.

**No computador:** copie `.env.example` para `.env` e preencha.

```bash
npm run partidas -- --dry-run              # confere sem gravar
npm run partidas -- --dry-run --detalhes   # mostra também o que leu (só funciona fora do GitHub)
npm run partidas                           # grava
```

## Stats agregados (coleta automática)

A tela **Stats** mostra os números do cenário inteiro (times, bombs, jogadores e operadores). O GitHub busca uma vez por dia e manda para o site. Player e Staff
veem a tela desde o começo: para esconder ela ou só uma aba, use **Visibility**.

**Ligar (uma vez só)**

1. No site: **People > Aggregated Stats > Create Stats Key**. Copie: ela aparece uma vez só.
2. No GitHub: **Settings > Secrets and variables > Actions**. Crie `STATS_SITE` (o endereço do **seu** site, com `https://`), `STATS_CHAVE` (a chave) e `TARGET_BASE_URL` (o endereço
   da fonte). Sem os dois primeiros, a rodada falha.
3. **Actions > Scraper > Run workflow**, no modo **coletar**.

| O que você quer | Como |
| --- | --- |
| Voltar atrás | **People > Aggregated Stats > Go Back To This Version**. A coleta **fica pausada**, para o erro não entrar de novo. Para voltar ao normal: **Resume Updates** |
| A última coleta foi recusada | O que estava no site não mudou. **Bem menos dados** e é virada de temporada: rode uma vez com **aceitar_queda** (ele também deixa passar um mapa que a fonte não tem mais). **Formato desconhecido**: o coletor precisa de ajuste |
| O site diz que está atrasada | Veja em **Actions > Scraper** se a rodada falhou. O GitHub também desliga tarefas agendadas depois de 60 dias sem mudança no repositório |
| Começou um evento novo | Ponha o nome em `ORDEM_DOS_EVENTOS`, em `ferramentas/scraper/parser.py`, no lugar em que ele aconteceu na temporada (o Six Invitational não precisa): é o que diz em que time cada jogador está hoje. Mapa novo entra em `MAP_SLUGS`, em `coletor.py` |
| Removeu o administrador que gerou a chave | Ela para de funcionar: gere outra e troque o Secret |

## Rodar no computador (para quem programa)

Precisa do Node 22.19 ou mais novo.

```bash
npm install
npm run dev        # site em http://localhost:5173, com gente e treinos inventados
npm run conferir   # tipos, estilo, testes e montagem: o mesmo que o GitHub confere
npm run previa     # o site montado, como vai para o ar, em http://127.0.0.1:8787
npm run e2e        # o caminho de uma pessoa no navegador, em tamanho de computador e de celular
npm run tudo       # os dois de cima num comando só
npm run fotos -- /tmp/fotos   # fotos das telas com dados inventados (numa pasta fora do repositório)
```

| Pasta | O que tem |
| --- | --- |
| `servidor/` | Contas, sessões, recebimento dos dados. `banco.ts` é o banco; `rotas.ts` lista as rotas |
| `shared/` | O que servidor e telas combinam. `shared/painel/` é o lugar das contas dos painéis |
| `telas/` | As telas. O visual e as regras de texto estão em [DESIGN.md](DESIGN.md) |
| `e2e/` | O percurso no navegador e o tirador de fotos (precisa do Playwright instalado no computador) |
| `google/site.gs` | O script da planilha |
| `ferramentas/` | Rodar tudo, inventar dados |
| `testes/` | Contra o servidor de verdade rodando na máquina |

Como as telas falam com o servidor: [CONTRATO.md](CONTRATO.md). **Nenhum dado da planilha entra neste repositório**, nem em
teste: os testes inventam times, jogadores e links.
