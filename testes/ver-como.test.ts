/** O administrador vê o site como Player ou Staff: recebe o mesmo que uma conta daquele tipo, e nada é gravado. */
import { beforeEach, describe, expect, it } from 'vitest';
import { inventar } from '../ferramentas/inventar.ts';
import { type PapelDoPedido, type Remessa, type RespostaEu, type RespostaSituacaoDosDados, VER_COMO } from '../shared/contrato';
import type { RespostaDoGoal, RespostaGoals } from '../shared/goals';
import type { Item } from '../shared/visao';
import { type Aparelho, type Servidor, subir } from './servidor';

let s: Servidor;
let chefe: Aparelho;
let jogadora: Aparelho & { id: string };
let analista: Aparelho & { id: string };
const inteira = inventar({ mapas: 20 });
const como = (papel: string) => ({ [VER_COMO]: papel });

const criar = async (a: Aparelho, texto: string, mais: object = {}) =>
  (await a.post<RespostaDoGoal>('/api/goals', { jogador: '-', privado: 'nao', lado: 'ambos', texto, prazo: '-', anexo: '-', ...mais })).corpo.goal;
const dadosDe = async (a: Aparelho, cabecalhos: Record<string, string> = {}) => {
  const r = await a.cru('GET', '/api/dados', undefined, cabecalhos);
  return { versao: r.headers.get('ETag'), remessa: (await r.json()) as Remessa };
};
const euDe = async (a: Aparelho, cabecalhos: Record<string, string> = {}) => (await a.get<RespostaEu>('/api/eu', cabecalhos)).corpo;
const situacaoDe = async (a: Aparelho, cabecalhos: Record<string, string> = {}) => (await a.get<RespostaSituacaoDosDados>('/api/dados/situacao', cabecalhos)).corpo;
const textosDe = async (a: Aparelho, cabecalhos: Record<string, string> = {}) => (await a.get<RespostaGoals>('/api/goals', cabecalhos)).corpo.goals.map((g) => [g.texto, g.mexe]).sort();

