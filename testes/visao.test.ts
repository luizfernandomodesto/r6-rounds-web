/** O administrador escolhe o que Player e Staff veem: o que ele esconde não sai do servidor. */
import { beforeEach, describe, expect, it } from 'vitest';
import { versaoDe } from '../ferramentas/assinar.ts';
import { inventar } from '../ferramentas/inventar.ts';
import type { Remessa, RespostaEu, RespostaRegistro, RespostaSituacaoDosDados, RespostaVisao } from '../shared/contrato';
import { cortarRemessa } from '../shared/corte';
import { type Item, partesAVista, TELAS } from '../shared/visao';
import { type Aparelho, type Planilha, type Servidor, subir } from './servidor';

let s: Servidor;
let chefe: Aparelho;
let jogadora: Aparelho & { id: string };
let analista: Aparelho & { id: string };
let planilha: Planilha;
const inteira = inventar({ mapas: 40 });

const esconder = (papel: string, item: string) => chefe.post<RespostaVisao>('/api/admin/visao/esconder', { papel, item });
const mostrar = (papel: string, item: string) => chefe.post<RespostaVisao>('/api/admin/visao/mostrar', { papel, item });
const dadosDe = async (a: Aparelho, versao?: string) => {
  const r = await a.cru('GET', '/api/dados', undefined, versao ? { 'If-None-Match': `"${versao}"` } : {});
  return { status: r.status, versao: (r.headers.get('ETag') ?? '').slice(1, -1), remessa: r.status === 200 ? ((await r.json()) as Remessa) : null };
};
const situacaoDe = async (a: Aparelho) => (await a.get<RespostaSituacaoDosDados>('/api/dados/situacao')).corpo;
const semOs = (...itens: Item[]) => cortarRemessa(inteira, partesAVista(new Set(itens)));

