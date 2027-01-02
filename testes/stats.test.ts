/** Os stats agregados no servidor de verdade: o que entra, o que é recusado, voltar atrás e quem vê o quê. */
import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { inventarStats } from '../ferramentas/inventar-stats.ts';
import type { RespostaChaveDeEnvio, RespostaRegistro, RespostaUsuarios } from '../shared/contrato';
import { contarStats, type RespostaAdminStats, type RespostaDoEnvioDosStats, ROTAS_DOS_STATS, type Stats } from '../shared/stats';
import { type Aparelho, DIA, HORA, Planilha, type Servidor, subir } from './servidor';

let s: Servidor;
let chefe: Aparelho;
let jogadora: Aparelho & { id: string };
let coletor: Planilha;

const mandar = (x: unknown) => coletor.assinado<RespostaDoEnvioDosStats>(ROTAS_DOS_STATS.gravar, gzipSync(JSON.stringify(x)));
const lidos = async (a: Aparelho, etag?: string) => {
  const r = await a.cru('GET', '/api/stats', undefined, etag ? { 'If-None-Match': etag } : {});
  return { status: r.status, etag: r.headers.get('ETag')!, aviso: r.headers.get('X-Aviso'), conferida: Number(r.headers.get('X-Conferida-Em')), stats: r.status === 200 ? ((await r.json()) as Stats) : null };
};
const painel = async () => (await chefe.get<RespostaAdminStats>('/api/admin/stats')).corpo;
const esconder = (item: string) => chefe.post('/api/admin/visao/esconder', { papel: 'player', item });
const eventos = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo.eventos.map((e) => e.tipo).filter((t) => t.includes('stats'));
const comHora = (stats: object, hora: string) => ({ ...stats, meta: { ...(stats as Stats).meta, coletado_em: hora, processado_em: hora } });

