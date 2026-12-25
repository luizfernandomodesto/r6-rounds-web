/**
 * Manda os dados desta planilha para o site dos treinos.
 *
 * Só LÊ a planilha: não muda nenhuma célula, nenhuma aba, nenhum filtro. O site não sabe o endereço da planilha e não tem
 * como entrar nela; é este script que leva os dados até lá, com uma senha própria.
 *
 * Como colar aqui e ligar: está no README do site, na parte "Ligar a planilha". Depois é só usar o menu "Site":
 *   Atualizar agora                        manda já
 *   Ligar/Desligar atualização automática  confere a cada 10 minutos e só manda quando algo mudou
 *   Endereço e senha do site...            a senha é digitada uma vez e fica guardada na sua conta, nunca neste código
 *   Situação                               quando foi a última vez, o que aconteceu e se está em pausa
 *
 * A linha de baixo é uma ordem para o Google: este script só pode mexer com ESTA planilha, nenhuma outra da conta.
 * @OnlyCurrentDoc
 */
const SITE_ = {
  minutos: 10,             // de quanto em quanto tempo confere (o Google só aceita 1, 5, 10, 15 ou 30)
  pausaMaxima: 42,         // leitura demorando: a pausa, em minutos, nunca passa disto (a conta está em sitePausa_)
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
  SpreadsheetApp.getActive().toast('Lendo a planilha e falando com o site...', 'Site', 60);
  const r = siteMandar_();
  siteAnotar_(r);
  SpreadsheetApp.getActive().toast(r.certo ? 'Pronto.' : 'Não deu certo.', 'Site', 3);
  siteDizer_(r.certo ? 'Site' : 'Não deu certo', r.mensagem);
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
  if (u && u.duracao) linhas.push('Demorou ' + Math.round(u.duracao / 1000) + ' segundos.');
  const pausa = sitePausa_();
  if (ligada && pausa > Date.now()) linhas.push('Próxima: depois das ' + siteQuando_(pausa, 'HH:mm') + ' (a leitura está demorando).');
  const comecou = Number(siteGuardado_('comecou'));
  if (comecou) linhas.push('Está lendo a planilha agora, desde as ' + siteQuando_(comecou, 'HH:mm') + '.');
  siteDizer_('Situação', linhas.join('\n'));
}

// ---------------------------------------------------------------- sozinho, de tempos em tempos

/** Quem chama é o relógio do Google. Falha solta não incomoda; várias seguidas viram erro, e o Google avisa por e-mail. */
function siteAutomatico() {
  let falhas = siteInterrompida_();
  if (Date.now() >= sitePausa_()) {
    const r = siteMandar_();
    if (r.ocupado) return;
    falhas = siteAnotar_(r);
  }
  if (falhas >= SITE_.falhasParaAvisar) throw new Error('Site dos treinos: ' + siteUltima_().mensagem + ' (falhou ' + falhas + ' vezes seguidas)');
}

/**
 * Até que hora o relógio espera sem ler; 0 = não está em pausa. São 20 vezes a duração típica, contando do começo da última
 * leitura. Típica é a do meio das últimas 3: uma vez lenta sozinha não pausa nada, duas pausam.
 *
 * Por que pausar: o Google dá 90 minutos de relógio por dia para a conta toda. O normal (144 leituras de uns 20 segundos)
 * gasta 48, e com 20 vezes a duração nunca passa de 72. Cada lenta solta gasta mais uns 5: cabem umas 7 por dia.
 * Por que o teto: 42 de pausa + 10 até o relógio passar + 6 de leitura = 58, e com 60 o site avisa que a planilha parou.
 * O preço: com o teto são 29 leituras por dia, e se TODAS demorarem mais de 3 minutos passa dos 90 (200 segundos: 96;
 * 6 minutos: 173). Aí o Google para o relógio até o dia seguinte. Pausar mais faria o site avisar o dia inteiro.
 */
function sitePausa_() {
  const u = siteUltima_();
  const tipica = ((u && u.duracoes) || []).sort((a, b) => b - a)[1] || 0;
  const pausa = Math.min(tipica * 20, SITE_.pausaMaxima * 60000);
  return pausa > SITE_.minutos * 60000 ? u.quando - u.duracao + pausa : 0;
}

/**
 * O Google corta o script aos 6 minutos sem deixar anotar nada: só sobra a marca de que começou. Marca com mais de 7 minutos
 * vira falha anotada (mais nova que isso, pode ser uma leitura que ainda está andando). Devolve como siteAnotar_.
 */
function siteInterrompida_() {
  const comecou = Number(siteGuardado_('comecou'));
  if (!comecou || Date.now() - comecou < 7 * 60000) return 0;
  return siteAnotar_({
    certo: false,
    mensagem: 'A leitura não terminou: passou de 6 minutos e o Google interrompeu. O site fica com os últimos dados que recebeu.',
    comeco: comecou,
    duracao: 6 * 60000,
  });
}

function siteRelogios_() {
  return ScriptApp.getProjectTriggers().filter((g) => g.getHandlerFunction() === 'siteAutomatico');
}

// ---------------------------------------------------------------- ler e mandar

/** Lê, pergunta ao site se ele já tem isto e só manda se não tiver. Nunca dá erro: devolve { certo, mensagem }. */
function siteMandar_() {
  const comeco = Date.now();
  const trava = LockService.getDocumentLock();
  if (!trava.tryLock(2000)) return { certo: false, ocupado: true, mensagem: 'A planilha já está falando com o site. Espere um minuto.' };
  try {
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
  } finally {
    trava.releaseLock();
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
  if (r.ocupado) return 0;
  const antes = siteUltima_();
  const falhas = r.certo || r.esperado ? 0 : ((antes && antes.falhas) || 0) + 1;
  // o que foi guardado antes de existir a lista tem só a última duração
  const duracoes = (antes ? antes.duracoes || [antes.duracao] : []).concat(r.duracao).slice(-3);
  const guardar = PropertiesService.getUserProperties();
  guardar.setProperty('site_ultima', JSON.stringify({
    quando: r.comeco + r.duracao, certo: r.certo, mensagem: r.mensagem.slice(0, 1000), falhas: falhas, duracao: r.duracao, duracoes: duracoes,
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
