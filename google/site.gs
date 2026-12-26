/**
 * Manda os dados desta planilha para o site dos treinos, e a agenda do time também.
 *
 * Só LÊ a planilha: não muda nenhuma célula, nenhuma aba, nenhum filtro. O site não sabe o endereço da planilha e não tem
 * como entrar nela; é este script que leva os dados até lá, com uma senha própria.
 *
 * Da conta do Google, só LÊ a agenda com o nome escrito em "agenda", aqui embaixo, e nenhuma outra. Vão o nome, o começo e o
 * fim de cada evento; descrição, lugar, convidados e links não saem da conta.
 *
 * Como colar aqui e ligar: está no README do site, na parte "Ligar a planilha". Depois é só usar o menu "Site":
 *   Atualizar agora                        manda já
 *   Ligar/Desligar atualização automática  confere a cada 10 minutos e só manda quando algo mudou
 *   Endereço e senha do site...            a senha é digitada uma vez e fica guardada na sua conta, nunca neste código
 *   Situação                               quando foi a última vez, o que aconteceu, se está em pausa ou se o Google parou
 *
 * A linha de baixo é uma ordem para o Google: este script só pode mexer com ESTA planilha, nenhuma outra da conta. (Para a
 * agenda não existe ordem assim: a permissão que o Google pede vale para todas, e o código é que só lê uma.)
 * @OnlyCurrentDoc
 */
const SITE_ = {
  minutos: 10,             // de quanto em quanto tempo confere (o Google só aceita 1, 5, 10, 15 ou 30)
  pausaMaxima: 42,         // leitura demorando: a pausa, em minutos, nunca passa disto (a conta está em sitePausa_)
  folga: 10,               // gastou mais que isto além do que cabe no dia, em minutos: a pausa fica mais cuidadosa
  falhasParaAvisar: 3,     // falhou tantas vezes seguidas: aí o Google manda o e-mail de erro
  maximoDeLetras: 5000,    // o que o site aceita numa célula
  // Onde está cada tabela. "abas": o nome de hoje e os antigos. "titulos": como reconhecer a linha dos títulos (cada grupo
  // são os nomes que servem). "ate": até que linha e que coluna procurar por ela.
  tabelas: {
    mapas: {
      abas: ['(Scrim) Homepage'],
      titulos: [['day', 'dia', 'date'], ['team', 'time', 'teamname'], ['map', 'mapa']],
      ate: { linha: 200, coluna: 12 },   // a tabela fica embaixo dos painéis, que não vão para o site
    },
    rounds: {
      abas: ['Round Data', 'Dados das Taticas'],
      titulos: [['date', 'data'], ['map', 'mapa'], ['worl', 'wl']],
      ate: { linha: 10, coluna: 100 },
    },
    eventos: {
      abas: ['Kill Timings'],
      titulos: [['date'], ['player'], ['event']],
      ate: { linha: 10, coluna: 100 },
      podeFaltar: true,
    },
  },
  agenda: {
    nome: '100T R6',       // como ela se chama no Google Agenda
    dias: 15,              // manda de ontem até daqui a tantos dias
    repetir: 6,            // nada mudou: manda de novo a cada tantas horas, para o site saber que ela continua viva
    maximoDeEventos: 300,  // o que o site aceita
    maximoDeLetras: 120,   // o que o site aceita no nome de um evento
  },
};

// ---------------------------------------------------------------- o menu

/** O Google chama sozinho quando a planilha abre. (Se o projeto já tiver um onOpen, apague este e chame siteMenu_() no outro.) */
function onOpen() {
  siteMenu_();
}

function siteMenu_() {
  SpreadsheetApp.getUi().createMenu('Site')
    .addItem('Atualizar agora', 'siteAtualizarAgora')
    .addItem('Ligar/Desligar atualização automática', 'siteLigarOuDesligar')
    .addSeparator()
    .addItem('Endereço e senha do site...', 'siteConfigurar')
    .addItem('Situação', 'siteSituacao')
    .addToUi();
}

function siteAtualizarAgora() {
  if (!siteGuardado_('endereco') || !siteGuardado_('senha')) {
    if (!sitePerguntar_()) return;
  }
  const comeco = Date.now();
  SpreadsheetApp.getActive().toast('Lendo a planilha e falando com o site...', 'Site', 60);
  const r = siteMandar_();
  const agenda = r.ocupado ? '' : '\n\n' + siteAgenda_(comeco, true);
  SpreadsheetApp.getActive().toast(r.certo ? 'Pronto.' : 'Não deu certo.', 'Site', 3);
  siteDizer_(r.certo ? 'Site' : 'Não deu certo', r.mensagem + agenda);
  // no fim de tudo, porque encerra o script: o Google abre a janela da permissão que falta
  if (!r.ocupado && !sitePodeVerAgenda_()) ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);
}

