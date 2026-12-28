/** Os goals no servidor de verdade: quem escreve, quem vê o quê, e os anexos do envio aos pedaços até a entrega. */
import { setTimeout as esperar } from 'node:timers/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { disposicao, lerFaixa, PARTE } from '../servidor/entrega';
import type { RespostaRegistro } from '../shared/contrato';
import { ehDia, formatoDoArquivo, type Goal, MAXIMO_DO_ANEXO, MAXIMO_DO_GOAL, type RespostaDoAnexo, type RespostaDoGoal, type RespostaGoals } from '../shared/goals';
import { type Aparelho, DIA, type Resposta, type Servidor, subir } from './servidor';

const MB = 1024 * 1024;
type Pessoa = Aparelho & { id: string };

let s: Servidor;
let chefe: Aparelho;
let coach: Pessoa;
let jogadora: Pessoa;

/** Um servidor novo com um administrador, uma pessoa da comissão e uma jogadora (ligada a "Pipoca"). */
async function comecar(): Promise<void> {
  s = await subir();
  chefe = await s.instalar();
  coach = await s.pessoa(chefe, 'coach', 'Beto Coach');
  await chefe.post(`/api/admin/usuarios/${coach.id}/staff`);
  jogadora = await s.pessoa(chefe, 'jogadora');
  await chefe.post(`/api/admin/usuarios/${jogadora.id}/jogador`, { jogador: 'Pipoca' });
}

const FEITO = { jogador: 'Pipoca', privado: 'nao', lado: 'atk', texto: 'Olhar o drone antes de entrar', prazo: '2031-04-09', anexo: '-' };
const criar = (a: Aparelho, mais: Record<string, unknown> = {}) => a.post<RespostaDoGoal>('/api/goals', { ...FEITO, ...mais });
const criado = async (a: Aparelho, mais: Record<string, unknown> = {}): Promise<Goal> => {
  const r = await criar(a, mais);
  expect([r.status, r.corpo.erro]).toEqual([201, undefined]);
  return r.corpo.goal;
};
const listar = async (a: Aparelho): Promise<Goal[]> => (await a.get<RespostaGoals>('/api/goals')).corpo.goals;
const textos = async (a: Aparelho): Promise<string[]> => (await listar(a)).map((g) => g.texto);
const resumo = (r: Resposta<unknown>): string => [r.status, r.corpo.erro, r.corpo.campo].filter(Boolean).join(' ');

const COMECOS = {
  png: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  mp4: [0, 0, 0, 0x20, ...Buffer.from('ftypisom')],
  pdf: [...Buffer.from('%PDF-1.7\n')],
  html: [...Buffer.from('<!doctype html><script>')],
} as const;
/** Um arquivo inventado: os primeiros bytes do tipo e, depois, bytes que mostram em que posição estão. */
function arquivoDe(tipo: keyof typeof COMECOS, tamanho: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(tamanho);
  for (let i = 0; i < tamanho; i++) bytes[i] = (i * 31 + (i >> 12)) % 251;
  bytes.set(COMECOS[tipo].slice(0, tamanho));
  return bytes;
}
const comecarEnvio = (a: Aparelho, nome: string, tamanho: number | string) => a.post<RespostaDoAnexo>('/api/goals/anexos', { nome, tamanho: String(tamanho) });
const mandar = (a: Aparelho, id: string, n: number | string, bytes: Uint8Array | ReadableStream<Uint8Array>) => a.post(`/api/goals/anexos/${id}/pedacos/${n}`, bytes);
async function enviar(a: Aparelho, bytes: Uint8Array, nome = 'jogada.png'): Promise<string> {
  const { status, corpo } = await comecarEnvio(a, nome, bytes.length);
  expect(status).toBe(201);
  for (let n = 0; n * corpo.pedaco < bytes.length; n++) expect(resumo(await mandar(a, corpo.id, n, bytes.slice(n * corpo.pedaco, (n + 1) * corpo.pedaco)))).toBe('200');
  return corpo.id;
}
async function baixar(a: Aparelho, id: string, cabecalhos: Record<string, string> = {}, metodo = 'GET') {
  const r = await a.cru(metodo, `/api/goals/anexos/${id}`, undefined, cabecalhos);
  return { status: r.status, h: r.headers, bytes: new Uint8Array(await r.arrayBuffer()) };
}
const cadastros = () => s.sql<{ id: string; saindo: number }>('SELECT id, saindo FROM anexos ORDER BY rowid');
/** (comparar milhões de bytes com toEqual demora demais) */
const iguais = (a: Uint8Array, b: Uint8Array): boolean => Buffer.compare(a, b) === 0;

