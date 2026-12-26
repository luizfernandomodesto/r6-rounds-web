# Colocar o site no ar

Faça uma vez só. Leva uns 30 minutos. Só você pode fazer estes passos (são contas e senhas suas). Nada aqui foi feito
ainda.

Guarde as senhas num gerenciador de senhas (o do celular ou do navegador serve). Nunca mande senha por mensagem.

## Antes de começar

O código do site já está no seu GitHub, no repositório `r6-rounds-web`. Ele é aberto, e tudo bem: ali só tem código e
dados inventados. Os dados do time vão da planilha direto para o site, e só entra quem você aceitar.

## 1. Conta na Cloudflare (onde o site vai ficar)

1. Crie uma conta grátis em https://dash.cloudflare.com/sign-up (não pede cartão).
2. Entre em **My Profile > Authentication** e **ligue a verificação em duas etapas**. Quem entra nessa conta manda no
   site.

## 2. Publicar o site

1. No painel da Cloudflare, abra **Workers & Pages** > **Create application** > **GitHub**.
2. Quando o GitHub perguntar o que a Cloudflare pode ver, marque **Only select repositories** e escolha **só o
   `r6-rounds-web`**.
3. Escolha o `r6-rounds-web` na lista e confira os campos:
   - **Nome do projeto** (Project name ou Worker name), se aparecer: `site-dos-treinos`. Tem que ser exatamente este,
     senão a publicação falha.
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy` (já vem assim)
4. Clique em **Save and Deploy** e espere terminar (alguns minutos).
5. Anote o endereço do site (termina em `.workers.dev`). Ele só funciona de verdade depois do passo 3.

Os nomes dos botões da Cloudflare mudam de vez em quando. Se algum não bater, procure o mais parecido.

## 3. As duas senhas do servidor

Em **Workers & Pages**, abra o `site-dos-treinos`: **Settings > Variables and Secrets > Add**. Escolha o tipo **Secret** e crie, uma de cada
vez:

| Nome | O que colocar |
| --- | --- |
| `SEGREDO` | Um texto sorteado com 40 letras ou mais (o gerador do gerenciador de senhas serve). Guarde uma cópia. **Nunca troque depois:** todas as senhas do site parariam de funcionar. |
| `CODIGO_INSTALACAO` | Outro texto sorteado, com 20 letras ou mais. Você usa só no próximo passo. |

Clique em **Deploy** para as senhas valerem.

## 4. Criar o seu acesso de administrador

1. Abra o endereço do site.
2. O site abre em inglês. Para ver em português, toque em **PT** no canto.
3. Aparece **Primeiro administrador**. Digite o código de instalação, seu nome, um usuário e uma senha forte.

Se aparecer um erro com o número **1102** neste passo, o plano grátis não aguentou a conta da senha. Me avise. A saída
mais simples é o plano pago da Cloudflare (US$ 5 por mês).

## 5. Ligar a planilha

1. No site: **Pessoas > Dados da planilha > Gerar senha nova**. Copie a senha (ela aparece uma vez só).
2. No GitHub, abra o arquivo `google/site.gs` e use o botão **Copy raw file** (copiar o arquivo).
3. Na planilha oficial: **Extensões > Apps Script**.
   - Se já houver código ali, **não apague nada**. Clique no **+** ao lado de **Arquivos**, escolha **Script**, dê o nome
     `site` e cole.
   - Se o código que já estava lá tiver uma linha que começa com `function onOpen`, apague o bloco `onOpen` do arquivo
     novo e escreva `siteMenu_();` dentro do `onOpen` antigo. Se não tiver certeza, me mande uma foto da tela (sem senha
     aparecendo).
4. Salve, feche a planilha e abra de novo. Aparece o menu **Site**.
5. **Site > Atualizar agora**. O Google pede permissão. Como o script é seu e não passou pela loja do Google, aparece
   "o Google não verificou este app": clique em **Avançado** e continue. Ele pede para ver e editar **esta** planilha
   (o Google não tem permissão "só ler"), ver e editar as suas agendas, falar com o site, mostrar o menu e rodar de tempos
   em tempos. O script não escreve nada na planilha nem na agenda: dela, só lê a que se chama "100T R6". Se aparecerem
   caixinhas para marcar, marque todas.
6. Cole o endereço do site e a senha da planilha. O aviso do fim diz quantos eventos achou na agenda. Se disser que não
   achou, veja se o nome dela no Google Agenda é mesmo "100T R6".
7. **Site > Ligar/Desligar atualização automática**. Daí em diante os dados vão sozinhos a cada 10 minutos, só quando
   algo muda.

## 6. Conferir se deu certo

1. No site, abra **Início** (Home). Os números devem ser os mesmos dos painéis da planilha.
2. Confira dois ou três números (winrate, ataque, defesa) com a planilha, sem nenhum filtro.
3. Abra um round em **Rounds** e toque em **Ver round**: o vídeo tem que abrir no ponto certo.

Se algum número não bater, me diga qual, em qual tela e com quais filtros.

## 7. Chamar os jogadores

1. Mande para cada um o endereço do site.
2. Cada um toca em **Pedir acesso** (ou **Request access**) e cria usuário e senha.
3. Em **Pessoas**, você toca em **Aceitar**. Sem isso, a pessoa não vê nada.
4. Em **Pessoas**, ligue cada conta ao **Jogador** dela: assim a tela **Jogadores** (Players) já abre nele.

Para tirar alguém: **Pessoas > Remover**. A pessoa perde o acesso na hora.

## Depois

O que fazer se alguém esquecer a senha, se a planilha parar de mandar e outros problemas: veja a parte "No dia a dia"
do [README](README.md).
