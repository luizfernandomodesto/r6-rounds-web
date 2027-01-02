import { Hono } from 'hono';
import { ROTAS_DO_COLETOR } from '../shared/partidas';
import { ROTAS_DOS_STATS } from '../shared/stats';
import { agir, apagarPedidos, ehAcao, gerarLinkDeSenha, lerRegistro, ligarJogador, listarUsuarios } from './administracao';
import { lerAgenda, receberAgenda } from './agenda';
import { type Ambiente, configurado } from './ambiente';
import { comecarEnvio, desistirDoEnvio, entregarAnexo, receberPedaco } from './anexos';
import type { Banco } from './banco';
import { cadastrar, conferirLink, entrar, eu, instalar, sair, situacao, trocarSenha, usarLink } from './contas';
import { conferirEnvio, decidirSegurada, gerarChaveDeEnvio, lerDados, painelDosDados, receberEnvio, situacaoDosDados, voltarPara } from './dados';
import { apagarGoal, criarGoal, listarGoals, mudarGoal, mudarProgresso } from './goals';
import { adicionarTime, apagarTime, guardarLogo, guardarNome, lerLogos, listarTimes, moverLogo, tirarLogo, tirarNome } from './logos';
import { anotarFalha, desfazerPartidas, estadoParaOColetor, gravarLogosDasPartidas, gravarPartidas, lerLogosDasPartidas, lerPartida, lerPartidas, mudarConfigDasPartidas, mudarPausaDasPartidas, painelDasPartidas, relerPartidas } from './partidas';
import { CABECALHOS_DOS_DADOS, type Contexto, descartarCorpo, Recusa } from './pedido';
import { gravarStats, lerStats, painelDosStats, retomarStats, voltarStats } from './stats';
import { exigirAdministrador, quemOlha } from './sessoes';
import { lerVisao, mudarVisao } from './visao';