describe('os goals', () => {
  beforeAll(comecar);
  afterAll(() => s.parar());
  beforeEach(async () => {
    await s.sql('UPDATE anexos SET goal_id = NULL, saindo = 1');
    await s.sql('DELETE FROM goals');
    await s.sql('DELETE FROM escondidos');
  });

  it('todos criam; mudar e apagar, só Staff, administradores e quem criou; sem entrar, nada', async () => {
    const goal = await criado(coach);
    const { id, criadoEm } = goal;
    expect(goal).toEqual({ id, jogador: 'Pipoca', privado: false, lado: 'atk', texto: FEITO.texto, prazo: '2031-04-09', progresso: 'novo', anexo: null, criadoEm, criadoPor: 'Beto Coach', criadorPlayer: null, feitoEm: null, mexe: true });
    expect(id).toMatch(/^[\w-]{16}$/);
    expect(Math.abs(criadoEm - (await s.agora()))).toBeLessThan(60_000);
    const doTime = await criado(chefe, { jogador: '-', lado: 'ambos', prazo: '-', texto: 'Falar menos no fim do round' });
    expect(doTime).toMatchObject({ jogador: null, prazo: null, criadoPor: 'Dona Chefe' });
    // o mais novo primeiro, igual para todos; só muda quem mexe
    for (const a of [chefe, coach]) expect(await listar(a)).toEqual([doTime, goal]);
    expect(await listar(jogadora)).toEqual([doTime, goal].map((g) => ({ ...g, mexe: false })));

    const envio = (await comecarEnvio(coach, 'a.png', 100)).corpo.id;
    // para a jogadora, o goal dos outros é só de ler, mesmo o que é para ela; o envio dos outros não existe
    const deEscrever: [string, object | undefined, string][] = [
      ['/api/goals', FEITO, '201'],
      [`/api/goals/${goal.id}`, FEITO, '403 so_comissao'],
      [`/api/goals/${goal.id}/progresso`, { progresso: 'feito' }, '403 so_comissao'],
      [`/api/goals/${goal.id}/apagar`, undefined, '403 so_comissao'],
      ['/api/goals/anexos', { nome: 'a.png', tamanho: '10' }, '201'],
      [`/api/goals/anexos/${envio}/pedacos/0`, arquivoDe('png', 100), '404 nao_existe'],
      [`/api/goals/anexos/${envio}/apagar`, undefined, '404 nao_existe'],
    ];
    const fora = s.aparelho();
    for (const [caminho, corpo, daJogadora] of deEscrever) {
      expect([caminho, resumo(await jogadora.post(caminho, corpo))]).toEqual([caminho, daJogadora]);
      expect([caminho, resumo(await fora.post(caminho, corpo))]).toEqual([caminho, '401 sem_sessao']);
      expect([caminho, resumo(await coach.post(caminho, corpo, { Origin: 'https://outro.exemplo' }))]).toEqual([caminho, '403 origem']);
    }
    expect(resumo(await fora.get('/api/goals'))).toBe('401 sem_sessao');
    const [dela, ...antes] = await listar(jogadora);
    expect([dela!.criadoPor === goal.criadoPor, dela!.mexe, antes]).toEqual([false, true, [doTime, goal].map((g) => ({ ...g, mexe: false }))]);
    expect(resumo(await jogadora.post(`/api/goals/${dela!.id}/apagar`))).toBe('200');
    expect(await listar(chefe)).toEqual([doTime, goal]);

    // um mexe no do outro
    const mudado = await chefe.post<RespostaDoGoal>(`/api/goals/${goal.id}`, { ...FEITO, jogador: 'Trovao', lado: 'def', texto: 'Segurar a escada', prazo: '-' });
    expect([mudado.status, mudado.corpo.goal]).toEqual([200, { ...goal, jogador: 'Trovao', lado: 'def', texto: 'Segurar a escada', prazo: null }]);
    expect(resumo(await coach.post(`/api/goals/${doTime.id}/apagar`))).toBe('200');
    expect(await listar(jogadora)).toEqual([{ ...mudado.corpo.goal, mexe: false }]);
    for (const caminho of [`/api/goals/${doTime.id}`, `/api/goals/${doTime.id}/progresso`, `/api/goals/${doTime.id}/apagar`]) {
      expect(resumo(await chefe.post(caminho, { ...FEITO, progresso: 'feito' }))).toBe('404 nao_existe');
    }
  });

  it('o progresso guarda quando ficou feito, e só enquanto está feito', async () => {
    const goal = await criado(coach);
    const passar = async (progresso: string) => (await coach.post<RespostaDoGoal>(`/api/goals/${goal.id}/progresso`, { progresso })).corpo.goal;
    expect(await passar('andando')).toEqual({ ...goal, progresso: 'andando' });
    const feito = await passar('feito');
    expect(feito).toEqual({ ...goal, progresso: 'feito', feitoEm: feito.feitoEm });
    expect(feito.feitoEm).toBeGreaterThanOrEqual(goal.criadoEm);
    await s.andar(5000);
    expect(await passar('feito')).toEqual(feito); // de novo não muda a hora
    // mudar o texto não mexe no progresso
    expect((await coach.post<RespostaDoGoal>(`/api/goals/${goal.id}`, { ...FEITO, texto: 'Outro' })).corpo.goal).toEqual({ ...feito, texto: 'Outro' });
    expect(await passar('novo')).toEqual({ ...goal, texto: 'Outro' });
    expect(resumo(await coach.post(`/api/goals/${goal.id}/progresso`, { progresso: 'pronto' }))).toBe('400 campo_invalido progresso');
  });

  it('cada campo é conferido, e recusado não grava nada', async () => {
    const ruins: [string, unknown[]][] = [
      ['jogador', ['', '   ', 'x'.repeat(61), 7, null, undefined]],
      ['privado', ['', 'true', 'SIM', true, 1, null]],
      ['lado', ['', 'ataque', 'ATK', '__proto__', null]],
      ['texto', ['', ' \n\t ', '\u200b\u200d', '\u0000', 'x'.repeat(MAXIMO_DO_GOAL + 1), 'x'.repeat(2000), ['a'], undefined]],
      ['prazo', ['', '2031-02-29', '2031-13-01', '04/09/31', '1999-01-01', '2031-4-9', 'amanha', null]],
      ['anexo', ['', 'x'.repeat(41), 3, undefined]],
    ];
    const goal = await criado(coach);
    for (const [campo, valores] of ruins) {
      for (const valor of valores) {
        expect([campo, valor, resumo(await criar(coach, { [campo]: valor }))]).toEqual([campo, valor, `400 campo_invalido ${campo}`]);
        expect([campo, valor, resumo(await coach.post(`/api/goals/${goal.id}`, { ...FEITO, [campo]: valor }))]).toEqual([campo, valor, `400 campo_invalido ${campo}`]);
      }
    }
    // o do time é de todos
    expect(resumo(await criar(coach, { jogador: '-', privado: 'sim' }))).toBe('400 campo_invalido privado');
    expect(resumo(await coach.post(`/api/goals/${goal.id}`, { ...FEITO, jogador: '-', privado: 'sim' }))).toBe('400 campo_invalido privado');
    expect(resumo(await criar(coach, { anexo: 'nao-existe-nenhum' }))).toBe('409 envio_incompleto anexo');
    expect(await listar(coach)).toEqual([goal]);
    expect([ehDia('2032-02-29'), ehDia('2031-02-29')]).toEqual([true, false]);
  });

  it('o texto fica limpo: espaços juntos, uma quebra de linha por vez e nada invisível', async () => {
    const casos: [string, string][] = [
      ['  Entrar   junto\t\tdepois do  drone ', 'Entrar junto depois do drone'],
      ['Linha 1 \r\n\r\n\n   Linha 2\n', 'Linha 1\nLinha 2'],
      ['a\u2028b\u2029c', 'a\nb\nc'],
      ['cafe\u0301 \u0000\u0007\u202eok\u200b!', 'café ok !'],
      ['equipe 👩‍💻 pronta', 'equipe 👩‍💻 pronta'],
      ['<img src=x onerror=alert(1)>', '<img src=x onerror=alert(1)>'], // guardado como veio: a tela mostra como texto
      ['ç'.repeat(MAXIMO_DO_GOAL), 'ç'.repeat(MAXIMO_DO_GOAL)],
    ];
    for (const [veio, fica] of casos) expect((await criado(coach, { texto: veio })).texto).toBe(fica);
    expect((await criado(coach, { jogador: '  Zebra\n Dois ' })).jogador).toBe('Zebra Dois');
  });

  it('o registro diz quem fez e para quem, sem o texto; repetir o que já estava não anota', async () => {
    const goal = await criado(coach);
    await criado(chefe, { jogador: '-' });
    await coach.post(`/api/goals/${goal.id}`, FEITO);
    await coach.post(`/api/goals/${goal.id}/progresso`, { progresso: 'novo' });
    await coach.post(`/api/goals/${goal.id}/progresso`, { progresso: 'andando' });
    await chefe.post(`/api/goals/${goal.id}`, { ...FEITO, jogador: 'Trovao' });
    await coach.post(`/api/goals/${goal.id}/apagar`);
    const { eventos } = (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
    expect(eventos.slice(0, 5).map((e) => [e.tipo, e.quem, e.alvo, e.pais, e.detalhe])).toEqual([
      ['apagou_goal', 'Beto Coach', 'Trovao', 'BR', null],
      ['mudou_goal', 'Dona Chefe', 'Trovao', 'BR', null],
      ['mudou_goal', 'Beto Coach', 'Pipoca', 'BR', null],
      ['criou_goal', 'Dona Chefe', 'Team', 'BR', null],
      ['criou_goal', 'Beto Coach', 'Pipoca', 'BR', null],
    ]);
    expect(JSON.stringify(eventos)).not.toContain(FEITO.texto);
  });

  it('mexer muito nos goals não apaga o resto do registro: a faxina conta os dois à parte', async () => {
    const quantos = async () => (await s.sql<{ goals: number; outros: number }>("SELECT SUM(tipo LIKE '%_goal') AS goals, SUM(tipo NOT LIKE '%_goal') AS outros FROM registro"))[0]!;
    const { outros } = await quantos();
    await s.sql("INSERT INTO registro (quando, tipo) WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 6000) SELECT ?, 'mudou_goal' FROM n", await s.agora());
    await s.faxina();
    expect(await quantos()).toEqual({ goals: 1000, outros });
    // e o contrário: muita gente entrando não apaga os dos goals
    await s.sql("INSERT INTO registro (quando, tipo) WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 6000) SELECT ?, 'entrou' FROM n", await s.agora());
    await s.faxina();
    expect(await quantos()).toEqual({ goals: 1000, outros: 5000 });
  });

  it('o que está escondido não sai do servidor, nem na lista, nem no anexo, nem para escrever', async () => {
    const foto = await enviar(coach, arquivoDe('png', 500));
    const fotoDoTime = await enviar(coach, arquivoDe('png', 600));
    const daPipoca = await criado(coach, { texto: 'dela' });
    const doTrovao = await criado(coach, { jogador: 'Trovao', texto: 'dele', anexo: foto });
    const doTime = await criado(coach, { jogador: '-', texto: 'time', anexo: fotoDoTime });
    const visao = async (papel: string, ...itens: string[]) => {
      await s.sql('DELETE FROM escondidos');
      for (const item of itens) await chefe.post('/api/admin/visao/esconder', { papel, item });
    };
    const ve = async (a: Aparelho) => [(await textos(a)).join(' '), (await baixar(a, foto)).status, (await baixar(a, fotoDoTime)).status];

    expect(await ve(jogadora)).toEqual(['time dele dela', 200, 200]);
    await visao('player', 'goals.time');
    expect(await ve(jogadora)).toEqual(['dele dela', 200, 404]);
    await visao('player', 'goals.jogadores');
    expect(await ve(jogadora)).toEqual(['time', 404, 200]);
    for (const itens of [['goals'], ['goals.time', 'goals.jogadores']]) {
      await visao('player', ...itens);
      expect(await ve(jogadora)).toEqual(['', 404, 404]);
    }
    expect(await ve(coach)).toEqual(['time dele dela', 200, 200]);

    // e vale para escrever
    await visao('staff', 'goals.jogadores');
    expect(await ve(coach)).toEqual(['time', 404, 200]);
    expect(resumo(await criar(coach))).toBe('400 campo_invalido jogador');
    expect(resumo(await coach.post(`/api/goals/${doTime.id}`, FEITO))).toBe('400 campo_invalido jogador');
    for (const { id } of [daPipoca, doTrovao]) {
      expect(resumo(await coach.post(`/api/goals/${id}`, FEITO))).toBe('404 nao_existe');
      expect(resumo(await coach.post(`/api/goals/${id}/progresso`, { progresso: 'feito' }))).toBe('404 nao_existe');
      expect(resumo(await coach.post(`/api/goals/${id}/apagar`))).toBe('404 nao_existe');
    }
    expect(resumo(await criar(coach, { jogador: '-' }))).toBe('201');
    const solto = await enviar(coach, arquivoDe('png', 400));
    await visao('staff', 'goals');
    expect(await ve(coach)).toEqual(['', 404, 404]);
    expect((await baixar(coach, solto)).status).toBe(404); // nem o que a própria pessoa mandou
    expect(resumo(await criar(coach, { jogador: '-' }))).toBe('404 nao_existe');
    expect(resumo(await comecarEnvio(coach, 'a.png', 10))).toBe('404 nao_existe');
    // o administrador vê sempre tudo
    expect((await listar(chefe)).length).toBe(4);
    expect((await baixar(chefe, foto)).status).toBe(200);
  });

  it('o privado só sai para Staff, administradores, o próprio jogador e quem criou: na lista, no anexo e para escrever', async () => {
    const trovao = await s.pessoa(chefe, 'trovao');
    await chefe.post(`/api/admin/usuarios/${trovao.id}/jogador`, { jogador: 'Trovao' });
    const semJogador = await s.pessoa(chefe, 'visita');
    const foto = await enviar(coach, arquivoDe('png', 500));
    const daPipoca = await criado(coach, { privado: 'sim', texto: 'dela', anexo: foto });
    expect(daPipoca).toMatchObject({ jogador: 'Pipoca', privado: true });
    const doTrovao = await criado(jogadora, { jogador: 'Trovao', privado: 'sim', texto: 'dele', anexo: await enviar(jogadora, arquivoDe('png', 600)) });
    const ve = async (a: Aparelho) => [(await textos(a)).join(' '), (await baixar(a, foto)).status, (await baixar(a, doTrovao.anexo!.id)).status];

    for (const a of [chefe, coach]) expect(await ve(a)).toEqual(['dele dela', 200, 200]);
    // a jogadora vê o que é para ela e o que ela criou para outro; o outro, só o que é para ele
    expect(await ve(jogadora)).toEqual(['dele dela', 200, 200]);
    expect(await ve(trovao)).toEqual(['dele', 404, 200]);
    expect(await ve(semJogador)).toEqual(['', 404, 404]);
    // e cada um que vê sabe quem mais vê: o Player que criou, pelo jogador da conta ou, sem jogador, pelo nome dela
    for (const a of [chefe, coach, jogadora]) expect((await listar(a)).map((g) => [g.texto, g.criadorPlayer])).toEqual([['dele', 'Pipoca'], ['dela', null]]);
    expect((await listar(trovao))[0]).toMatchObject({ texto: 'dele', criadorPlayer: 'Pipoca' });
    const passagem = await s.pessoa(chefe, 'passagem');
    const dela = await criado(passagem, { privado: 'sim' });
    const criador = async () => (await listar(chefe)).find((g) => g.id === dela.id)!.criadorPlayer;
    const mudar = (acao: string) => chefe.post(`/api/admin/usuarios/${passagem.id}/${acao}`);
    expect([dela.criadorPlayer, await criador()]).toEqual([dela.criadoPor, dela.criadoPor]);
    // a Staff já está dita, e a conta bloqueada ou removida não entra mais
    for (const [acao, fica] of [['staff', null], ['player', dela.criadoPor], ['bloquear', null], ['desbloquear', dela.criadoPor], ['remover', null]] as const) {
      await mudar(acao);
      expect([acao, await criador()]).toEqual([acao, fica]);
    }
    await chefe.post(`/api/goals/${dela.id}/apagar`);
    // só ler: quem recebeu vê e não mexe, e para quem não vê é como se não existisse
    expect((await listar(jogadora)).map((g) => [g.texto, g.privado, g.mexe])).toEqual([['dele', true, true], ['dela', true, false]]);
    expect((await listar(trovao)).map((g) => [g.texto, g.mexe])).toEqual([['dele', false]]);
    for (const [caminho, corpo] of [['', FEITO], ['/progresso', { progresso: 'feito' }], ['/apagar', undefined]] as const) {
      expect(resumo(await trovao.post(`/api/goals/${daPipoca.id}${caminho}`, corpo))).toBe('404 nao_existe');
      expect(resumo(await semJogador.post(`/api/goals/${doTrovao.id}${caminho}`, corpo))).toBe('404 nao_existe');
      expect(resumo(await trovao.post(`/api/goals/${doTrovao.id}${caminho}`, corpo))).toBe('403 so_comissao');
    }
    // esconder os goals dos jogadores esconde também estes, até de quem criou
    await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'goals.jogadores' });
    expect(await ve(jogadora)).toEqual(['', 404, 404]);
    await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item: 'goals.jogadores' });

    // Staff muda o que ela criou, e ele continua dela; deixando de ser privado, todos veem
    const aberto = await coach.post<RespostaDoGoal>(`/api/goals/${doTrovao.id}`, { ...FEITO, jogador: 'Trovao', texto: 'dele', anexo: doTrovao.anexo!.id });
    expect(aberto.corpo.goal).toMatchObject({ privado: false, mexe: true });
    expect(await ve(semJogador)).toEqual(['dele', 404, 200]);
    expect((await listar(jogadora))[0]).toMatchObject({ texto: 'dele', mexe: true });
    // e volta a ser: some na hora
    await jogadora.post(`/api/goals/${doTrovao.id}`, { ...FEITO, jogador: 'Trovao', privado: 'sim', texto: 'dele', anexo: doTrovao.anexo!.id });
    expect(await ve(semJogador)).toEqual(['', 404, 404]);
    expect(resumo(await jogadora.post(`/api/goals/${doTrovao.id}/progresso`, { progresso: 'feito' }))).toBe('200');
    expect(resumo(await jogadora.post(`/api/goals/${doTrovao.id}/apagar`))).toBe('200');
    // o goal de antes de a conta ser guardada: só Staff e administradores mexem
    await s.sql('UPDATE goals SET dono = NULL');
    expect((await listar(jogadora)).map((g) => [g.texto, g.mexe])).toEqual([['dela', false]]);
    expect((await listar(coach)).map((g) => g.mexe)).toEqual([true]);
  });

  it('uma página aberta antes de o "privado" existir cria para todos e não muda o que já era privado', async () => {
    const velho = { jogador: 'Pipoca', lado: 'atk', texto: 'da página velha', prazo: '-', anexo: '-' };
    expect((await coach.post<RespostaDoGoal>('/api/goals', velho)).corpo.goal).toMatchObject({ privado: false });
    const { id } = await criado(coach, { privado: 'sim' });
    const mudar = async (mais: object) => (await coach.post<RespostaDoGoal>(`/api/goals/${id}`, { ...velho, ...mais })).corpo.goal;
    expect(await mudar({ jogador: 'Trovao' })).toMatchObject({ jogador: 'Trovao', privado: true, texto: 'da página velha' });
    expect(await mudar({ jogador: '-' })).toMatchObject({ jogador: null, privado: false });
  });

  it('o jogador é o mesmo com a planilha em maiúsculas ou não', async () => {
    for (const jogador of ['Pipoca', 'PIPOCA', 'pipoca', 'Pipocas']) await criado(coach, { jogador, privado: 'sim', texto: `para ${jogador}` });
    expect(await textos(jogadora)).toEqual(['para pipoca', 'para PIPOCA', 'para Pipoca']);
  });

  it('o goal privado acompanha o jogador ligado à conta, na hora', async () => {
    await criado(coach, { privado: 'sim', texto: 'dela' });
    await criado(coach, { jogador: 'Trovao', privado: 'sim', texto: 'dele' });
    expect(await textos(jogadora)).toEqual(['dela']);
    await chefe.post(`/api/admin/usuarios/${jogadora.id}/jogador`, { jogador: 'Trovao' });
    expect(await textos(jogadora)).toEqual(['dele']);
    await chefe.post(`/api/admin/usuarios/${jogadora.id}/sem-jogador`);
    expect(await textos(jogadora)).toEqual([]);
    await chefe.post(`/api/admin/usuarios/${jogadora.id}/jogador`, { jogador: 'Pipoca' });
  });

  it('quem deixa de ser Staff para de mexer nos dos outros no mesmo instante; bloqueado ou removido, em tudo', async () => {
    const goal = await criado(chefe);
    const outra = await s.pessoa(chefe, 'analista');
    const mudar = async (acao: string) => chefe.post(`/api/admin/usuarios/${outra.id}/${acao}`);
    const tentar = async () => [resumo(await outra.post(`/api/goals/${goal.id}/progresso`, { progresso: 'andando' })), resumo(await outra.get('/api/goals'))];
    await mudar('staff');
    const solto = await enviar(outra, arquivoDe('png', 300));
    expect((await baixar(outra, solto)).status).toBe(200);
    expect(await tentar()).toEqual(['200', '200']);
    await mudar('player');
    expect(await tentar()).toEqual(['403 so_comissao', '200']);
    expect((await baixar(outra, solto)).status).toBe(200); // o que ela mandou continua dela: Player também cria
    await mudar('staff');
    await mudar('bloquear');
    expect(await tentar()).toEqual(['401 sem_sessao', '401 sem_sessao']);
    expect((await baixar(outra, solto)).status).toBe(401);
    await mudar('remover');
    expect(await tentar()).toEqual(['401 sem_sessao', '401 sem_sessao']);
    // o que a pessoa mandou e não usou some com a faxina, mesmo sem a conta
    await s.andar(DIA + 1000);
    await s.faxina();
    expect([(await cadastros()).some((a) => a.id === solto), await s.guardado(solto)]).toEqual([false, 0]);
  });

  it('há um teto de goals', async () => {
    await s.sql("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 499) INSERT INTO goals (id, lado, texto, progresso, criado_em, criado_por) SELECT 'g' || i, 'atk', 'x', 'novo', i, 'x' FROM n");
    const ultimo = await criado(coach);
    expect(resumo(await criar(coach))).toBe('507 goals_demais');
    await coach.post(`/api/goals/${ultimo.id}/apagar`);
    expect(resumo(await criar(coach))).toBe('201');
  });

  it('um Player sozinho não gasta o lugar de todos: 100 goals e 1 GB de anexos por conta', async () => {
    for (const quem of [jogadora, coach]) await s.sql("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 100) INSERT INTO goals (id, lado, texto, progresso, criado_em, criado_por, dono) SELECT ? || i, 'atk', 'x', 'novo', i, 'x', ? FROM n", quem.id, quem.id);
    expect(resumo(await criar(jogadora))).toBe('507 goals_demais');
    expect(resumo(await criar(coach))).toBe('201');
    await jogadora.post(`/api/goals/${jogadora.id}1/apagar`);
    expect(resumo(await criar(jogadora))).toBe('201');

    // o que já está em goals conta; o dos outros, não
    const guardar = (quem: Pessoa) => s.sql("INSERT INTO anexos (id, goal_id, dono, nome, tamanho, chegou, criado_em) VALUES (?, ?, ?, 'a', ?, 0, 1)", `a${quem.id}`, `${quem.id}2`, quem.id, 1024 * MB - 50);
    for (const quem of [jogadora, coach]) await guardar(quem);
    expect(resumo(await comecarEnvio(jogadora, 'a.png', 51))).toBe('507 sem_espaco');
    expect(resumo(await comecarEnvio(jogadora, 'a.png', 50))).toBe('201');
    expect(resumo(await comecarEnvio(coach, 'a.png', 51))).toBe('201');
    await s.sql('DELETE FROM anexos');
  });
});