function siteLigarOuDesligar() {
  const ligados = siteRelogios_();
  if (ligados.length) {
    ligados.forEach((g) => ScriptApp.deleteTrigger(g));
    siteDizer_('Atualização automática desligada', 'O site fica com os últimos dados que recebeu. Para mandar à mão, use "Atualizar agora".');
    return;
  }
  if ((!siteGuardado_('endereco') || !siteGuardado_('senha')) && !sitePerguntar_()) return;
  ScriptApp.newTrigger('siteAutomatico').timeBased().everyMinutes(SITE_.minutos).create();
  PropertiesService.getUserProperties().setProperty('site_ligada', String(Date.now()));
  siteDizer_('Atualização automática ligada',
    'A cada ' + SITE_.minutos + ' minutos a planilha confere se algo mudou e, se mudou, manda para o site. Pode fechar a planilha: continua funcionando.');
}

function siteConfigurar() {
  if (sitePerguntar_()) siteAtualizarAgora();
}

function siteSituacao() {
  siteInterrompida_();
  const u = siteUltima_();
  const ligada = siteRelogios_().length > 0;
  const linhas = [
    'Atualização automática: ' + (ligada ? 'ligada (a cada ' + SITE_.minutos + ' minutos)' : 'desligada'),
    'Endereço do site: ' + (siteGuardado_('endereco') || 'ainda não digitado'),
    'Senha do site: ' + (siteGuardado_('senha') ? 'guardada' : 'ainda não digitada'),
    '',
    u ? 'Última vez: ' + siteQuando_(u.quando) + '\n' + u.mensagem : 'Ainda não mandou nada.',
  ];
  // da que não terminou não dá para saber quanto demorou: o que está guardado é o máximo
  if (u && u.duracao < SITE_CORTE_) linhas.push('Demorou ' + Math.round(u.duracao / 1000) + ' segundos.');
  const pausa = sitePausa_();
  const comecou = Number(siteGuardado_('comecou'));
  if (comecou) {
    linhas.push('Está lendo a planilha agora, desde as ' + siteQuando_(comecou, 'HH:mm') + '.');
  } else if (ligada && pausa > Date.now()) {
    linhas.push('Próxima: depois das ' + siteQuando_(pausa, 'HH:mm') + ' (a leitura está demorando).');
  } else if (ligada && u && Date.now() - Math.max(u.quando, pausa, Number(siteGuardado_('ligada'))) > 25 * 60000) {
    linhas.push('O Google parou de chamar o script desde então. Os 90 minutos que ele dá por dia podem ter acabado: volta sozinho em até ' +
      '24 horas. Se não voltar, desligue e ligue de novo. Para mandar já, use "Atualizar agora".');
  }
  const a = siteAgendaGuardada_();
  linhas.push('', a.mensagem ? a.mensagem + '\nConferida em ' + siteQuando_(a.quando) + '.' : 'Agenda: ainda não foi lida. Use Atualizar agora.');
  siteDizer_('Situação', linhas.join('\n'));
}

// ---------------------------------------------------------------- sozinho, de tempos em tempos

/** Quem chama é o relógio do Google. Falha solta não incomoda; várias seguidas viram erro, e o Google avisa por e-mail. */
function siteAutomatico() {
  const comeco = Date.now();
  let falhas = siteInterrompida_();
  if (Date.now() >= sitePausa_()) {
    const r = siteMandar_();
    if (r.ocupado) return;
    falhas = r.falhas;
  }
  siteAgenda_(comeco, false); // também com a planilha em pausa: ela é rápida
  if (falhas >= SITE_.falhasParaAvisar) throw new Error('Site dos treinos: ' + siteUltima_().mensagem + ' (falhou ' + falhas + ' vezes seguidas)');
}

