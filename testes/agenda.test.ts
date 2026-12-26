/** A agenda do time no servidor de verdade: só entra assinada e só com o combinado, e só sai para quem vê o quadrado. */
import { beforeEach, describe, expect, it } from 'vitest';
import { assinar } from '../ferramentas/assinar.ts';
import { type EnvioDaAgenda, eventosDoDia, MAXIMO_DE_EVENTOS, MAXIMO_DO_TITULO, type RespostaDaAgenda, type RespostaDoEnvioDaAgenda } from '../shared/agenda';
import type { RespostaRegistro, RespostaSituacaoDosDados } from '../shared/contrato';
import { type Aparelho, HORA, MINUTO, type Planilha, type Servidor, subir } from './servidor';

const CAMINHO = '/api/envio/agenda';
const INICIO = Date.UTC(2031, 2, 4, 17);
const TREINO = { titulo: 'Scrim vs Polvo Gaming', inicio: INICIO, fim: INICIO + 3 * HORA };
const MIDIA = { titulo: 'Media Day', de: '2031-03-04', ate: '2031-03-05' };
const CERTA: EnvioDaAgenda = { formato: 1, de: '2031-03-03', ate: '2031-03-19', eventos: [MIDIA, TREINO] };

let s: Servidor;
let chefe: Aparelho;
let jogadora: Aparelho & { id: string };
let planilha: Planilha;

const mandar = (corpo: unknown, mais: { hora?: number } = {}) =>
  planilha.assinado<RespostaDoEnvioDaAgenda>(CAMINHO, corpo instanceof Uint8Array ? corpo : Buffer.from(typeof corpo === 'string' ? corpo : JSON.stringify(corpo)), mais);
const resumo = ({ status, corpo }: { status: number; corpo: { erro?: string; situacao?: string } }): string => `${status} ${corpo.erro ?? corpo.situacao}`;
const ler = async (a: Aparelho) => (await a.get<RespostaDaAgenda>('/api/agenda')).corpo.agenda;