describe('os anexos', () => {
  beforeAll(comecar);
  afterAll(() => s.parar());
  beforeEach(async () => {
    await s.apagarFalha(false);
    for (const { id } of await listar(chefe)) await chefe.post(`/api/goals/${id}/apagar`);
    await s.sql('UPDATE anexos SET saindo = 1');
    await s.faxina();
    expect(await cadastros()).toEqual([]);
  });

  it('um arquivo em três pedaços volta igual, inteiro e em partes', async () => {
    const video = arquivoDe('mp4', 9 * MB + 123);
    const id = await enviar(coach, video, 'entrada no B.mp4');
    const goal = await criado(coach, { anexo: id });
    expect(goal.anexo).toEqual({ id, tipo: 'video', nome: 'entrada no B.mp4', tamanho: video.length });
    expect((await listar(jogadora))[0]).toEqual({ ...goal, mexe: false });
    expect(await s.guardado(id)).toBe(video.length);

    const inteiro = await baixar(jogadora, id);
    expect([inteiro.status, inteiro.bytes.length, iguais(inteiro.bytes, video)]).toEqual([200, video.length, true]);
    const esperados = {
      'Content-Type': 'video/mp4', 'Content-Length': String(video.length), 'Accept-Ranges': 'bytes', ETag: `"${id}"`, 'Cache-Control': 'private, no-cache, no-transform',
      'Content-Disposition': `inline; filename="entrada no B.mp4"; filename*=UTF-8''entrada%20no%20B.mp4`, 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Range': null, 'Content-Encoding': null, 'Set-Cookie': null,
    };
    for (const [nome, valor] of Object.entries(esperados)) expect([nome, inteiro.h.get(nome)]).toEqual([nome, valor]);

    const fim = video.length - 1;
    const partes: [string, number, number][] = [
      ['bytes=0-1', 0, 1], // o que o Safari pede primeiro
      ['bytes=0-', 0, PARTE - 1],
      [`bytes=0-${fim}`, 0, PARTE - 1],
      [`bytes=${MB - 3}-${MB + 2}`, MB - 3, MB + 2], // de uma linha para a outra
      [`bytes=${4 * MB}-${4 * MB}`, 4 * MB, 4 * MB],
      [`bytes=${2 * MB + 7}-`, 2 * MB + 7, 2 * MB + 7 + PARTE - 1],
      [`bytes=${8 * MB}-`, 8 * MB, fim],
      ['bytes=-50', fim - 49, fim],
      [`bytes=${fim}-${fim + 999}`, fim, fim],
    ];
    for (const [pedido, de, ate] of partes) {
      const r = await baixar(jogadora, id, { Range: pedido });
      expect([pedido, r.status, r.h.get('Content-Range'), r.h.get('Content-Length')]).toEqual([pedido, 206, `bytes ${de}-${ate}/${video.length}`, String(ate - de + 1)]);
      expect([pedido, iguais(r.bytes, video.slice(de, ate + 1))]).toEqual([pedido, true]);
    }
    for (const pedido of [`bytes=${video.length}-`, `bytes=${video.length + 5}-${video.length + 9}`, 'bytes=-0']) {
      const r = await baixar(jogadora, id, { Range: pedido });
      expect([pedido, r.status, r.h.get('Content-Range'), r.bytes.length]).toEqual([pedido, 416, `bytes */${video.length}`, 0]);
    }

    // a cópia que o navegador tem serve, desde que a pessoa continue podendo ver
    for (const tem of [`"${id}"`, `W/"${id}"`, `"outro", "${id}"`]) {
      const r = await baixar(jogadora, id, { 'If-None-Match': tem, Range: 'bytes=0-9' });
      expect([r.status, r.h.get('ETag'), r.bytes.length]).toEqual([304, `"${id}"`, 0]);
    }
    expect((await baixar(jogadora, id, { 'If-None-Match': '"outro"', Range: 'bytes=0-9' })).status).toBe(206);
    expect((await baixar(jogadora, id, { 'If-Range': `"${id}"`, Range: 'bytes=0-9' })).status).toBe(206);
    expect((await baixar(jogadora, id, { 'If-Range': '"outro"', Range: 'bytes=0-9' })).status).toBe(200);
    const so = await baixar(jogadora, id, { Range: 'bytes=0-9' }, 'HEAD');
    expect([so.status, so.h.get('Content-Length'), so.bytes.length]).toEqual([200, String(video.length), 0]);
    expect((await baixar(s.aparelho(), id, { 'If-None-Match': `"${id}"` })).status).toBe(401);
    await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'goals' });
    expect((await baixar(jogadora, id, { 'If-None-Match': `"${id}"` })).status).toBe(404);
    await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item: 'goals' });
  });

  it('fora de ordem, repetido, curto ou maior que o dito', async () => {
    const foto = arquivoDe('png', 4 * MB + 1000);
    const { id, pedaco } = (await comecarEnvio(coach, 'a.png', foto.length)).corpo;
    expect(pedaco).toBe(4 * MB);
    const [um, dois] = [foto.slice(0, pedaco), foto.slice(pedaco)];
    expect(resumo(await mandar(coach, id, 1, dois))).toBe('409 envio_incompleto'); // o segundo antes do primeiro
    expect(resumo(await mandar(coach, id, 0, um.slice(1000)))).toBe('409 envio_incompleto');
    expect(resumo(await mandar(coach, id, 0, new Uint8Array(0)))).toBe('409 envio_incompleto');
    expect([await s.guardado(id), (await baixar(coach, id)).status, resumo(await criar(coach, { anexo: id }))]).toEqual([0, 404, '409 envio_incompleto anexo']);

    expect(resumo(await mandar(coach, id, 0, um))).toBe('200');
    expect((await baixar(coach, id)).status).toBe(404); // ainda pela metade
    expect(resumo(await criar(coach, { anexo: id }))).toBe('409 envio_incompleto anexo');
    // de novo, e até com outro conteúdo: responde que chegou e não muda o que está guardado
    expect(resumo(await mandar(coach, id, 0, um))).toBe('200');
    expect(resumo(await mandar(coach, id, 0, arquivoDe('html', pedaco)))).toBe('200');
    expect(resumo(await mandar(coach, id, 1, dois))).toBe('200');
    expect(resumo(await mandar(coach, id, 1, arquivoDe('html', 1000)))).toBe('200');
    expect(resumo(await mandar(coach, id, 2, dois))).toBe('413 grande_demais'); // depois do fim
    for (const n of ['x', '-1', '1e3', '9'.repeat(20)]) expect(resumo(await mandar(coach, id, n, dois))).toBe('400 pedido_invalido');
    expect(iguais((await baixar(coach, id)).bytes, foto)).toBe(true);

    // o banco caiu antes de anotar que o pedaço chegou: mandar de novo acerta a conta
    await s.sql('UPDATE anexos SET chegou = 0, tipo = NULL, formato = NULL WHERE id = ?', id);
    expect(resumo(await mandar(coach, id, 0, um))).toBe('200');
    expect(iguais((await baixar(coach, id)).bytes, foto)).toBe(true);
    expect((await criado(coach, { anexo: id })).anexo?.tipo).toBe('imagem');
    // já num goal, o envio acabou
    expect(resumo(await mandar(coach, id, 1, dois))).toBe('404 nao_existe');
    expect(resumo(await coach.post(`/api/goals/anexos/${id}/apagar`))).toBe('404 nao_existe');
    expect(resumo(await criar(coach, { anexo: id }))).toBe('409 envio_incompleto anexo');
    expect(await listar(coach)).toHaveLength(1);

    // maior que o dito: o envio inteiro é jogado fora
    const outro = (await comecarEnvio(coach, 'b.png', 1000)).corpo.id;
    expect(resumo(await mandar(coach, outro, 0, arquivoDe('png', 1001)))).toBe('413 grande_demais');
    expect(resumo(await mandar(coach, outro, 0, arquivoDe('png', 1000)))).toBe('404 nao_existe');
    expect((await cadastros()).map((a) => a.id)).toEqual([id]);
  });

  it('o tipo sai dos primeiros bytes, e cada um tem o seu tamanho máximo', async () => {
    for (const [nome, tipo] of [['foto.png', 'html'], ['desenho.svg', 'html']] as const) {
      const { id } = (await comecarEnvio(coach, nome, 200)).corpo;
      expect(resumo(await mandar(coach, id, 0, arquivoDe(tipo, 200)))).toBe('415 tipo_de_arquivo');
      expect([await cadastros(), await s.guardado(id)]).toEqual([[], 0]);
    }
    // um PDF com nome de vídeo é um PDF
    const pdf = await enviar(coach, arquivoDe('pdf', 300), 'filme.mp4');
    const { h } = await baixar(coach, pdf);
    expect([h.get('Content-Type'), h.get('Content-Disposition')]).toEqual(['application/pdf', `inline; filename="filme.pdf"; filename*=UTF-8''filme.pdf`]);

    for (const [tipo, limite] of [['png', MAXIMO_DO_ANEXO.imagem], ['pdf', MAXIMO_DO_ANEXO.pdf]] as const) {
      const { id } = (await comecarEnvio(coach, 'a', limite + 1)).corpo; // no começo ainda não se sabe o que é
      expect([tipo, resumo(await mandar(coach, id, 0, arquivoDe(tipo, 4 * MB)))]).toEqual([tipo, '413 grande_demais']);
      const certo = (await comecarEnvio(coach, 'a', limite)).corpo.id;
      expect([tipo, resumo(await mandar(coach, certo, 0, arquivoDe(tipo, 4 * MB)))]).toEqual([tipo, '200']);
    }
    expect(resumo(await comecarEnvio(coach, 'a.mp4', MAXIMO_DO_ANEXO.video + 1))).toBe('413 grande_demais');
    expect(resumo(await comecarEnvio(coach, 'a.mp4', MAXIMO_DO_ANEXO.video))).toBe('201');
    for (const tamanho of ['0', '-5', '1.5', '1e3', ' 7', 'x', '']) expect([tamanho, resumo(await comecarEnvio(coach, 'a', tamanho))]).toEqual([tamanho, '400 campo_invalido tamanho']);
    for (const nome of ['', '  ', '\u0000', '///']) expect([nome, resumo(await comecarEnvio(coach, nome, 5))]).toEqual([nome, '400 campo_invalido nome']);
  });

  it('nome com acento, aspas ou quebra de linha não quebra a resposta', async () => {
    const id = await enviar(coach, arquivoDe('png', 50), ' Ação "B"\r\nSet-Cookie: a=1; é/../50%\u202e.PNG ');
    const goal = await criado(coach, { anexo: id });
    expect(goal.anexo?.nome).toBe('Ação "B" Set-Cookie: a=1; é .. 50% .PNG');
    const { h } = await baixar(coach, id);
    expect(h.get('Content-Disposition')).toBe(
      `inline; filename="A__o _B_ Set-Cookie_ a_1_ _ .. 50_ .PNG"; filename*=UTF-8''A%C3%A7%C3%A3o%20%22B%22%20Set-Cookie%3A%20a%3D1%3B%20%C3%A9%20..%2050%25%20.PNG`,
    );
    expect(h.getSetCookie()).toEqual([]);
    // comprido demais: corta no meio e a extensão fica, sem partir um emoji
    const comprido = await enviar(coach, arquivoDe('png', 50), `${'😀'.repeat(200)}.png`);
    const { anexo } = await criado(coach, { anexo: comprido });
    expect(anexo!.nome).toBe(`${'😀'.repeat(58)}.png`);
    expect((await baixar(coach, comprido)).status).toBe(200);
  });

  it('trocar e tirar o anexo apaga o que saiu; o mesmo id continua', async () => {
    const [um, dois] = [await enviar(coach, arquivoDe('png', 100)), await enviar(coach, arquivoDe('pdf', 200), 'plano.pdf')];
    const goal = await criado(coach, { anexo: um });
    const mudar = (a: Aparelho, mais: object) => a.post<RespostaDoGoal>(`/api/goals/${goal.id}`, { ...FEITO, ...mais });
    // outra pessoa da comissão muda o texto e o anexo de quem criou continua
    expect((await mudar(chefe, { anexo: um, texto: 'Outro' })).corpo.goal.anexo?.id).toBe(um);
    // o envio de um não serve para o outro, e a recusa não mexe no goal
    expect(resumo(await mudar(chefe, { anexo: dois, texto: 'Nada' }))).toBe('409 envio_incompleto anexo');
    expect((await listar(coach))[0]).toMatchObject({ texto: 'Outro', anexo: { id: um } });

    expect((await mudar(coach, { anexo: dois })).corpo.goal.anexo).toEqual({ id: dois, tipo: 'pdf', nome: 'plano.pdf', tamanho: 200 });
    expect([(await baixar(coach, um)).status, await s.guardado(um), (await baixar(jogadora, dois)).status]).toEqual([404, 0, 200]);
    expect((await mudar(coach, { anexo: '-' })).corpo.goal.anexo).toBeNull();
    expect([(await baixar(coach, dois)).status, await s.guardado(dois), await cadastros()]).toEqual([404, 0, []]);

    // apagar o goal leva o anexo
    const tres = await enviar(coach, arquivoDe('png', 100));
    const outro = await criado(coach, { anexo: tres });
    expect(await s.guardado(tres)).toBe(100);
    await chefe.post(`/api/goals/${outro.id}/apagar`);
    expect([(await baixar(coach, tres)).status, await s.guardado(tres), await cadastros()]).toEqual([404, 0, []]);
  });

  it('solto, só quem mandou vê; cada pessoa tem no máximo três, e dá para desistir', async () => {
    const meus: string[] = [];
    for (let i = 0; i < 3; i++) meus.push(await enviar(coach, arquivoDe('png', 100 + i)));
    for (const [a, status] of [[coach, 200], [chefe, 404], [jogadora, 404]] as const) expect((await baixar(a, meus[0]!)).status).toBe(status);
    expect(resumo(await mandar(chefe, meus[0]!, 0, arquivoDe('png', 100)))).toBe('404 nao_existe');
    expect(resumo(await chefe.post(`/api/goals/anexos/${meus[0]}/apagar`))).toBe('404 nao_existe');
    expect(resumo(await criar(chefe, { anexo: meus[0] }))).toBe('409 envio_incompleto anexo');

    await enviar(chefe, arquivoDe('png', 100)); // o dos outros não conta
    expect(await cadastros()).toHaveLength(4);
    meus.push(await enviar(coach, arquivoDe('png', 103)));
    expect(await Promise.all(meus.map((id) => baixar(coach, id).then((r) => r.status)))).toEqual([404, 200, 200, 200]);
    expect(await s.guardado(meus[0]!)).toBe(0);
    // o que já está num goal não entra na conta
    await criado(coach, { anexo: meus[1] });
    await enviar(coach, arquivoDe('png', 104));
    expect((await baixar(coach, meus[2]!)).status).toBe(200);

    expect(resumo(await coach.post(`/api/goals/anexos/${meus[2]}/apagar`))).toBe('200');
    expect([(await baixar(coach, meus[2]!)).status, await s.guardado(meus[2]!)]).toEqual([404, 0]);
    expect(resumo(await coach.post(`/api/goals/anexos/${meus[2]}/apagar`))).toBe('404 nao_existe');
  });

  it('a faxina leva os esquecidos depois de um dia; se apagar falhar, o cadastro fica e ela tenta de novo', async () => {
    const [esquecido, pelaMetade, usado] = [await enviar(coach, arquivoDe('png', 100)), (await comecarEnvio(coach, 'b.png', 5 * MB)).corpo.id, await enviar(coach, arquivoDe('png', 300))];
    await mandar(coach, pelaMetade, 0, arquivoDe('png', 4 * MB));
    const goal = await criado(coach, { anexo: usado });
    await s.faxina();
    expect(await cadastros()).toHaveLength(3);

    await s.andar(DIA + 1000);
    await s.apagarFalha(true);
    await s.faxina();
    expect(await cadastros()).toEqual([{ id: esquecido, saindo: 1 }, { id: pelaMetade, saindo: 1 }, { id: usado, saindo: 0 }]);
    expect([(await baixar(coach, esquecido)).status, resumo(await criar(coach, { anexo: esquecido })), await s.guardado(esquecido)]).toEqual([404, '409 envio_incompleto anexo', 100]);
    // apagar o goal dá certo para a pessoa mesmo assim
    expect(resumo(await coach.post(`/api/goals/${goal.id}/apagar`))).toBe('200');
    expect([await listar(coach), (await baixar(coach, usado)).status, await s.guardado(usado)]).toEqual([[], 404, 300]);

    await s.apagarFalha(false);
    await s.faxina();
    expect([await cadastros(), await s.guardado(esquecido), await s.guardado(pelaMetade), await s.guardado(usado)]).toEqual([[], 0, 0, 0]);
  });

  it('os anexos somados têm um teto, e o que ainda não foi apagado de verdade conta', async () => {
    const cheio = 4096 * MB - 1000;
    await s.sql("INSERT INTO anexos (id, dono, nome, tamanho, criado_em, saindo) VALUES ('grande', 'x', 'x', ?, 1, 1)", cheio);
    expect(resumo(await comecarEnvio(coach, 'a.png', 1001))).toBe('507 sem_espaco');
    const ids: string[] = [];
    for (const tamanho of [600, 200, 200]) ids.push((await comecarEnvio(coach, 'a.png', tamanho)).corpo.id);
    expect(resumo(await comecarEnvio(chefe, 'a.png', 1))).toBe('507 sem_espaco');
    // o que sai para dar lugar a este já não conta; recusado, nada sai
    expect(resumo(await comecarEnvio(coach, 'a.png', 601))).toBe('507 sem_espaco');
    expect((await cadastros()).map((a) => a.id)).toEqual(['grande', ...ids]);
    expect(resumo(await comecarEnvio(coach, 'a.png', 600))).toBe('201');
  });

  /** Um corpo que manda um pouco, espera e só depois manda o resto. */
  function devagar(bytes: Uint8Array): { corpo: ReadableStream<Uint8Array>; soltar: () => void } {
    let soltar = (): void => undefined;
    const espera = new Promise<void>((ok) => (soltar = ok));
    const corpo = new ReadableStream<Uint8Array>({
      async start(c) {
        c.enqueue(bytes.slice(0, 1000));
        await espera;
        c.enqueue(bytes.slice(1000));
        c.close();
      },
    });
    return { corpo, soltar };
  }

  it('enquanto um pedaço vem devagar o site atende os outros; apagado no meio, o que chega depois não fica', async () => {
    const foto = arquivoDe('png', 3 * MB);
    const meio: [string, (id: string) => Promise<unknown>, string][] = [
      ['apagar', (id) => coach.post(`/api/goals/anexos/${id}/apagar`), '404 nao_existe'],
      // quem mandou de novo já tinha desistido do primeiro: ele para ali, e não fica na memória
      ['mandar de novo', (id) => mandar(coach, id, 0, foto), '409 envio_incompleto'],
      ['deixar de ver a aba', () => chefe.post('/api/admin/visao/esconder', { papel: 'staff', item: 'goals' }), '404 nao_existe'],
    ];
    for (const [nome, fazer, esperado] of meio) {
      const { id } = (await comecarEnvio(coach, 'a.png', foto.length)).corpo;
      const { corpo, soltar } = devagar(foto);
      let acabou = false;
      const envio = mandar(coach, id, 0, corpo).finally(() => (acabou = true));
      await esperar(100);
      expect(await listar(jogadora)).toEqual([]);
      expect([nome, acabou]).toEqual([nome, false]);
      await fazer(id);
      soltar();
      expect([nome, resumo(await envio)]).toEqual([nome, esperado]);
      if (nome === 'apagar') expect([await cadastros(), await s.guardado(id)]).toEqual([[], 0]);
      if (nome === 'mandar de novo') expect(iguais((await baixar(coach, id)).bytes, foto)).toBe(true);
    }
    await chefe.post('/api/admin/visao/mostrar', { papel: 'staff', item: 'goals' });
  });

  it('dois goals com o mesmo envio ao mesmo tempo: um fica com ele, o outro é recusado inteiro', async () => {
    const id = await enviar(coach, arquivoDe('png', 100));
    const dois = await Promise.all([1, 2].map((i) => criar(coach, { anexo: id, texto: `goal ${i}` })));
    expect(dois.map(resumo).sort()).toEqual(['201', '409 envio_incompleto anexo']);
    expect(await listar(coach)).toHaveLength(1);
  });
});