/**
 * Até que hora o relógio espera sem ler; 0 = não está em pausa. São 20 vezes a duração típica, contando do começo da última
 * leitura. Típica é a do meio das últimas 3: uma vez lenta sozinha não pausa nada, duas pausam. Depois de uma ou duas falhas
 * não há pausa: o site ficou sem notícia, e o certo é tentar já na passada seguinte.
 *
 * Por que pausar: o Google dá 90 minutos de relógio por dia para a conta toda, somando todos os scripts dela. O normal (144
 * leituras de uns 20 segundos) gasta 48. Lentas soltas não pausam, mas somam: uma de 340 segundos a cada 8 daria 144, e a
 * cada 3, 300. Por isso siteAnotar_ vai somando o gasto e descontando 60 minutos por dia: passou de 10 de sobra, a típica
 * vira a MAIOR das últimas 3. Assim as soltas gastam de 60 a 80 por dia (96 se for uma sim, uma não).
 * Por que o teto: 42 de pausa + 10 até o relógio passar + 6 de leitura = 58, e com 60 o site avisa que a planilha parou.
 * Se a leitura falhar logo depois da pausa, são mais 10 por falha: aí o site pode avisar por uns minutos.
 * O que não cabe nos 90: o dia inteiro lento. Com o teto são 29 leituras por dia: de 3 minutos dá 90, de 200 segundos 100,
 * todas cortadas uns 180, lenta e cortada alternadas uns 270. Aí o Google para o relógio até o dia seguinte, e a Situação
 * diz. Pausar mais faria o site avisar o dia inteiro.
 */
function sitePausa_() {
  const u = siteUltima_();
  if (!u || (u.falhas && u.falhas < SITE_.falhasParaAvisar)) return 0;
  const maiores = (u.duracoes || []).sort((a, b) => b - a);
  const tipica = maiores[u.gasto > SITE_.folga * 60000 ? 0 : 1] || 0;
  const pausa = Math.min(tipica * 20, SITE_.pausaMaxima * 60000);
  return pausa > SITE_.minutos * 60000 ? u.quando - u.duracao + pausa : 0;
}

const SITE_CORTE_ = 6 * 60000; // o Google corta o script aos 6 minutos

/**
 * O corte do Google não deixa anotar nada: só sobra a marca de que começou. (Se alguém cancela, também.) A marca vira falha
 * anotada quando tem mais de 7 minutos; mais nova que isso, pode ser uma leitura que ainda está andando. Quem está com a trava
 * na mão não precisa esperar: ninguém mais está lendo. Devolve como siteAnotar_.
 */
function siteInterrompida_(comTrava) {
  const comecou = Number(siteGuardado_('comecou'));
  if (!comecou || (!comTrava && Date.now() - comecou < SITE_CORTE_ + 60000)) return 0;
  return siteAnotar_({
    certo: false,
    mensagem: 'A leitura não terminou: o Google corta aos 6 minutos, ou alguém cancelou. O site fica com os últimos dados que recebeu. ' +
      'Com a atualização automática ligada, tenta de novo sozinho.',
    comeco: comecou,
    duracao: SITE_CORTE_,
  });
}

function siteRelogios_() {
  return ScriptApp.getProjectTriggers().filter((g) => g.getHandlerFunction() === 'siteAutomatico');
}

// ---------------------------------------------------------------- ler e mandar

/** Uma leitura de cada vez, já anotada. Devolve { certo, mensagem, falhas }. */
function siteMandar_() {
  const trava = LockService.getDocumentLock();
  if (!trava.tryLock(2000)) return { certo: false, ocupado: true, mensagem: 'A planilha já está falando com o site. Espere um minuto.' };
  try {
    const r = siteLerEMandar_();
    r.falhas = siteAnotar_(r); // antes de soltar a trava: assim, marca que a próxima encontrar é de uma que não terminou
    return r;
  } finally {
    trava.releaseLock();
  }
}