/** Todas as rotas. O formato de cada uma está no CONTRATO.md. */
export function criarRotas(b: Banco) {
  const app = new Hono<{ Bindings: Ambiente }>();

  app.use(async (c, next) => {
    for (const [nome, valor] of Object.entries(CABECALHOS_DOS_DADOS)) c.header(nome, valor);
    if (!configurado(c.env) && c.req.path !== '/api/situacao') throw new Recusa('sem_configuracao');
    await next();
  });
  app.notFound(() => new Recusa('nao_existe').resposta());
  app.onError((erro) => {
    if (erro instanceof Recusa) return erro.resposta();
    // para fora só vai "interno"; o motivo fica no registro da hospedagem
    console.error('erro inesperado', erro instanceof Error ? (erro.stack ?? erro.message) : 'desconhecido');
    return new Recusa('interno').resposta();
  });

  // qualquer um
  app.get('/api/situacao', (c) => c.json(situacao(b)));
  app.post('/api/instalar', (c) => instalar(b, c));
  app.post('/api/cadastro', (c) => cadastrar(b, c));
  app.post('/api/entrar', (c) => entrar(b, c));
  app.post('/api/senha-nova/conferir', (c) => conferirLink(b, c));
  app.post('/api/senha-nova', (c) => usarLink(b, c));

  // quem entrou
  app.get('/api/eu', (c) => {
    const { pessoa, vendo } = quemOlha(b, c);
    return c.json({ ...eu(b, pessoa), ...(vendo && { vendo }) });
  });
  app.post('/api/sair', (c) => sair(b, c, false));
  app.post('/api/sair-de-todos', (c) => sair(b, c, true));
  app.post('/api/minha-senha', (c) => trocarSenha(b, c));
  app.get('/api/dados', (c) => lerDados(b, c));
  app.get('/api/dados/situacao', (c) => situacaoDosDados(b, c));
  app.get('/api/agenda', (c) => lerAgenda(b, c));
  app.get('/api/logos', (c) => lerLogos(b, c));
  app.get('/api/partidas', (c) => lerPartidas(b, c));
  app.get('/api/partidas/logos', (c) => lerLogosDasPartidas(b, c));
  app.get('/api/partidas/:id', (c) => lerPartida(b, c, c.req.param('id')));
  app.get('/api/stats', (c) => lerStats(b, c));

  // os goals: quem vê a tela lê o que pode ver e cria; mudar e apagar, só Staff, administradores e quem criou (cada função confere)
  app.use('/api/goals/*', async (c: Contexto, next) => {
    // o administrador que vê o site como Player ou Staff só olha: nada do que ele toca por lá é gravado
    if (c.req.method === 'POST') {
      try {
        if (quemOlha(b, c).vendo) throw new Recusa('so_olhar');
      } catch (erro) {
        // o pedaço de um anexo é lido até o fim antes de recusar: sem isso a conexão cai e a tela acha que é falta de internet
        await descartarCorpo(c.req.raw);
        throw erro;
      }
    }
    await next();
  });
  app.get('/api/goals', (c) => listarGoals(b, c));
  app.post('/api/goals', (c) => criarGoal(b, c));
  app.post('/api/goals/anexos', (c) => comecarEnvio(b, c)); // antes do ":id", que também casaria com "anexos"
  app.get('/api/goals/anexos/:id', (c) => entregarAnexo(b, c, c.req.param('id')));
  app.post('/api/goals/anexos/:id/pedacos/:n', (c) => receberPedaco(b, c, c.req.param('id'), c.req.param('n')));
  app.post('/api/goals/anexos/:id/apagar', (c) => desistirDoEnvio(b, c, c.req.param('id')));
  app.post('/api/goals/:id', (c) => mudarGoal(b, c, c.req.param('id')));
  app.post('/api/goals/:id/progresso', (c) => mudarProgresso(b, c, c.req.param('id')));
  app.post('/api/goals/:id/apagar', (c) => apagarGoal(b, c, c.req.param('id')));

  // o script da planilha (assinado; não usa cookie)
  app.post('/api/envio/conferir', (c) => conferirEnvio(b, c));
  app.post('/api/envio', (c) => receberEnvio(b, c));
  app.post('/api/envio/agenda', (c) => receberAgenda(b, c));

  // o coletor das partidas oficiais (assinado, com a chave dele)
  app.post(ROTAS_DO_COLETOR.estado, (c) => estadoParaOColetor(b, c));
  app.post(ROTAS_DO_COLETOR.gravar, (c) => gravarPartidas(b, c));
  app.post(ROTAS_DO_COLETOR.logos, (c) => gravarLogosDasPartidas(b, c));
  app.post(ROTAS_DO_COLETOR.falha, (c) => anotarFalha(b, c));

  // o coletor de stats agregados de r6tv.online (assinado, com a chave dele)
  app.post(ROTAS_DOS_STATS.gravar, (c) => gravarStats(b, c));

  // o administrador
  app.use('/api/admin/*', async (c: Contexto, next) => {
    exigirAdministrador(b, c);
    await next();
  });
  app.get('/api/admin/usuarios', (c) => c.json(listarUsuarios(b)));
  app.post('/api/admin/pedidos/apagar', (c) => apagarPedidos(b, c));
  app.post('/api/admin/usuarios/:id/link-de-senha', (c) => gerarLinkDeSenha(b, c, c.req.param('id')));
  app.post('/api/admin/usuarios/:id/jogador', (c) => ligarJogador(b, c, c.req.param('id')));
  app.post('/api/admin/usuarios/:id/:acao', (c) => {
    const acao = c.req.param('acao');
    if (!ehAcao(acao)) throw new Recusa('nao_existe');
    return agir(b, c, acao, c.req.param('id'));
  });
  app.get('/api/admin/registro', (c) => c.json(lerRegistro(b, c.req.query('antes') === undefined ? null : inteiro(c.req.query('antes')))));
  app.get('/api/admin/visao', (c) => c.json(lerVisao(b)));
  app.post('/api/admin/visao/esconder', (c) => mudarVisao(b, c, true));
  app.post('/api/admin/visao/mostrar', (c) => mudarVisao(b, c, false));
  app.get('/api/admin/times', (c) => c.json(listarTimes(b)));
  app.post('/api/admin/times', (c) => adicionarTime(b, c));
  app.post('/api/admin/times/:chave/apagar', (c) => apagarTime(b, c, c.req.param('chave')));
  app.post('/api/admin/times/:chave/passar', (c) => moverLogo(b, c, c.req.param('chave')));
  app.post('/api/admin/times/:chave/nome', (c) => guardarNome(b, c, c.req.param('chave')));
  app.post('/api/admin/times/:chave/nome/tirar', (c) => tirarNome(b, c, c.req.param('chave')));
  app.post('/api/admin/times/:chave/logo/:modo', (c) => guardarLogo(b, c, c.req.param('chave'), c.req.param('modo')));
  app.post('/api/admin/times/:chave/logo/:modo/tirar', (c) => tirarLogo(b, c, c.req.param('chave'), c.req.param('modo')));
  app.get('/api/admin/dados', (c) => c.json(painelDosDados(b)));
  app.post('/api/admin/dados/chave', (c) => gerarChaveDeEnvio(b, c));
  app.post('/api/admin/dados/:id/usar', (c) => decidirSegurada(b, c, idDe(c), true));
  app.post('/api/admin/dados/:id/descartar', (c) => decidirSegurada(b, c, idDe(c), false));
  app.post('/api/admin/dados/:id/voltar', (c) => voltarPara(b, c, idDe(c)));
  app.get('/api/admin/partidas', (c) => c.json(painelDasPartidas(b)));
  app.post('/api/admin/partidas/chave', (c) => gerarChaveDeEnvio(b, c, 'partidas'));
  app.post('/api/admin/partidas/config', (c) => mudarConfigDasPartidas(b, c));
  app.post('/api/admin/partidas/pausar', (c) => mudarPausaDasPartidas(b, c, true));
  app.post('/api/admin/partidas/retomar', (c) => mudarPausaDasPartidas(b, c, false));
  app.post('/api/admin/partidas/reler', (c) => relerPartidas(b, c));
  app.post('/api/admin/partidas/:id/desfazer', (c) => desfazerPartidas(b, c, idDe(c)));
  app.get('/api/admin/stats', (c) => c.json(painelDosStats(b)));
  app.post('/api/admin/stats/chave', (c) => gerarChaveDeEnvio(b, c, 'stats'));
  app.post('/api/admin/stats/retomar', (c) => retomarStats(b, c));
  app.post('/api/admin/stats/:id/voltar', (c) => voltarStats(b, c, idDe(c)));

  return app;
}

const idDe = (c: Contexto): number => inteiro(c.req.param('id'));

function inteiro(texto: string | undefined): number {
  if (!texto || !/^\d{1,15}$/.test(texto)) throw new Recusa('pedido_invalido');
  return Number(texto);
}