it('a parte pedida de um arquivo de 100 bytes', () => {
  const casos: [string, ReturnType<typeof lerFaixa>][] = [
    ['bytes=0-', { de: 0, ate: 99 }], ['bytes=10-19', { de: 10, ate: 19 }], ['BYTES=99-500', { de: 99, ate: 99 }], ['bytes=-10', { de: 90, ate: 99 }], ['bytes=-500', { de: 0, ate: 99 }],
    ['bytes=100-', 'fora'], ['bytes=100-200', 'fora'], ['bytes=-0', 'fora'],
    // o que não se entende é como não pedir: vai inteiro
    ['', null], ['bytes=-', null], ['bytes=9-5', null], ['bytes=a-b', null], ['bytes=0-1,5-6', null], ['linhas=0-1', null], ['bytes=1e1-20', null], [`bytes=${'9'.repeat(30)}-`, null],
  ];
  for (const [pedido, parte] of casos) expect([pedido, lerFaixa(pedido, 100)]).toEqual([pedido, parte]);
});

it('ao salvar, a extensão é a do que o arquivo é de verdade', () => {
  const casos: [string, string, string][] = [
    ['a.jpeg', 'image/jpeg', 'a.jpeg'], ['a.PNG', 'image/webp', 'a.webp'], ['pagina.html', 'image/png', 'pagina.html.png'], ['sem ponto', 'application/pdf', 'sem ponto.pdf'],
    ['clipe.mov', 'video/mp4', 'clipe.mov'], ['.png', 'image/png', '.png'], ['v1.2', 'application/pdf', 'v1.2.pdf'],
  ];
  for (const [nome, formato, salvo] of casos) expect(disposicao(nome, formato)).toBe(`inline; filename="${salvo}"; filename*=UTF-8''${encodeURIComponent(salvo)}`);
});