/** Lê, pergunta ao site se ele já tem isto e só manda se não tiver. Nunca dá erro: devolve { certo, mensagem }. */
function siteLerEMandar_() {
  const comeco = Date.now();
  try {
    siteInterrompida_(true);
    PropertiesService.getUserProperties().setProperty('site_comecou', String(comeco)); // siteAnotar_ apaga
    const remessa = siteLer_();
    const texto = JSON.stringify(remessa);
    const versao = siteHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8));

    const pergunta = Utilities.newBlob(JSON.stringify({ versao: versao })).getBytes();
    let resposta = sitePedir_('/api/envio/conferir', pergunta);
    if (resposta.codigo === 200 && !resposta.corpo.precisa) {
      return siteResultado_(comeco, resposta.corpo.situacao === 'atual', {
        atual: 'Nada mudou desde a última vez: o site já está com os dados de agora.',
        segurada: SITE_TEXTOS_.muito_menor,
        descartada: 'O administrador do site não quis usar estes dados. Quando algo mudar na planilha, eles são mandados de novo.',
      }[resposta.corpo.situacao] || 'O site não precisa destes dados.', resposta.corpo.situacao !== 'atual');
    }
    if (resposta.codigo === 200) resposta = sitePedir_('/api/envio', Utilities.gzip(Utilities.newBlob(texto, 'application/json')).getBytes());
    if (resposta.codigo === 200) {
      const n = resposta.corpo.linhas;
      return siteResultado_(comeco, true, 'O site está com os dados de agora: ' + siteNumero_(n.mapas) + ' mapas, ' +
        siteNumero_(n.rounds) + ' rounds e ' + siteNumero_(n.eventos) + ' linhas de Kill Timings.');
    }
    return siteResultado_(comeco, false, siteExplicar_(resposta), resposta.corpo.erro === 'muito_menor');
  } catch (erro) {
    return siteResultado_(comeco, false, erro && erro.site ? erro.message : 'Algo deu errado aqui no script: ' + (erro && erro.message ? erro.message : erro));
  }
}

/** "esperado": não está certo, mas também não é defeito (ninguém precisa receber e-mail de erro por isso). */
function siteResultado_(comeco, certo, mensagem, esperado) {
  return { certo: certo, mensagem: mensagem, esperado: !!esperado, comeco: comeco, duracao: Date.now() - comeco };
}

/** As três tabelas, como a planilha mostra. */
function siteLer_() {
  const abas = {};
  SpreadsheetApp.getActive().getSheets().forEach((aba) => { abas[siteTitulo_(aba.getName())] = aba; });
  const tabelas = {};
  Object.keys(SITE_.tabelas).forEach((nome) => {
    const onde = SITE_.tabelas[nome];
    const achada = onde.abas.map((a) => abas[siteTitulo_(a)]).filter((a) => a)[0];
    if (!achada && !onde.podeFaltar) throw siteErro_('Não achei a aba "' + onde.abas.join('" nem "') + '". Ela mudou de nome?');
    tabelas[nome] = achada ? siteTabela_(achada, onde) : { primeiraLinha: 1, linhas: [] };
  });
  return { formato: 1, tabelas: tabelas };
}

function siteTabela_(aba, onde) {
  const ultimaLinha = aba.getLastRow();
  const ultimaColuna = aba.getLastColumn();
  const vazia = { primeiraLinha: 1, linhas: [] };
  if (!ultimaLinha || !ultimaColuna) return vazia;

  const topo = aba.getRange(1, 1, Math.min(onde.ate.linha, ultimaLinha), Math.min(onde.ate.coluna, ultimaColuna)).getDisplayValues();
  const i = topo.findIndex((linha) => {
    const chaves = linha.map(siteTitulo_);
    return onde.titulos.every((nomes) => nomes.some((n) => chaves.indexOf(n) >= 0));
  });
  if (i < 0) {
    if (onde.podeFaltar) return vazia;
    throw siteErro_('Não achei a linha dos títulos na aba "' + aba.getName() + '". Algum título mudou?');
  }

  // só até o último título: as colunas de apoio que ficam depois, sem título, não vão
  const titulos = aba.getRange(i + 1, 1, 1, ultimaColuna).getDisplayValues()[0];
  let largura = titulos.length;
  while (largura > 0 && !titulos[largura - 1].trim()) largura--;
  const linhas = aba.getRange(i + 1, 1, ultimaLinha - i, largura).getDisplayValues();
  siteLinks_(aba, i + 1, linhas);

  const limpas = linhas.map(siteLinha_);
  while (limpas.length > 1 && !limpas[limpas.length - 1].length) limpas.pop();
  return { primeiraLinha: i + 1, linhas: limpas };
}

/** Tira o vazio do fim da linha. Linha em branco (ou só com caixinhas desmarcadas) vira []. */
function siteLinha_(linha) {
  let fim = 0;
  let temAlgo = false;
  const limpa = linha.map((valor, j) => {
    // endereço de planilha não sai daqui, esteja em que coluna estiver
    const v = /docs\.google\.com|drive\.google\.com|script\.google\.com/i.test(valor) ? '' : String(valor).slice(0, SITE_.maximoDeLetras);
    if (v !== '') fim = j + 1;
    if (v !== '' && v !== 'FALSE' && v !== 'FALSO') temAlgo = true;
    return v;
  });
  return temAlgo ? limpa.slice(0, fim) : [];
}