describe('ver o site como Player ou Staff', () => {
  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    analista = await s.pessoa(chefe, 'analista');
    await chefe.post(`/api/admin/usuarios/${analista.id}/staff`);
    await (await s.planilha(chefe)).mandar(inteira);
    const itens: [PapelDoPedido, Item][] = [['player', 'jogadores'], ['player', 'mapas.bans'], ['player', 'tabela'], ['player', 'inicio.agenda'], ['staff', 'tabela']];
    for (const [papel, item] of itens) await chefe.post('/api/admin/visao/esconder', { papel, item });
    return () => s.parar();
  });

  it('os dados, o que está escondido e a agenda são os da conta daquele tipo', async () => {
    const contas = [['player', jogadora], ['staff', analista]] as const;
    for (const [papel, conta] of contas) {
      expect(await dadosDe(chefe, como(papel))).toEqual(await dadosDe(conta));
      expect(await situacaoDe(chefe, como(papel))).toEqual(await situacaoDe(conta));
      expect((await chefe.get('/api/agenda', como(papel))).status).toBe((await conta.get('/api/agenda')).status);
      const [vendo, dela] = [await euDe(chefe, como(papel)), await euDe(conta)];
      expect(vendo).toEqual({ ...dela, pessoa: { id: '', nome: 'Dona Chefe', login: 'chefe', papel, jogador: null }, vendo: true });
      expect(vendo.escondidos.length).toBeGreaterThan(0);
    }
    expect((await dadosDe(chefe, como('player'))).remessa).not.toEqual(inteira);
    // sem o cabeçalho, ele continua vendo tudo
    expect((await dadosDe(chefe)).remessa).toEqual(inteira);
    const dele = await euDe(chefe);
    expect(dele).toMatchObject({ pessoa: { papel: 'admin', dono: true }, escondidos: [], admin: { esperando: 0 } });
    expect(dele).not.toHaveProperty('vendo');
  });

  it('o goal privado que ele mesmo criou não aparece como Player, e nenhum é dele para mexer', async () => {
    const nome = 'Pipoca';
    await criar(chefe, 'do time');
    await criar(chefe, 'dela, à vista', { jogador: nome });
    await criar(chefe, 'só dela', { jogador: nome, privado: 'sim' });
    expect(await textosDe(chefe)).toHaveLength(3);
    expect(await textosDe(chefe, como('player'))).toEqual([['dela, à vista', false], ['do time', false]]);
    expect(await textosDe(chefe, como('player'))).toEqual(await textosDe(jogadora));
    expect(await textosDe(chefe, como('staff'))).toEqual(await textosDe(analista));
    // ligado a um jogador, ele também vê como um Player qualquer, e não como aquele jogador
    const { id } = (await euDe(chefe)).pessoa;
    await chefe.post(`/api/admin/usuarios/${id}/jogador`, { jogador: nome });
    expect(await textosDe(chefe, como('player'))).toHaveLength(2);
    expect((await euDe(chefe, como('player'))).pessoa.jogador).toBeNull();
  });

  it('nada é gravado: nem goal, nem progresso, nem anexo; a conta e a administração continuam as dele', async () => {
    const goal = await criar(chefe, 'do time');
    const novo = { jogador: '-', privado: 'nao', lado: 'ambos', texto: 'não entra', prazo: '-', anexo: '-' };
    for (const papel of ['player', 'staff']) {
      const escritas: [string, object][] = [
        ['/api/goals', novo],
        [`/api/goals/${goal.id}`, novo],
        [`/api/goals/${goal.id}/progresso`, { progresso: 'feito' }],
        [`/api/goals/${goal.id}/apagar`, {}],
        ['/api/goals/anexos', { nome: 'a.png', tamanho: '10' }],
        ['/api/goals/anexos/nada/pedacos/0', {}],
        ['/api/goals/anexos/nada/apagar', {}],
      ];
      for (const [caminho, corpo] of escritas) {
        const r = await chefe.post(caminho, corpo, como(papel));
        expect([caminho, r.status, r.corpo.erro]).toEqual([caminho, 403, 'so_olhar']);
      }
      expect((await chefe.get('/api/admin/usuarios', como(papel))).status).toBe(200);
    }
    // um pedaço inteiro de vídeo também recebe a resposta, em vez de a conexão cair no meio
    const pedaco = new Uint8Array(4 * 1024 * 1024);
    for (const [quem, status, erro] of [[chefe, 403, 'so_olhar'], [s.aparelho(), 401, 'sem_sessao']] as const) {
      const r = await quem.post('/api/goals/anexos/nada/pedacos/0', pedaco, como('player'));
      expect([r.status, r.corpo.erro]).toEqual([status, erro]);
    }
    expect((await chefe.get<RespostaGoals>('/api/goals')).corpo.goals).toEqual([goal]);
    expect(await s.sql('SELECT id FROM anexos')).toEqual([]);
    expect((await chefe.post('/api/sair', {}, como('player'))).status).toBe(200);
    expect((await chefe.get('/api/eu', como('player'))).status).toBe(401);
  });

  it('só vale para administrador: de Player, de Staff, sem sessão ou com outro valor, é como se não viesse', async () => {
    for (const conta of [jogadora, analista]) {
      for (const valor of ['player', 'staff', 'admin']) {
        expect(await euDe(conta, como(valor))).toEqual(await euDe(conta));
        expect(await dadosDe(conta, como(valor))).toEqual(await dadosDe(conta));
        expect((await conta.get('/api/admin/usuarios', como(valor))).status).toBe(403);
      }
    }
    expect((await jogadora.post('/api/goals', { jogador: '-', privado: 'nao', lado: 'ambos', texto: 'entra', prazo: '-', anexo: '-' }, como('staff'))).status).toBe(201);
    for (const valor of ['admin', 'dono', '', 'Player', 'player,staff', '__proto__']) expect(await euDe(chefe, como(valor))).toEqual(await euDe(chefe));
    expect((await s.aparelho().get('/api/eu', como('player'))).status).toBe(401);
    // quem deixa de ser administrador no meio da visita passa a ser quem é, na hora
    const outro = await s.pessoa(chefe, 'outro');
    await chefe.post(`/api/admin/usuarios/${outro.id}/admin`);
    expect(await euDe(outro, como('staff'))).toMatchObject({ vendo: true, pessoa: { papel: 'staff' } });
    await chefe.post(`/api/admin/usuarios/${outro.id}/player`);
    const depois = await euDe(outro, como('staff'));
    expect(depois).toMatchObject({ pessoa: { papel: 'player' } });
    expect(depois).not.toHaveProperty('vendo');
  });
});