it('os arquivos que o site aceita', () => {
  const de = (texto: string) => formatoDoArquivo(new Uint8Array(Buffer.from(texto, 'latin1')))?.formato ?? null;
  expect([de('\xff\xd8\xff\xe0'), de('GIF89a'), de('RIFF1234WEBPVP8 '), de('\x1a\x45\xdf\xa3'), de('\x00\x00\x00\x14ftypqt  ')]).toEqual(['image/jpeg', 'image/gif', 'image/webp', 'video/webm', 'video/mp4']);
  for (const texto of ['', '<svg xmlns="http://www.w3.org/2000/svg">', '<html>', 'RIFF1234WAVE', ' %PDF-1.4', '\x00\x00\x00\x18ftypheic', '\x00\x00\x00\x18ftypavif', 'PK\x03\x04', '<!--ftypisom--><html>']) expect([texto, de(texto)]).toEqual([texto, null]);
  // a mesma caixa guarda vídeo, som e foto: só o vídeo entra
  const marcas = (lista: string[]) => lista.filter((marca) => de(`\x00\x00\x00\x20ftyp${marca}`) !== null);
  const deVideo = ['isom', 'iso2', 'iso6', 'mp41', 'mp42', 'avc1', 'M4V ', 'qt  ', '3gp4', '3gp5', '3g2a', 'dash', 'MSNV', 'XAVC'];
  expect(marcas(deVideo)).toEqual(deVideo);
  expect(marcas(['M4A ', 'M4B ', 'heic', 'HEIC', 'mif1', 'hevc', 'avif', 'AVIF', 'jp2 ', 'crx ', '    '])).toEqual([]);
});