describe('os stats agregados', () => {
  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    coletor = new Planilha(s.buscar, (await chefe.post<RespostaChaveDeEnvio>('/api/admin/stats/chave')).corpo.chave, s.agora);
    return () => s.parar();
  });

  it('a mesma coleta em outra hora não é uma versão nova, e quem já tem os dados não baixa de novo', async () => {
    expect((await lidos(jogadora)).status).toBe(404);
    const stats = inventarStats();
    expect((await mandar(stats)).corpo.situacao).toBe('gravada');
    const primeira = await lidos(jogadora);
    expect(primeira.stats).toEqual(stats);

    await s.andar(DIA);
    expect((await mandar(comHora(stats, '20310103_100000'))).corpo.situacao).toBe('sem_mudanca');
    const depois = await lidos(jogadora, primeira.etag);
    expect([depois.status, depois.etag]).toEqual([304, primeira.etag]);
    // a hora na tela anda: a coleta aconteceu
    expect(depois.conferida).toBeGreaterThanOrEqual(primeira.conferida + DIA);
    expect((await painel()).anteriores).toEqual([]);
  });

  it('recusa o que não serve, e o que está no ar continua', async () => {
    const stats = inventarStats();
    await mandar(stats);
    const tortos: [unknown, string][] = [
      [{}, 'formato'], [[], 'formato'], [null, 'formato'],
      [{ ...stats, jogadores: undefined }, 'formato'],
      [{ ...stats, times: { X: { logo: '' } } }, 'formato'],
      [{ ...stats, bombsites: { bank: { '1F': { global: {} } } } }, 'formato'],
      [{ ...stats, operadores: {} }, 'vazia'],
      [inventarStats({ times: 10 }), 'muito_menor'],
      [inventarStats({ porTime: 4 }), 'muito_menor'],
    ];
    for (const [torto, codigo] of tortos) {
      const r = await mandar(torto);
      expect([r.status >= 400, r.corpo.erro], JSON.stringify(torto)?.slice(0, 80)).toEqual([true, codigo]);
    }
    expect((await lidos(jogadora)).stats).toEqual(stats);
    expect(await painel()).toMatchObject({ aviso: 'recusada', recusa: { codigo: 'muito_menor' }, atual: { contagem: contarStats(stats) } });
    // só o administrador fica sabendo; e o mesmo motivo seguido entra no registro uma vez
    expect([(await lidos(jogadora)).aviso, (await lidos(chefe)).aviso]).toEqual([null, 'recusada']);
    expect(await eventos()).toEqual(['stats_recusados', 'stats_recusados', 'stats_recusados', 'stats_recebidos', 'gerou_chave_stats']);

    // um pouco menor entra; e bem menor também, se quem rodou disse que é isso mesmo
    expect((await mandar(inventarStats({ times: 11 }))).corpo.situacao).toBe('gravada');
    expect((await painel()).aviso).toBeNull();
    expect((await mandar({ ...inventarStats({ times: 6 }), aceitar_queda: true })).corpo.situacao).toBe('gravada');
    expect((await mandar(inventarStats({ times: 6 }))).corpo.situacao).toBe('sem_mudanca');
  });

  it('o que estava no ar antes de o site conferir o que chega: serve de régua se está inteiro, e é trocado se não está', async () => {
    const stats = inventarStats();
    await mandar(stats);
    await s.sql("DELETE FROM ajustes WHERE chave LIKE 'stats_%'");
    expect((await mandar(inventarStats({ times: 6 }))).corpo.erro).toBe('muito_menor');
    expect((await painel()).atual?.contagem).toEqual(contarStats(stats));

    await s.sql("DELETE FROM ajustes WHERE chave LIKE 'stats_%'");
    await s.sql(`UPDATE stats SET versao = 'velha', corpo = x'${gzipSync('{}').toString('hex')}'`);
    expect((await painel()).atual?.contagem.times).toBe(0);
    expect((await mandar(inventarStats({ times: 6 }))).corpo.situacao).toBe('gravada');
    expect((await painel()).anteriores).toEqual([]);
  });

  it('voltar para uma anterior pausa a coleta até retomar, e dá para se arrepender', async () => {
    const [boa, ruim] = [inventarStats(), inventarStats({ times: 11 })];
    await mandar(boa);
    await s.andar(HORA);
    await mandar(ruim);
    const { anteriores } = await painel();
    expect(anteriores).toHaveLength(1);
    expect((await jogadora.post(`/api/admin/stats/${anteriores[0]!.id}/voltar`)).status).toBe(403);

    const voltou = (await chefe.post<RespostaAdminStats>(`/api/admin/stats/${anteriores[0]!.id}/voltar`)).corpo;
    expect(voltou).toMatchObject({ aviso: 'pausada', pausa: { quem: 'Dona Chefe' }, anteriores: [{ contagem: contarStats(ruim) }], atual: { conferidaEm: anteriores[0]!.conferidaEm } });
    expect((await lidos(jogadora)).stats).toEqual(boa);
    expect((await mandar(ruim)).corpo.situacao).toBe('pausada');
    expect((await lidos(jogadora)).stats).toEqual(boa);
    // a mesma não está mais na lista
    expect((await chefe.post(`/api/admin/stats/${anteriores[0]!.id}/voltar`)).status).toBe(409);

    await chefe.post(`/api/admin/stats/${voltou.anteriores[0]!.id}/voltar`);
    expect((await lidos(jogadora)).stats).toEqual(ruim);
    await chefe.post('/api/admin/stats/retomar');
    expect((await mandar(boa)).corpo.situacao).toBe('gravada');
    expect((await eventos()).slice(0, 4)).toEqual(['stats_recebidos', 'retomou_stats', 'voltou_stats', 'voltou_stats']);
  });

  it('só as últimas versões ficam guardadas', async () => {
    const versao = (i: number) => ({ ...inventarStats(), avisos: [i] });
    const guardadas = async () => {
      const { anteriores } = await painel();
      const ids: unknown[] = [];
      for (const { id } of anteriores) {
        const [linha] = await s.sql<{ versao: string }>('SELECT versao FROM stats_de_antes WHERE id = ?', id);
        ids.push(nomes.get(linha!.versao));
      }
      return ids;
    };
    const nomes = new Map<string, number>();
    for (let i = 0; i < 8; i++) {
      expect((await mandar(versao(i))).corpo.situacao).toBe('gravada');
      nomes.set((await lidos(chefe)).etag.slice(1, -1), i);
    }
    expect(await guardadas()).toEqual([6, 5, 4, 3, 2]);

    // voltar, retomar e receber a mesma de novo não repete nenhuma na lista nem empurra outra para fora
    await chefe.post(`/api/admin/stats/${(await painel()).anteriores[0]!.id}/voltar`);
    expect(await guardadas()).toEqual([7, 5, 4, 3, 2]);
    await chefe.post('/api/admin/stats/retomar');
    expect((await mandar(versao(7))).corpo.situacao).toBe('gravada');
    expect(await guardadas()).toEqual([6, 5, 4, 3, 2]);
  });

  it('a versão que volta traz a data da última coleta que a confirmou, e retomar não dá um atraso que não houve', async () => {
    await mandar(inventarStats());
    await s.andar(5 * DIA);
    await mandar(comHora(inventarStats(), '20310107_100000'));
    const confirmada = (await lidos(chefe)).conferida;
    await s.andar(DIA);
    await mandar(inventarStats({ times: 11 }));
    await chefe.post(`/api/admin/stats/${(await painel()).anteriores[0]!.id}/voltar`);
    expect((await lidos(chefe)).conferida).toBe(confirmada);
    await chefe.post('/api/admin/stats/retomar');
    expect((await lidos(chefe)).aviso).toBeNull();
  });

  it('a tela escondida não sai do servidor, e de uma aba escondida só ficam os nomes dos times', async () => {
    const stats = inventarStats();
    await mandar(stats);
    const inteira = await lidos(jogadora);

    await esconder('stats.times');
    await esconder('stats.jogadores');
    const cortada = await lidos(jogadora, inteira.etag);
    expect(cortada.status).toBe(200);
    expect(cortada.etag).not.toBe(inteira.etag);
    expect(cortada.stats).toEqual({ ...stats, jogadores: {}, times: Object.fromEntries(Object.keys(stats.times).map((t) => [t, { logo: '', mapas: {} }])) });
    expect((await lidos(jogadora, cortada.etag)).status).toBe(304);
    expect((await lidos(chefe)).stats).toEqual(stats);

    await esconder('stats');
    expect((await lidos(jogadora, cortada.etag)).status).toBe(404);
    // todas as abas escondidas, uma a uma, é o mesmo que a tela
    await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item: 'stats' });
    await esconder('stats.bombsites');
    await esconder('stats.operadores');
    expect((await lidos(jogadora)).status).toBe(404);
  });

  it('dois dias sem coleta: o administrador é avisado', async () => {
    await mandar(inventarStats());
    await s.andar(2 * DIA);
    expect((await lidos(chefe)).aviso).toBeNull();
    await s.andar(2 * HORA);
    expect([(await lidos(chefe)).aviso, (await lidos(jogadora)).aviso]).toEqual(['atrasada', null]);
  });

  it('a chave dos stats não abre as rotas da planilha, nem o contrário; gerar outra desliga a de antes', async () => {
    const daPlanilha = await s.planilha(chefe);
    const stats = gzipSync(JSON.stringify(inventarStats()));
    const conferir = Buffer.from(JSON.stringify({ versao: 'a'.repeat(64) }));
    expect((await daPlanilha.assinado(ROTAS_DOS_STATS.gravar, stats)).status).toBe(401);
    for (const rota of ['/api/envio/conferir', '/api/envio/agenda']) expect((await coletor.assinado(rota, conferir)).status).toBe(401);
    // a rota do coletor não aceita o navegador, nem o do administrador
    expect((await chefe.post(ROTAS_DOS_STATS.gravar)).corpo.erro).toBe('origem');

    const vice = await s.pessoa(chefe, 'vice');
    await chefe.post(`/api/admin/usuarios/${vice.id}/admin`);
    const nova = (await vice.post<RespostaChaveDeEnvio>('/api/admin/stats/chave')).corpo.chave;
    expect((await mandar(inventarStats())).corpo.erro).toBe('assinatura');
    coletor.chave = nova;
    expect((await mandar(inventarStats())).status).toBe(200);
    const { usuarios } = (await chefe.get<RespostaUsuarios>('/api/admin/usuarios')).corpo;
    expect(usuarios.find((u) => u.id === vice.id)).toMatchObject({ fezAChave: false, fezAChaveDosStats: true });
    // a da planilha continua valendo quando a dos stats cai
    await chefe.post(`/api/admin/usuarios/${vice.id}/bloquear`);
    expect((await mandar(inventarStats())).corpo.erro).toBe('assinatura');
    expect((await daPlanilha.assinado('/api/envio/conferir', conferir)).status).toBe(200);
  });

  it('quem gerou a chave deixou de ser administrador: ela para de funcionar', async () => {
    const outra = await s.pessoa(chefe, 'outra');
    await chefe.post(`/api/admin/usuarios/${outra.id}/admin`);
    coletor.chave = (await outra.post<RespostaChaveDeEnvio>('/api/admin/stats/chave')).corpo.chave;
    expect((await mandar(inventarStats())).status).toBe(200);
    await chefe.post(`/api/admin/usuarios/${outra.id}/bloquear`);
    expect((await mandar(inventarStats())).corpo.erro).toBe('assinatura');
    expect((await painel()).chave.existe).toBe(false);
    expect((await eventos())[0]).toBe('chave_stats_desligada');
  });
});