/** Onde a célula mostra "Link", põe o endereço que está por trás. Com dois links na mesma célula, vai o primeiro. */
function siteLinks_(aba, primeira, linhas) {
  linhas[0].forEach((titulo, j) => {
    if (!/(url|link)$/.test(siteTitulo_(titulo)) || linhas.length < 2) return;
    const falta = (linha) => linha[j] !== '' && !/^https:\/\//.test(linha[j]);
    if (!linhas.slice(1).some(falta)) return;
    const coluna = aba.getRange(primeira + 1, j + 1, linhas.length - 1, 1);
    const ricos = coluna.getRichTextValues();
    let formulas = null;
    linhas.slice(1).forEach((linha, k) => {
      if (!falta(linha)) return;
      // cada pergunta ao Google demora: os pedaços e as fórmulas só quando o link não está na célula inteira
      const rico = ricos[k][0];
      let url = rico && (rico.getLinkUrl() || rico.getRuns().map((p) => p.getLinkUrl()).filter((u) => u)[0]);
      if (!url) {
        formulas = formulas || coluna.getFormulas();
        url = (/^=\s*HYPERLINK\(\s*"([^"]+)"/i.exec(formulas[k][0]) || [])[1];
      }
      if (url && /^https:\/\/\S+$/.test(url)) linha[j] = url;
    });
  });
}

/** O título sem acento, espaço nem maiúscula: "W OR L" vira "worl". (A mesma conta de shared/colunas.ts.) */
function siteTitulo_(texto) {
  return String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// ---------------------------------------------------------------- a agenda do time

/**
 * Lê a agenda e, se ela mudou, manda. Devolve a frase que diz o que houve, a mesma que a Situação mostra depois.
 *
 * Nada daqui atrapalha a planilha: vem sempre depois das tabelas mandadas e anotadas, nunca dá erro, não conta como falha (a que vira
 * e-mail) e não mexe na pausa.
 */
function siteAgenda_(comeco, aMao) {
  try {
    // o Google corta aos 6 minutos: sem 2 de sobra, nem começa
    if (Date.now() - comeco > SITE_CORTE_ - 2 * 60000) return 'Agenda: fica para a próxima vez, porque a planilha demorou.';
    const trava = LockService.getDocumentLock();
    if (!trava.tryLock(2000)) return 'Agenda: a planilha já está falando com o site.';
    try {
      return siteAgendaComTrava_(aMao);
    } finally {
      trava.releaseLock();
    }
  } catch (erro) {
    return 'Agenda: não deu para ler agora.';
  }
}

/**
 * O relógio só lê de novo depois de 200 vezes o que a última demorou, ou 6 horas. O normal são 2 segundos, e aí é a cada passada. Com o
 * Google lento a agenda espera mais, e gasta no máximo uns 7 dos 90 minutos por dia, que são da planilha. À mão, lê na hora.
 */
function siteAgendaComTrava_(aMao) {
  const antes = siteAgendaGuardada_();
  const agora = Date.now();
  const espera = Math.min((antes.duracao || 0) * 200, SITE_.agenda.repetir * 60 * 60000);
  if (!aMao && agora < (antes.quando || 0) + espera) return antes.mensagem;
  const anotar = (mensagem, duracao, aceita) => {
    const r = Object.assign({}, antes, aceita, { quando: agora, duracao: duracao, mensagem: mensagem.slice(0, 1000) });
    PropertiesService.getUserProperties().setProperty('site_agenda', JSON.stringify(r));
    return r.mensagem;
  };
  anotar('Agenda: a leitura não terminou. Tenta de novo sozinha, mais tarde.', SITE_CORTE_); // se o Google cortar, é o que fica
  const r = siteLerEMandarAgenda_(antes, agora);
  return anotar(r.mensagem, Date.now() - agora, r.aceita);
}

/** Nunca dá erro: devolve { mensagem, aceita }. "aceita" só vem quando o site ficou com esta: qual foi (o resumo) e quando. */
function siteLerEMandarAgenda_(antes, agora) {
  const falta = 'Agenda: falta autorizar. Use Atualizar agora e aceite a permissão.';
  try {
    if (!sitePodeVerAgenda_()) return { mensagem: falta };
    const lida = siteLerAgenda_(agora);
    const mensagem = 'Agenda "' + SITE_.agenda.nome + '": ' + (lida.quantos || 'nenhum') + (lida.quantos > 1 ? ' eventos' : ' evento') +
      ' nos próximos ' + lida.dias + ' dias.';
    const texto = JSON.stringify({ formato: 1, de: lida.de, ate: lida.ate, eventos: lida.eventos });
    const versao = siteHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, texto, Utilities.Charset.UTF_8));
    if (versao === antes.versao && agora - antes.aceitaEm < SITE_.agenda.repetir * 60 * 60000) return { mensagem: mensagem };
    const resposta = sitePedir_('/api/envio/agenda', Utilities.newBlob(texto).getBytes());
    if (resposta.codigo === 200) return { mensagem: mensagem, aceita: { versao: versao, aceitaEm: agora } };
    // é assim que responde o site de antes da agenda
    const velho = resposta.corpo.erro === 'nao_existe' || resposta.corpo.erro === 'origem';
    return { mensagem: 'Agenda: ' + (velho ? 'o site ainda não tem essa parte. Quando ele for atualizado, ela vai sozinha.' : siteExplicar_(resposta)) };
  } catch (erro) {
    const motivo = String((erro && erro.message) || erro);
    if (erro && erro.site) return { mensagem: 'Agenda: ' + motivo };
    // o Google fala a língua da conta: "permission", "permissão", "authorization", "autorização"
    return { mensagem: /permiss|authoriz|autoriza/i.test(motivo) ? falta : 'Agenda: não deu para ler agora. O Google disse: ' + motivo };
  }
}