describe('o que cada tipo de conta vê', () => {
  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    analista = await s.pessoa(chefe, 'analista');
    expect((await chefe.post(`/api/admin/usuarios/${analista.id}/staff`)).status).toBe(200);
    planilha = await s.planilha(chefe);
    await planilha.mandar(inteira);
    return () => s.parar();
  });

  it('no começo, todos veem tudo menos as partidas oficiais, que nascem só para administradores; o escondido some só para o tipo escolhido, e o administrador vê sempre tudo', async () => {
    expect((await chefe.get<RespostaVisao>('/api/admin/visao')).corpo).toEqual({ escondidos: { player: ['partidas'], staff: ['partidas'] } });
    for (const a of [chefe, jogadora, analista]) expect((await dadosDe(a)).remessa).toEqual(inteira);

    // o que usa kills e mortes de cada jogador
    const comKills: Item[] = ['jogadores', 'mapas', 'geral.bombsJogadores', 'geral.operadores', 'strats.jogadores', 'round', 'tabela'];
    for (const item of comKills) await esconder('player', item);
    expect((await chefe.get<RespostaVisao>('/api/admin/visao')).corpo).toEqual({ escondidos: { player: [...comKills, 'partidas'].sort(), staff: ['partidas'] } });

    const dela = (await dadosDe(jogadora)).remessa!;
    expect(dela).toEqual(semOs(...comKills));
    const { linhas } = dela.tabelas.rounds;
    const colunasDeKills = linhas[0]!.flatMap((t, i) => (/(Kills|Died)$/.test(t) ? [i] : []));
    expect(colunasDeKills).toHaveLength(10);
    expect(linhas.slice(1).flatMap((l) => colunasDeKills.map((i) => l[i] ?? '')).filter(Boolean)).toEqual([]);
    expect(dela.tabelas.eventos.linhas).toHaveLength(1);
    for (const a of [chefe, analista]) expect((await dadosDe(a)).remessa).toEqual(inteira);

    expect((await jogadora.get<RespostaEu>('/api/eu')).corpo.escondidos).toEqual([...comKills, 'partidas'].sort());
    expect((await analista.get<RespostaEu>('/api/eu')).corpo.escondidos).toEqual(['partidas']);
    expect((await chefe.get<RespostaEu>('/api/eu')).corpo.escondidos).toEqual([]);

    // quem muda de tipo passa a ver o do tipo novo, na hora
    await chefe.post(`/api/admin/usuarios/${jogadora.id}/staff`);
    expect((await dadosDe(jogadora)).remessa).toEqual(inteira);
  });

  it('a versão muda com o que se vê: a tela aberta percebe e a cópia antiga não serve', async () => {
    const antes = await situacaoDe(jogadora);
    expect(antes).toMatchObject({ versao: versaoDe(JSON.stringify(inteira)), escondidos: ['partidas'] });
    await esconder('player', 'tabela');
    const depois = await situacaoDe(jogadora);
    expect(depois.escondidos).toEqual(['partidas', 'tabela']);
    expect(depois.versao).not.toBe(antes.versao);
    expect(await dadosDe(jogadora, antes.versao!)).toMatchObject({ status: 200, versao: depois.versao, remessa: semOs('tabela') });
    expect((await dadosDe(jogadora, depois.versao!)).status).toBe(304);
    // a versão inteira na mão também não rende os dados inteiros; e a cortada não rende nada a quem vê tudo
    expect((await dadosDe(chefe, depois.versao!)).remessa).toEqual(inteira);

    // com um envio novo da planilha, o corte continua
    const nova = structuredClone(inteira);
    nova.tabelas.rounds.linhas[1]![0] = 'TIME NOVO';
    await planilha.mandar(nova);
    expect((await dadosDe(jogadora, depois.versao!)).remessa).toEqual(cortarRemessa(nova, partesAVista(new Set<Item>(['tabela']))));

    await mostrar('player', 'tabela');
    expect((await dadosDe(jogadora)).remessa).toEqual(nova);
  });

  it('só com a tela dos goals à vista, nada da planilha sai: eles não vêm dela', async () => {
    for (const tela of TELAS.keys()) if (tela !== 'goals') await esconder('player', tela);
    const { remessa } = await dadosDe(jogadora);
    expect(Object.values(remessa!.tabelas).map((t) => t.linhas.length)).toEqual([1, 1, 1]);
    expect(JSON.stringify(remessa)).not.toContain(inteira.tabelas.mapas.linhas[1]![2]);
  });

  it('com tudo escondido, nada da planilha sai', async () => {
    for (const tela of TELAS.keys()) await esconder('player', tela);
    const { remessa } = await dadosDe(jogadora);
    for (const t of Object.values(remessa!.tabelas)) expect(t.linhas).toHaveLength(1);
  });

  it('só o administrador lê e muda; o que não existe é recusado e não grava nada', async () => {
    for (const a of [jogadora, analista]) {
      expect((await a.get('/api/admin/visao')).status).toBe(403);
      for (const acao of ['esconder', 'mostrar']) expect((await a.post(`/api/admin/visao/${acao}`, { papel: 'player', item: 'mapas' })).status).toBe(403);
    }
    const semSessao = s.aparelho();
    expect((await semSessao.get('/api/admin/visao')).status).toBe(401);
    expect((await semSessao.post('/api/admin/visao/esconder', { papel: 'player', item: 'mapas' })).status).toBe(401);
    // de outro site, nem com a sessão do administrador
    expect((await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'mapas' }, { Origin: 'https://outro.exemplo', 'Sec-Fetch-Site': 'cross-site' })).status).toBe(403);

    for (const [papel, item, campo] of [['admin', 'mapas', 'papel'], ['dono', 'mapas', 'papel'], ['player', 'mapas.nada', 'item'], ['player', '__proto__', 'item'], ['player', 'pessoas', 'item']]) {
      const r = await esconder(papel!, item!);
      expect([r.status, r.corpo.erro, r.corpo.campo]).toEqual([400, 'campo_invalido', campo]);
    }
    expect(await s.sql('SELECT item FROM escondidos')).toEqual([{ item: 'partidas' }, { item: 'partidas' }]);
  });

  it('fica no registro uma vez por mudança; repetir não muda nem anota', async () => {
    const r = await esconder('staff', 'mapas.bans');
    expect([r.status, r.corpo]).toEqual([200, { escondidos: { player: ['partidas'], staff: ['mapas.bans', 'partidas'] } }]);
    await esconder('staff', 'mapas.bans');
    await mostrar('staff', 'mapas.bans');
    await mostrar('staff', 'mapas.bans');
    const { eventos } = (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
    const delas = eventos.filter((e) => e.tipo === 'escondeu' || e.tipo === 'mostrou');
    expect(delas.map((e) => [e.tipo, e.quem, e.alvo, e.detalhe])).toEqual([
      ['mostrou', 'Dona Chefe', 'Staff', { item: 'mapas.bans' }],
      ['escondeu', 'Dona Chefe', 'Staff', { item: 'mapas.bans' }],
    ]);
  });
});