describe('a agenda do time', () => {
  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    planilha = await s.planilha(chefe);
    return () => s.parar();
  });

  it('antes da primeira, null; depois, a última que chegou, com a hora em que chegou', async () => {
    expect((await jogadora.get('/api/agenda')).corpo).toEqual({ agenda: null });

    const r = await mandar(CERTA);
    expect([r.status, r.corpo]).toEqual([200, { situacao: 'gravada', eventos: 2 }]);
    const primeira = await ler(jogadora);
    expect(primeira).toEqual({ eventos: [MIDIA, TREINO], de: '2031-03-03', ate: '2031-03-19', recebidaEm: expect.any(Number) as number });
    expect(eventosDoDia(primeira!.eventos, '2031-03-04')).toEqual([MIDIA, TREINO]);

    // igual: só a hora anda
    await s.andar(6 * HORA);
    expect((await mandar(CERTA)).corpo).toEqual({ situacao: 'sem_mudanca', eventos: 2 });
    const segunda = await ler(jogadora);
    expect(segunda).toEqual({ ...primeira, recebidaEm: segunda!.recebidaEm });
    expect(segunda!.recebidaEm - primeira!.recebidaEm).toBeGreaterThanOrEqual(6 * HORA);

    // outra toma o lugar inteira, mesmo sem evento nenhum; o banco só tem a última
    expect((await mandar({ ...CERTA, eventos: [] })).corpo).toEqual({ situacao: 'gravada', eventos: 0 });
    expect(await ler(jogadora)).toMatchObject({ eventos: [], de: '2031-03-03' });
    // só a janela andou: também é novidade
    expect((await mandar({ ...CERTA, ate: '2031-03-20', eventos: [] })).corpo.situacao).toBe('gravada');
    expect(await s.sql('SELECT id FROM agenda')).toEqual([{ id: 1 }]);
  });

  it('a mais velha não passa por cima da mais nova', async () => {
    const agora = await s.agora();
    await mandar(CERTA, { hora: agora - 2 * MINUTO });
    expect(resumo(await mandar({ ...CERTA, eventos: [TREINO] }, { hora: agora - 3 * MINUTO }))).toBe('409 velha');
    // a de agora, igual à guardada, também conta: a de um minuto atrás já é velha
    expect(resumo(await mandar(CERTA, { hora: agora }))).toBe('200 sem_mudanca');
    expect(resumo(await mandar({ ...CERTA, eventos: [TREINO] }, { hora: agora - MINUTO }))).toBe('409 velha');
    expect((await ler(jogadora))!.eventos).toHaveLength(2);
  });

  it('assinatura errada, repetida, vencida ou de outra rota não entra; navegador com sessão também não', async () => {
    const corpo = Buffer.from(JSON.stringify(CERTA));
    const certa = planilha.chave;
    planilha.chave = 'x'.repeat(43);
    expect(resumo(await mandar(CERTA))).toBe('401 assinatura');
    planilha.chave = certa;
    const hora = await s.agora();
    expect(resumo(await planilha.assinado(CAMINHO, corpo, {}, assinar(certa, '/api/envio', corpo, { hora })))).toBe('401 assinatura');
    const cabecalhos = assinar(certa, CAMINHO, corpo, { hora });
    expect(resumo(await planilha.assinado(CAMINHO, Buffer.from('{}'), {}, cabecalhos))).toBe('401 assinatura');
    expect(resumo(await planilha.assinado('/api/envio/conferir', corpo, {}, cabecalhos))).toBe('401 assinatura');
    expect(resumo(await mandar(CERTA, { hora: hora - 11 * MINUTO }))).toBe('401 data_fora');
    expect(resumo(await chefe.post(CAMINHO, CERTA))).toBe('403 origem');
    expect(await ler(chefe)).toBeNull();

    expect(resumo(await planilha.assinado(CAMINHO, corpo, {}, cabecalhos))).toBe('200 gravada');
    expect(resumo(await planilha.assinado(CAMINHO, corpo, {}, cabecalhos))).toBe('409 repetida');
  });

  it('corpo torto: nada entra, e a guardada fica como estava', async () => {
    await mandar(CERTA);
    const com = (evento: unknown) => ({ ...CERTA, eventos: [TREINO, evento] });
    const tortos: [string, unknown][] = [
      ['não é JSON', '{'],
      ['não é texto', new Uint8Array([0x22, 0xff, 0xfe, 0x22])],
      ['lista', []],
      ['null', null],
      ['formato', { ...CERTA, formato: 2 }],
      ['campo que sobra', { ...CERTA, dono: 'fulano' }],
      ['campo que falta', { ...CERTA, ate: undefined }], // o JSON deixa de fora o que é undefined
      ['dia que não existe', { ...CERTA, ate: '2031-02-30' }],
      ['dia com hora', { ...CERTA, ate: '2031-03-19T00:00' }],
      ['dias trocados', { ...CERTA, de: '2031-03-19', ate: '2031-03-03' }],
      ['eventos não é lista', { ...CERTA, eventos: {} }],
      ['evento null', com(null)],
      ['evento é lista', com([])],
      ['sem fim', com({ ...TREINO, fim: undefined })],
      ['acaba antes de começar', com({ ...TREINO, fim: TREINO.inicio - 1 })],
      ['hora em texto', com({ ...TREINO, inicio: String(TREINO.inicio) })],
      ['hora quebrada', com({ ...TREINO, inicio: TREINO.inicio + 0.5 })],
      ['segundos no lugar de milissegundos', com({ ...TREINO, inicio: TREINO.inicio / 1000, fim: TREINO.fim / 1000 })],
      ['os dois tipos misturados', com({ ...TREINO, ...MIDIA })],
      ['dia inteiro ao contrário', com({ ...MIDIA, ate: '2031-03-03' })],
      ['dia inteiro que não existe', com({ ...MIDIA, de: '2031-02-29' })],
      ['nome que não é texto', com({ ...TREINO, titulo: 7 })],
      ['nome comprido', com({ ...TREINO, titulo: 'x'.repeat(MAXIMO_DO_TITULO + 1) })],
      // o que não pode sair da conta do dono não entra nem por engano
      ['convidados', com({ ...TREINO, convidados: ['alguem@exemplo.com'] })],
      ['lugar', com({ ...MIDIA, lugar: 'rua inventada' })],
      ['eventos demais', { ...CERTA, eventos: Array.from({ length: MAXIMO_DE_EVENTOS + 1 }, () => TREINO) }],
    ];
    for (const [nome, corpo] of tortos) expect([nome, resumo(await mandar(corpo))]).toEqual([nome, '422 formato']);
    expect(resumo(await mandar(' '.repeat(200 * 1024 + 1)))).toBe('413 grande_demais');
    expect((await ler(jogadora))!.eventos).toEqual([MIDIA, TREINO]);
  });

  it('cabe o máximo, e o nome chega limpo, numa linha só', async () => {
    const cheia = { ...CERTA, eventos: Array.from({ length: MAXIMO_DE_EVENTOS }, () => ({ ...TREINO, titulo: 'ã"'.repeat(MAXIMO_DO_TITULO / 2) })) };
    expect((await mandar(cheia)).corpo).toEqual({ situacao: 'gravada', eventos: MAXIMO_DE_EVENTOS });
    const nomes: [string, string][] = [
      ['', ''],
      ['   ', ''],
      ['  Scrim\n vs\tPolvo\u0000 Gaming\u202e ', 'Scrim vs Polvo Gaming'],
      ['<b>Reunião</b> 🍌', '<b>Reunião</b> 🍌'],
      ['👨‍👩‍👧', '👨‍👩‍👧'],
      ['cortado no meio de um emoji \ud83c', 'cortado no meio de um emoji'],
    ];
    await mandar({ ...CERTA, eventos: nomes.map(([titulo]) => ({ ...TREINO, titulo })) });
    expect((await ler(jogadora))!.eventos.map((e) => e.titulo)).toEqual(nomes.map(([, limpo]) => limpo));
  });

  it('não mexe nos dados da planilha nem no registro de atividade; a situação só passa a dizer até que dia ela vai', async () => {
    const situacao = async () => (await chefe.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo;
    const registro = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
    const antes = [await situacao(), await registro()] as const;
    expect(antes[0].agendaAte).toBeNull();
    await mandar(CERTA);
    await mandar({ ...CERTA, eventos: [] });
    expect([await situacao(), await registro()]).toEqual([{ ...antes[0], agendaAte: CERTA.ate }, antes[1]]);
  });

  it('quem está de fora não lê; quem não vê o quadrado recebe "não existe"; o administrador vê sempre', async () => {
    await mandar(CERTA);
    const espera = s.aparelho('192.0.2.110');
    await espera.post('/api/cadastro', { papel: 'player', nome: 'Quem Espera', login: 'espera', senha: 'girafa azul 42 nuvens' });
    await espera.post('/api/entrar', { login: 'espera', senha: 'girafa azul 42 nuvens' });
    for (const a of [espera, s.aparelho()]) expect(resumo(await a.get('/api/agenda'))).toBe('401 sem_sessao');

    const analista = await s.pessoa(chefe, 'analista');
    await chefe.post(`/api/admin/usuarios/${analista.id}/staff`);
    const veem = async () => Promise.all([jogadora, analista, chefe].map(async (a) => (await a.get('/api/agenda')).status));
    expect(await veem()).toEqual([200, 200, 200]);
    for (const item of ['inicio.agenda', 'inicio']) {
      expect((await chefe.post('/api/admin/visao/esconder', { papel: 'player', item })).status).toBe(200);
      expect([item, await veem()]).toEqual([item, [404, 200, 200]]);
      expect((await jogadora.get('/api/agenda')).corpo).toEqual({ erro: 'nao_existe' });
      expect((await jogadora.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo.agendaAte).toBeNull();
      await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item });
    }
    // os goals da Home são outro quadrado
    await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'inicio.goals' });
    expect(await veem()).toEqual([200, 200, 200]);
    await chefe.post(`/api/admin/usuarios/${jogadora.id}/bloquear`);
    expect((await jogadora.get('/api/agenda')).status).toBe(401);
  });
});