/**
 * O Google deixou este script ver a agenda? Perguntar não abre janela nenhuma. Usar a agenda sem poder derruba a passada inteira do
 * relógio, então a pergunta vem antes.
 */
function sitePodeVerAgenda_() {
  const tem = (escopos) => {
    try {
      const tudo = ScriptApp.AuthMode.FULL;
      const info = escopos ? ScriptApp.getAuthorizationInfo(tudo, escopos) : ScriptApp.getAuthorizationInfo(tudo);
      return info.getAuthorizationStatus() === ScriptApp.AuthorizationStatus.NOT_REQUIRED;
    } catch (erro) {
      return false; // este nome não é o da permissão que o Google deu a este projeto
    }
  };
  // primeiro todas as permissões do projeto; se falta alguma, pode ser a de outro script daqui: aí só a da agenda, pelos três nomes dela
  return tem() || ['https://www.googleapis.com/auth/calendar', 'https://www.google.com/calendar/feeds', 'https://www.googleapis.com/auth/calendar.readonly']
    .some((nome) => tem([nome]));
}

/** Devolve { de, ate, eventos } (o que vai para o site), quantos há de hoje em diante e em quantos dias. */
function siteLerAgenda_(agora) {
  const achadas = CalendarApp.getCalendarsByName(SITE_.agenda.nome);
  if (!achadas.length) throw siteErro_('não achei uma chamada "' + SITE_.agenda.nome + '" nesta conta do Google.');
  const agenda = achadas.filter((a) => a.isOwnedByMe())[0] || achadas[0]; // pode ser de outra pessoa, com o mesmo nome

  const DIA = 24 * 60 * 60000;
  const fuso = Session.getScriptTimeZone();
  const diaDe = (ms) => Utilities.formatDate(new Date(ms), fuso, 'yyyy-MM-dd');
  const somar = (dia, n) => new Date(Date.parse(dia + 'T12:00:00Z') + n * DIA).toISOString().slice(0, 10);
  const hoje = diaDe(agora);
  const de = somar(hoje, -1);
  // os dias inteiros em qualquer lugar do mundo: começam primeiro no fuso +14 e acabam por último no -12
  const lerAte = (ate) => agenda.getEvents(new Date(de + 'T00:00:00+14:00'), new Date(ate + 'T24:00:00-12:00'));

  let dias = SITE_.agenda.dias;
  let lidos = lerAte(somar(hoje, dias));
  while (lidos.length > SITE_.agenda.maximoDeEventos && dias > 0) lidos = lerAte(somar(hoje, --dias)); // não cabe: menos dias, mas inteiros
  const ate = somar(hoje, dias);

  const eventos = lidos.slice(0, SITE_.agenda.maximoDeEventos).map((e) => {
    const titulo = String(e.getTitle() || '').slice(0, SITE_.agenda.maximoDeLetras);
    if (!e.isAllDayEvent()) return { titulo: titulo, inicio: e.getStartTime().getTime(), fim: e.getEndTime().getTime() };
    // o Google dá a meia-noite do primeiro dia e a do dia SEGUINTE ao último, no fuso do script; meio dia para dentro não tem como errar
    return { titulo: titulo, de: diaDe(e.getAllDayStartDate().getTime() + DIA / 2), ate: diaDe(e.getAllDayEndDate().getTime() - DIA / 2) };
  });
  const quantos = eventos.filter((e) => (e.ate || diaDe(Math.max(e.inicio, e.fim - 1))) >= hoje && (e.de || diaDe(e.inicio)) <= ate).length;
  return { de: de, ate: ate, eventos: eventos, quantos: quantos, dias: dias };
}

function siteAgendaGuardada_() {
  try {
    return JSON.parse(siteGuardado_('agenda') || '{}');
  } catch (erro) {
    return {};
  }
}

// ---------------------------------------------------------------- a conversa com o site

/** Assina com a senha e manda. A senha em si nunca viaja: o site refaz a conta e compara. */
function sitePedir_(caminho, corpo) {
  const endereco = siteGuardado_('endereco');
  const senha = siteGuardado_('senha');
  if (!endereco || !senha) throw siteErro_('Falta o endereço ou a senha do site. Use o menu Site > Endereço e senha do site.');
  const hora = String(Date.now());
  const numero = Utilities.getUuid();
  const resumo = siteHex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, corpo));
  const assinatura = Utilities.computeHmacSha256Signature(['site-v1', caminho, hora, numero, resumo].join('\n'), senha);
  let r;
  try {
    r = UrlFetchApp.fetch(endereco + caminho, {
      method: 'post',
      contentType: 'application/octet-stream',
      payload: corpo,
      headers: { 'X-Site-Hora': hora, 'X-Site-Numero': numero, 'X-Site-Assinatura': siteHex_(assinatura) },
      muteHttpExceptions: true,
      followRedirects: false,
    });
  } catch (erro) {
    throw siteErro_('Não consegui falar com o site. Confira o endereço (' + endereco + ') e a internet.');
  }
  let lido = null;
  try {
    lido = JSON.parse(r.getContentText());
  } catch (erro) {
    // não é resposta do site (página de erro da hospedagem, endereço de outra coisa): siteExplicar_ diz
  }
  return { codigo: lido ? r.getResponseCode() : -r.getResponseCode(), corpo: lido || {} };
}

const SITE_TEXTOS_ = {
  assinatura: 'O site não aceitou a senha. No site, entre como administrador, gere outra senha da planilha e digite aqui (menu Site > Endereço e senha do site).',
  data_fora: 'O site achou que o relógio estava errado. Tente de novo em alguns minutos.',
  repetida: 'O site já tinha recebido este mesmo envio. Tente de novo.',
  velha: 'O site já recebeu dados mais novos que estes.',
  grande_demais: 'A planilha ficou grande demais para o site.',
  vazia: 'A tabela está vazia. O site continua com os dados de antes.',
  formato: 'O site não entendeu os dados. Ele continua com os de antes.',
  muito_menor: 'Vieram muito menos dados que da última vez, então o site segurou e continua mostrando os de antes. Se é isso mesmo, o administrador confirma no site, em People > Sheet data (Pessoas > Dados da planilha). Se não, confira se alguma aba foi apagada.',
  muitas_tentativas: 'O site pediu para esperar um pouco. Tente de novo em alguns minutos.',
  sem_configuracao: 'O site ainda não terminou de ser instalado.',
  nao_instalado: 'O site ainda não tem administrador. Crie o primeiro no site e gere a senha da planilha.',
  interno: 'O site teve um problema. Tente de novo em alguns minutos.',
};
const SITE_NOMES_ = { mapas: '(Scrim) Homepage', rounds: 'Round Data', eventos: 'Kill Timings' };

function siteExplicar_(resposta) {
  const c = resposta.corpo;
  if (resposta.codigo < 0) return 'O endereço respondeu, mas não parece ser o site (código ' + -resposta.codigo + '). Confira o endereço.';
  if (c.erro === 'coluna_faltando') {
    return 'Na aba "' + (SITE_NOMES_[c.tabela] || c.tabela) + '" não achei a coluna: ' + (c.colunas || []).join(', ') + '. O título mudou? O site continua com os dados de antes.';
  }
  if (c.erro === 'vazia') return 'Aba "' + (SITE_NOMES_[c.tabela] || c.tabela) + '": ' + SITE_TEXTOS_.vazia;
  return SITE_TEXTOS_[c.erro] || 'O site respondeu algo que não entendi (' + resposta.codigo + ').';
}

// ---------------------------------------------------------------- o que fica guardado (só na conta de quem configurou)

/**
 * Nas propriedades do USUÁRIO, não nas do script: as do script qualquer pessoa que edita a planilha consegue abrir e ler.
 */
function siteGuardado_(nome) {
  return PropertiesService.getUserProperties().getProperty('site_' + nome) || '';
}

function sitePerguntar_() {
  const ui = SpreadsheetApp.getUi();
  const guardar = PropertiesService.getUserProperties();
  const perguntar = (titulo, texto, serve, seNao) => {
    for (;;) {
      const r = ui.prompt(titulo, texto, ui.ButtonSet.OK_CANCEL);
      if (r.getSelectedButton() !== ui.Button.OK) return null;
      const valor = serve(r.getResponseText().trim());
      if (valor) return valor;
      ui.alert(titulo, seNao, ui.ButtonSet.OK);
    }
  };
  const endereco = perguntar('Endereço do site (1 de 2)', 'Cole o endereço do site, começando com https://',
    (v) => (/^https:\/\/[a-z0-9.-]+\.[a-z]+(?=\/|$)/i.exec(v) || [''])[0].toLowerCase(), 'O endereço precisa começar com https://');
  if (!endereco) return false;
  const senha = perguntar('Senha da planilha (2 de 2)', 'No site: entre como administrador, abra "Dados" e clique em "Gerar senha da planilha". Cole aqui:',
    (v) => (/^[\w-]{40,100}$/.test(v) ? v : ''), 'Esta não parece a senha que o site gera. Copie de novo, inteira.');
  if (!senha) return false;
  guardar.setProperty('site_endereco', endereco);
  guardar.setProperty('site_senha', senha);
  guardar.deleteProperty('site_ultima');
  guardar.deleteProperty('site_agenda');
  return true;
}

function siteUltima_() {
  try {
    return JSON.parse(siteGuardado_('ultima') || 'null');
  } catch (erro) {
    return null;
  }
}

/** Guarda o que aconteceu e devolve quantas vezes seguidas já falhou. */
function siteAnotar_(r) {
  const antes = siteUltima_() || {};
  const quando = r.comeco + r.duracao;
  const falhas = r.certo || r.esperado ? 0 : (antes.falhas || 0) + 1;
  // o que foi guardado antes de existir a lista tem só a última duração
  const duracoes = (antes.duracoes || [antes.duracao || 0]).concat(r.duracao).slice(-3);
  // o que gastou, descontando 1 minuto a cada 24 que passam (60 por dia): sitePausa_ explica
  const gasto = Math.max(0, (antes.gasto || 0) - Math.max(0, quando - (antes.quando || 0)) / 24) + r.duracao;
  const guardar = PropertiesService.getUserProperties();
  guardar.setProperty('site_ultima', JSON.stringify({
    quando: quando, certo: r.certo, mensagem: r.mensagem.slice(0, 1000), falhas: falhas, duracao: r.duracao, duracoes: duracoes, gasto: Math.round(gasto),
  }));
  // só a marca desta vez: outra leitura pode ter começado agora mesmo
  if (siteGuardado_('comecou') === String(r.comeco)) guardar.deleteProperty('site_comecou');
  return falhas;
}

// ---------------------------------------------------------------- miudezas

function siteErro_(mensagem) {
  const erro = new Error(mensagem);
  erro.site = true;
  return erro;
}

/** O Google devolve bytes de -128 a 127. */
function siteHex_(bytes) {
  return bytes.map((b) => ((b + 256) % 256).toString(16).padStart(2, '0')).join('');
}

function siteNumero_(n) {
  return String(n).replace(/\B(?=(\d{3})+$)/g, '.');
}

function siteQuando_(ms, formato) {
  return Utilities.formatDate(new Date(ms), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), formato || 'MM/dd/yy HH:mm');
}

function siteDizer_(titulo, texto) {
  const ui = SpreadsheetApp.getUi();
  ui.alert(titulo, texto, ui.ButtonSet.OK);
}
