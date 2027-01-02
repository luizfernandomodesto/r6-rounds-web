/** As partidas oficiais no servidor de verdade: o coletor inteiro contra uma fonte inventada, a gravação, o desfazer, a pausa e quem vê o quê. */
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import { beforeEach, describe, expect, it } from 'vitest';
import { type FonteInventada, inventarFonte } from '../ferramentas/inventar-partidas.ts';
import { Fonte } from '../ferramentas/partidas/fonte.ts';
import { type Opcoes, rodar } from '../ferramentas/partidas/rodada.ts';
import { abrirSite, type Site } from '../ferramentas/partidas/site.ts';
import type { RespostaChaveDeEnvio, RespostaEu, RespostaRegistro } from '../shared/contrato';
import type { EnvioDasLogos, EnvioDasPartidas, Partida, RespostaAdminPartidas, RespostaDaPartida, RespostaLogosOficiais, RespostaPartidas } from '../shared/partidas';
import type { RespostaLogos, RespostaTimes } from '../shared/times';
import { type Aparelho, DIA, HORA, MINUTO, Planilha, type Servidor, subir } from './servidor';

const CONFIG = { tudo: 'nao', campeonatos: 'Liga Banana 2031', times: '-', combinar: 'qualquer', dias: '-', pausa: '1000', teto: '60', intervalo: '6' };

let s: Servidor;
let chefe: Aparelho;
let jogadora: Aparelho & { id: string };
let inventada: FonteInventada;
let chave: string;

const gerarChave = async (a = chefe): Promise<string> => (await a.post<RespostaChaveDeEnvio>('/api/admin/partidas/chave')).corpo.chave;
const configurar = (mais: Partial<typeof CONFIG> = {}) => chefe.post<RespostaAdminPartidas>('/api/admin/partidas/config', { ...CONFIG, ...mais });
const abrir = (): Site => abrirSite('https://site.exemplo', chave, { buscar: (alvo, init) => s.buscar(new URL(alvo as string).pathname, init), esperar: () => Promise.resolve(), agora: () => hora });
let hora: number;
/** Uma rodada do coletor, do começo ao fim. */
async function sincronizar(mais: Partial<Opcoes> = {}, tentativas = 5) {
  hora = await s.agora();
  const site = abrir();
  const fonte = new Fonte({ endereco: 'https://fonte.exemplo', agente: 'teste', pausa: 0, tentativas, buscar: inventada.buscar, esperar: () => Promise.resolve() });
  return rodar(fonte, site, await site.estado(), { ensaio: false, aceitarQueda: false, agora: () => hora, ...mais });
}
const logosDe = async (a: Aparelho) => (await a.get<RespostaLogosOficiais>('/api/partidas/logos')).corpo.logos;
const painel = async () => (await chefe.get<RespostaAdminPartidas>('/api/admin/partidas')).corpo;
const fase = async () => (await painel()).situacao.fase;
const lista = async (a: Aparelho = chefe) => (await a.get<RespostaPartidas>('/api/partidas')).corpo;
const eventos = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo.eventos.map((e) => e.tipo).filter((t) => t.includes('partidas'));
const daLiga = () => inventada.partidas.filter((p) => p.campeonato.startsWith('Liga'));

describe('as partidas oficiais', () => {
  beforeEach(async () => {
    s = await subir();
    chefe = await s.instalar();
    jogadora = await s.pessoa(chefe, 'jogadora');
    inventada = inventarFonte({ ate: new Date(await s.agora()) });
    chave = await gerarChave();
    await configurar();
    return () => s.parar();
  });

  it('o coletor traz as do filtro; repetir não grava nada de novo; só a que mudou é atualizada', async () => {
    expect((await sincronizar({ ensaio: true })).novas).toHaveLength(8);
    expect([(await lista()).partidas, await fase()]).toEqual([[], 'nunca']);

    await sincronizar();
    const { partidas, ligas, situacao } = await lista();
    expect(partidas).toEqual(daLiga().map(({ veto: _, numeros: __, jogadores: ___, ...p }) => p));
    expect(ligas.map((l) => [l.campeonato, l.liga])).toEqual([['Liga Banana 2031 Stage 1', 'Liga Das Frutas'], ['Liga Banana 2031 Stage 2', 'Liga Das Frutas']]);
    expect(situacao).toMatchObject({ fase: 'em_dia', faltam: 0, falha: null, pausa: null });
    for (const p of daLiga()) expect((await chefe.get<RespostaDaPartida>(`/api/partidas/${p.id}`)).corpo.partida).toEqual(p);
    expect((await painel()).ultima).toMatchObject({ novas: 8, atualizadas: 0 });

    await s.andar(HORA);
    await sincronizar();
    expect(await s.sql('SELECT novas, atualizadas FROM gravacoes_de_partidas')).toEqual([{ novas: 8, atualizadas: 0 }]);
    expect((await painel()).situacao.sucessoEm).toBeGreaterThan(situacao!.sucessoEm! + HORA - MINUTO);

    daLiga()[2]!.mapas[0]!.placar2 = 9;
    expect((await sincronizar()).atualizadas).toHaveLength(1);
    expect((await lista()).partidas[2]!.mapas).toEqual(daLiga()[2]!.mapas);
    expect((await painel()).ultima).toMatchObject({ novas: 0, atualizadas: 1 });
    expect(await s.sql('SELECT COUNT(*) AS n FROM partidas')).toEqual([{ n: 8 }]);
  });

  it('o mesmo envio duas vezes (a resposta se perdeu): a mesma resposta, e nada muda; com a base velha, não entra', async () => {
    hora = await s.agora();
    const site = abrir();
    let envio: EnvioDasPartidas | undefined;
    await rodar(new Fonte({ endereco: 'https://fonte.exemplo', agente: 't', pausa: 0, buscar: inventada.buscar, esperar: () => Promise.resolve() }), { ...site, gravar: (e) => ((envio = e), site.gravar(e)) }, await site.estado(), { ensaio: false, aceitarQueda: false });
    const antes = await s.sql('SELECT * FROM partidas');
    expect(await site.gravar(envio!)).toEqual({ novas: 8, atualizadas: 0, inalteradas: 0 });
    expect(await s.sql('SELECT * FROM partidas')).toEqual(antes);
    await expect(site.gravar({ ...envio!, faltam: 1 })).rejects.toMatchObject({ codigo: 'velha' });
    // com a base certa, são as mesmas: nada é novo nem atualizado
    expect(await site.gravar({ ...envio!, base: (await site.estado()).base })).toEqual({ novas: 0, atualizadas: 0, inalteradas: 8 });
    expect(await s.sql<{ id: string; corpo: string }>('SELECT id, corpo FROM partidas')).toEqual((antes as { id: string; corpo: string }[]).map(({ id, corpo }) => ({ id, corpo })));
  });

  it('desfazer volta ao que era e pausa; enquanto isso nada entra, e retomar traz de novo', async () => {
    await sincronizar();
    const primeira = await lista();
    daLiga()[0]!.mapas[0]!.placar2 = 9;
    inventada.partidas.unshift({ ...inventada.partidas[0]!, id: 'b0000000-0000-4000-8000-000000000000', ordem: 9 });
    await sincronizar();
    const { ultima } = await painel();
    expect(ultima).toMatchObject({ novas: 1, atualizadas: 1 });

    expect((await chefe.post('/api/admin/partidas/999/desfazer')).status).toBe(409);
    const depois = (await chefe.post<RespostaAdminPartidas>(`/api/admin/partidas/${ultima!.id}/desfazer`)).corpo;
    expect(depois.situacao).toMatchObject({ fase: 'pausada', pausa: { quem: 'Dona Chefe', desfez: true } });
    expect((await lista()).partidas).toEqual(primeira.partidas);

    // pausada de propósito não vira atraso nem falha, por mais que demore
    await s.andar(3 * DIA);
    expect(await fase()).toBe('pausada');
    expect((await sincronizar()).situacao).toBe('pausada');
    // dá para desfazer mais de uma, até não sobrar nada
    await chefe.post(`/api/admin/partidas/${depois.ultima!.id}/desfazer`);
    expect([(await lista()).partidas, (await painel()).ultima]).toEqual([[], null]);

    expect((await chefe.post<RespostaAdminPartidas>('/api/admin/partidas/retomar')).corpo.situacao.fase).toBe('atrasada');
    await sincronizar();
    expect((await lista()).partidas).toHaveLength(9);
    expect(await eventos()).toEqual(['retomou_partidas', 'desfez_partidas', 'desfez_partidas', 'mudou_filtro_partidas', 'gerou_chave_partidas']);
  });

  it('quem pausa ou desfaz no meio de uma rodada ganha dela', async () => {
    await sincronizar();
    hora = await s.agora();
    const site = abrir();
    const estado = await site.estado();
    const envio: EnvioDasPartidas = { formato: 2, base: estado.base, hora: estado.hora, relerAntesDe: 0, lidas: [], conferidas: [], fonte: estado.fonte!, sumidas: 0, noFiltro: 8, faltam: 0, semPartida: [], invalidas: 0, tortas: [], ligas: [], times: [], parcial: null, aceitarQueda: false };
    await chefe.post('/api/admin/partidas/pausar');
    await expect(site.gravar(envio)).rejects.toMatchObject({ codigo: 'estado_errado' });
    await chefe.post(`/api/admin/partidas/${(await painel()).ultima!.id}/desfazer`);
    await chefe.post('/api/admin/partidas/retomar');
    await expect(site.gravar(envio)).rejects.toMatchObject({ codigo: 'velha' });
  });

  it('o que está guardado nunca some por causa de uma fonte pela metade', async () => {
    await sincronizar();
    const site = abrir();
    const { base, hora: horaDoSite, fonte } = await site.estado();
    const p = daLiga()[0]!;
    const indice = 'a'.repeat(64);
    const envio: EnvioDasPartidas = { formato: 2, base, hora: horaDoSite, relerAntesDe: 0, lidas: [{ partida: { ...p, jogadores: [] }, indice, marca: null, comErro: false }], conferidas: [], fonte: fonte!, sumidas: 0, noFiltro: 8, faltam: 0, semPartida: [], invalidas: 0, tortas: [], ligas: [], times: [], parcial: null, aceitarQueda: false };
    const menor = { ...fonte!, mapas: Math.floor(fonte!.mapas * 0.8) };
    // a releitura sem jogadores não apaga os que havia: nada muda
    expect(await site.gravar(envio)).toEqual({ novas: 0, atualizadas: 0, inalteradas: 1 });
    // e com "#N/A" na página, o que mudou de verdade entra, e a parte que viria menor fica
    const veto = p.veto.map((v, i) => (i === 0 ? { ...v, mapa: 'Villa' } : v));
    expect(await site.gravar({ ...envio, lidas: [{ partida: { ...p, veto, numeros: [], jogadores: p.jogadores.slice(0, 7) }, indice, marca: null, comErro: true }] })).toEqual({ novas: 0, atualizadas: 1, inalteradas: 0 });
    expect((await chefe.get<RespostaDaPartida>(`/api/partidas/${p.id}`)).corpo.partida).toEqual({ ...p, veto });
    envio.base = (await site.estado()).base;
    // o índice dela fica o de antes: a página vai ser aberta de novo até vir inteira
    expect((await s.sql<{ indice: string }>(`SELECT indice FROM partidas WHERE id = '${p.id}'`))[0]!.indice).not.toBe(indice);
    await expect(site.gravar({ ...envio, lidas: [], fonte: menor })).rejects.toMatchObject({ codigo: 'muito_menor' });
    await expect(site.gravar({ ...envio, lidas: [], fonte: { partidas: 0, mapas: 0, bans: 0 }, aceitarQueda: true })).rejects.toMatchObject({ codigo: 'vazia' });
    expect((await lista()).partidas).toHaveLength(8);
    expect(await site.gravar({ ...envio, lidas: [], fonte: menor, aceitarQueda: true })).toEqual({ novas: 0, atualizadas: 0, inalteradas: 0 });
    expect((await lista()).partidas).toHaveLength(8);
  });

  it('envio torto não entra, e nem em parte', async () => {
    await sincronizar();
    const site = abrir();
    const { base, hora: horaDoSite, fonte } = await site.estado();
    const [p, outra] = [{ ...daLiga()[0]!, id: 'c0000000-0000-4000-8000-000000000000' }, daLiga()[1]!];
    const indice = 'a'.repeat(64);
    const certo = { formato: 2, base, hora: horaDoSite, relerAntesDe: 0, lidas: [{ partida: p, indice, marca: null, comErro: false }], conferidas: [], fonte, sumidas: 0, noFiltro: 1, faltam: 0, semPartida: [], invalidas: 0, tortas: [], ligas: [], times: [], parcial: null, aceitarQueda: false };
    const com = (mais: object) => ({ ...certo, lidas: [{ partida: { ...p, ...mais }, indice, marca: null, comErro: false }] });
    const tortos: [string, unknown][] = [
      ['formato', { ...certo, formato: 1 }],
      ['parcial sem motivo', { ...certo, parcial: {} }],
      ['torta que não é id', { ...certo, tortas: ['x'] }],
      ['liga sem nome', { ...certo, ligas: [{ campeonato: 'A', liga: '', temporada: null }] }],
      ['campo que sobra', com({ nota: 'x' })],
      ['campo que falta', com({ time1: undefined })],
      ['time vazio', com({ time1: '  ' })],
      ['dia que não existe', com({ dia: '2031-02-30' })],
      ['id', com({ id: '../outra' })],
      ['placar negativo', com({ placar1: -1 })],
      ['mapa sem nome', com({ mapas: [{ nome: '', placar1: 7, placar2: 1 }] })],
      ['passo de ninguém', com({ veto: [{ passo: 1, time: null, acao: 'removeu', mapa: 'Bank' }] })],
      ['número em texto', com({ jogadores: [{ ...p.jogadores[0]!, kills: '9' }] })],
      ['a mesma duas vezes', { ...certo, lidas: [certo.lidas[0], certo.lidas[0]] }],
      ['hash', { ...certo, lidas: [{ partida: p, indice: 'x', marca: null, comErro: false }] }],
      ['conferida que não existe', { ...certo, conferidas: [{ id: 'd0000000-0000-4000-8000-000000000000', indice }] }],
      ['uma certa e uma torta', { ...certo, lidas: [certo.lidas[0], { partida: { ...outra, dia: 'ontem' }, indice, marca: null, comErro: false }] }],
      ['hora que ainda não chegou', { ...certo, hora: horaDoSite + HORA }],
      ['sem as sumidas', { ...certo, sumidas: undefined }],
      ['null', null],
    ];
    for (const [nome, corpo] of tortos) await expect(site.gravar(corpo as EnvioDasPartidas).then(() => 'entrou', (e: { codigo: string }) => e.codigo), nome).resolves.toBe('formato');
    expect((await lista()).partidas).toHaveLength(8);
    expect(await site.gravar(certo as unknown as EnvioDasPartidas)).toEqual({ novas: 1, atualizadas: 0, inalteradas: 0 });
  });

  it('a chave das partidas não abre as rotas da planilha, nem o contrário; e cai com quem a gerou', async () => {
    const daPlanilha = await s.planilha(chefe);
    const doColetor = new Planilha(s.buscar, chave, s.agora);
    const corpo = Buffer.from('{}');
    expect((await daPlanilha.assinado('/api/envio/partidas/estado', corpo)).status).toBe(401);
    expect((await doColetor.assinado('/api/envio/agenda', corpo)).status).toBe(401);
    expect((await doColetor.assinado('/api/envio/partidas', gzipSync('{}'))).corpo.erro).toBe('formato');
    expect((await doColetor.assinado('/api/envio/partidas/estado', corpo)).status).toBe(200);
    expect((await chefe.post('/api/envio/partidas/estado')).corpo.erro).toBe('origem');

    const vice = await s.pessoa(chefe, 'vice');
    await chefe.post(`/api/admin/usuarios/${vice.id}/admin`);
    chave = await gerarChave(vice);
    expect((await doColetor.assinado('/api/envio/partidas/estado', corpo)).status).toBe(401); // a de antes parou
    const { usuarios } = (await chefe.get<{ usuarios: { id: string; fezAChave: boolean; fezAChaveDasPartidas: boolean }[] }>('/api/admin/usuarios')).corpo;
    expect(usuarios.find((u) => u.id === vice.id)).toMatchObject({ fezAChave: false, fezAChaveDasPartidas: true });
    await chefe.post(`/api/admin/usuarios/${vice.id}/bloquear`);
    await expect(sincronizar()).rejects.toMatchObject({ codigo: 'assinatura' });
    expect(await fase()).toBe('sem_chave');
    expect((await daPlanilha.assinado('/api/envio/conferir', Buffer.from(JSON.stringify({ versao: 'a'.repeat(64) })))).status).toBe(200);
  });

  it('a falha aparece com o motivo, entra no registro uma vez e some quando volta a dar certo', async () => {
    await sincronizar();
    await abrir().falha('negado', 403);
    await abrir().falha('negado', 403);
    expect((await lista()).situacao).toMatchObject({ fase: 'falhou', falha: { codigo: 'negado', http: 403 }, sucessoEm: expect.any(Number) as number });
    await sincronizar();
    expect(await fase()).toBe('em_dia');
    expect(await eventos()).toEqual(['partidas_voltaram', 'partidas_falharam', 'mudou_filtro_partidas', 'gerou_chave_partidas']);
    expect((await new Planilha(s.buscar, chave, s.agora).assinado('/api/envio/partidas/falha', Buffer.from('{"codigo":"outra","http":null}'))).corpo.erro).toBe('formato');
  });

  it('a situação diz o que falta: chave, filtro, a primeira, o resto pelo teto e o atraso', async () => {
    await configurar({ campeonatos: '-' });
    expect(await fase()).toBe('sem_filtro');
    await configurar({ teto: '5' });
    expect(await fase()).toBe('nunca');
    await sincronizar();
    expect((await painel()).situacao).toMatchObject({ fase: 'carregando', faltam: 3 });
    await sincronizar();
    expect(await fase()).toBe('em_dia');
    await s.andar(13 * HORA - MINUTO);
    expect(await fase()).toBe('em_dia');
    await s.andar(2 * MINUTO);
    expect(await fase()).toBe('atrasada');
    await configurar({ intervalo: '24' });
    expect(await fase()).toBe('em_dia');
  });

  it('reler tudo marca todas, e elas continuam na tela enquanto são relidas', async () => {
    await configurar({ teto: '5' });
    await sincronizar();
    await sincronizar();
    await s.andar(HORA);
    expect((await chefe.post<RespostaAdminPartidas>('/api/admin/partidas/reler')).corpo.relendo).toBe(true);
    expect(await sincronizar()).toMatchObject({ inalteradas: 5, faltam: 3 });
    expect([(await painel()).relendo, (await lista()).partidas.length]).toEqual([true, 8]);
    expect(await sincronizar()).toMatchObject({ inalteradas: 3, faltam: 0 });
    expect((await painel()).relendo).toBe(false);

    // com partidas guardadas fora do filtro, o pedido também termina
    await configurar({ campeonatos: 'Liga Banana 2031 Stage 1' });
    await s.andar(HORA);
    await chefe.post('/api/admin/partidas/reler');
    await sincronizar();
    expect((await painel()).relendo).toBe(false);
  });

  it('reler tudo pedido com uma rodada no meio vale também para o que ela já tinha lido', async () => {
    hora = await s.agora();
    const site = abrir();
    const estado = await site.estado();
    await s.andar(MINUTO);
    await chefe.post('/api/admin/partidas/reler');
    hora = await s.agora();
    const fonte = new Fonte({ endereco: 'https://fonte.exemplo', agente: 't', pausa: 0, buscar: inventada.buscar, esperar: () => Promise.resolve() });
    await rodar(fonte, site, estado, { ensaio: false, aceitarQueda: false, agora: () => hora });
    expect((await painel()).relendo).toBe(true);
    expect(await sincronizar()).toMatchObject({ inalteradas: 8 });
    expect((await painel()).relendo).toBe(false);
  });

  it('o filtro novo espera a próxima rodada: não diz "em dia", não acusa nome que já saiu, e a rodada do filtro velho não entra', async () => {
    await configurar({ times: 'Capivarras' });
    await sincronizar();
    expect(await painel()).toMatchObject({ semPartida: ['Capivarras'], situacao: { fase: 'em_dia' } });
    hora = await s.agora();
    const site = abrir();
    const { base, hora: horaDoSite, fonte } = await site.estado();
    expect((await configurar({ times: 'Os Pandas' })).corpo).toMatchObject({ semPartida: [], situacao: { fase: 'filtro_novo' } });
    const velho: EnvioDasPartidas = { formato: 2, base, hora: horaDoSite, relerAntesDe: 0, lidas: [], conferidas: [], fonte: fonte!, sumidas: 0, noFiltro: 8, faltam: 0, semPartida: ['Capivarras'], invalidas: 0, tortas: [], ligas: [], times: [], parcial: null, aceitarQueda: false };
    await expect(site.gravar(velho)).rejects.toMatchObject({ codigo: 'velha' });
    await sincronizar();
    expect(await painel()).toMatchObject({ guardadas: 12, semPartida: [], situacao: { fase: 'em_dia' } });
    // mudar só o ritmo não muda o filtro
    expect((await configurar({ times: 'Os Pandas', pausa: '5000' })).corpo.situacao.fase).toBe('em_dia');
  });

  it('desfazer devolve também o tamanho que a fonte tinha', async () => {
    await sincronizar();
    // a fonte sai com defeito: os bans em dobro
    const certos = inventada.partidas.map((p) => p.veto);
    for (const p of inventada.partidas) p.veto = [...p.veto, ...p.veto.map((v) => ({ ...v, passo: v.passo + p.veto.length }))];
    await sincronizar();
    inventada.partidas.forEach((p, i) => (p.veto = certos[i]!));
    await expect(sincronizar()).rejects.toMatchObject({ codigo: 'encolheu' });
    await chefe.post(`/api/admin/partidas/${(await painel()).ultima!.id}/desfazer`);
    await chefe.post('/api/admin/partidas/retomar');
    expect(await sincronizar()).toMatchObject({ situacao: 'gravada' });
  });

  it('o filtro: o que está torto é recusado, e mudar vale na tela na hora', async () => {
    const tortos: [string, Partial<typeof CONFIG>][] = [
      ['combinar', { combinar: 'nenhuma' }], ['tudo', { tudo: 'x' }], ['dias', { dias: '0' }], ['dias', { dias: '-5' }], ['pausa', { pausa: '999' }], ['teto', { teto: '201' }], ['intervalo', { intervalo: '1.5' }],
      ['times', { times: 'Capivaras\n???' }], ['campeonatos', { campeonatos: 'x\n'.repeat(3) + 'y'.repeat(121) }], ['campeonatos', { campeonatos: '' }],
    ];
    for (const [campo, mais] of tortos) expect([campo, (await configurar(mais)).corpo]).toEqual([campo, { erro: 'campo_invalido', campo }]);
    await sincronizar();
    const { config } = (await configurar({ campeonatos: ' Liga  Banana 2031 Stage 1 \n\nliga banana 2031 stage 1\nLiga Banana 2031 Stage 1', times: 'Capivaras', combinar: 'as_duas', dias: '30' })).corpo;
    expect(config).toEqual({ tudo: false, campeonatos: ['Liga Banana 2031 Stage 1', 'liga banana 2031 stage 1'], times: ['Capivaras'], combinar: 'as_duas', dias: 30, pausa: 1000, teto: 60, intervalo: 6 });
    const { partidas } = await lista();
    expect(partidas.length).toBeGreaterThan(0);
    expect(partidas.every((p) => p.campeonato === 'Liga Banana 2031 Stage 1' && [p.time1, p.time2].includes('Capivaras'))).toBe(true);
    // a que saiu do filtro não se abre pelo endereço
    const fora = daLiga().find((p) => !partidas.some((x) => x.id === p.id))!;
    expect((await chefe.get(`/api/partidas/${fora.id}`)).status).toBe(404);
    await configurar();
    expect((await lista()).partidas).toHaveLength(8);
  });

  it('nasce só para administradores; mostrada em Visibility, cada um recebe só os quadrados que vê', async () => {
    await sincronizar();
    const { id } = daLiga()[0]!;
    for (const caminho of ['/api/partidas', `/api/partidas/${id}`]) {
      expect((await jogadora.get(caminho)).status).toBe(404);
      expect((await chefe.get(caminho, { 'X-Ver-Como': 'player' })).status).toBe(404);
      expect((await s.aparelho().get(caminho)).status).toBe(401);
    }
    for (const caminho of ['', '/config', '/chave', '/pausar', '/retomar', '/reler', '/1/desfazer']) {
      expect((await (caminho ? jogadora.post(`/api/admin/partidas${caminho}`) : jogadora.get('/api/admin/partidas'))).status).toBe(403);
    }
    expect((await jogadora.get<RespostaEu>('/api/eu')).corpo.escondidos).toEqual(['partidas']);
    expect((await jogadora.get('/api/partidas/logos')).status).toBe(404);

    await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item: 'partidas' });
    await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'partidas.veto' });
    const dela = await lista(jogadora);
    expect(Object.keys(dela)).toEqual(['partidas', 'ligas']); // sem a situação
    expect(dela.partidas).toHaveLength(8);
    const { partida } = (await jogadora.get<RespostaDaPartida>(`/api/partidas/${id}`)).corpo;
    expect([partida.veto, partida.numeros, partida.jogadores]).toEqual([null, daLiga()[0]!.numeros, daLiga()[0]!.jogadores]);
    expect(await lista(jogadora)).toEqual((await chefe.get<RespostaPartidas>('/api/partidas', { 'X-Ver-Como': 'player' })).corpo);
    expect(await logosDe(jogadora)).toEqual(await logosDe(chefe));
    // os números dos times vão e somem junto com os dos jogadores
    await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'partidas.jogadores' });
    expect((await jogadora.get<RespostaDaPartida>(`/api/partidas/${id}`)).corpo.partida).toMatchObject({ veto: null, numeros: null, jogadores: null });
    await chefe.post('/api/admin/visao/esconder', { papel: 'player', item: 'partidas.lista' });
    for (const caminho of ['/api/partidas', '/api/partidas/logos']) expect((await jogadora.get(caminho)).status).toBe(404);
  });

  it('os times daqui não são os da planilha: logo e nome de um lado não aparecem nem mexem no outro', async () => {
    await chefe.post('/api/admin/times', { nome: 'Capivaras' });
    await chefe.post('/api/admin/times/capivaras/nome', { nome: 'Capivaras Bravas' });
    await chefe.post('/api/admin/visao/mostrar', { papel: 'player', item: 'partidas' });
    const dosTreinos = async (a: Aparelho) => {
      const { versao, logos, nomes } = (await a.get<RespostaLogos>('/api/logos')).corpo;
      return { versao, logos, nomes };
    };
    const [antes, dela] = [await dosTreinos(chefe), await dosTreinos(jogadora)];
    await sincronizar();
    // a jogadora vê a partida, e isso não conta a ela que há um time com esse nome nos treinos
    expect((await lista(jogadora)).partidas.some((p) => p.time1 === 'Capivaras')).toBe(true);
    expect([await dosTreinos(chefe), await dosTreinos(jogadora), dela.nomes]).toEqual([antes, dela, undefined]);
    expect((await chefe.get<RespostaTimes>('/api/admin/times')).corpo.times.map((t) => t.nome)).toEqual(['Capivaras']);
    const { partidas } = await lista();
    expect([partidas[0]!.time1, JSON.stringify(partidas).includes('Bravas')]).toEqual(['Capivaras', false]);
    expect(Object.keys(await logosDe(chefe)).sort()).toEqual(['Araras FC', 'Capivaras']);
    // e mexer nos treinos não muda as oficiais
    const oficiais = await logosDe(chefe);
    await chefe.post('/api/admin/times/capivaras/apagar');
    expect(await logosDe(chefe)).toEqual(oficiais);
  });

  it('todas as partidas: entram sem olhar as listas, que ficam guardadas; lista vazia sem isso continua trazendo nada', async () => {
    await configurar({ campeonatos: '-' });
    expect((await sincronizar()).situacao).toBe('sem_filtro');
    const { config, situacao } = (await configurar({ tudo: 'sim', times: 'Time Digitado Errado' })).corpo;
    expect([config.tudo, config.times, situacao.fase]).toEqual([true, ['Time Digitado Errado'], 'nunca']);
    await sincronizar();
    expect(await painel()).toMatchObject({ guardadas: 12, semPartida: [], situacao: { fase: 'em_dia' } });
    // com todas, mexer nas listas não muda o que se traz; mudar os dias ou voltar às listas, sim
    expect((await configurar({ tudo: 'sim' })).corpo.situacao.fase).toBe('em_dia');
    expect((await configurar({ tudo: 'sim', dias: '30' })).corpo.situacao.fase).toBe('filtro_novo');
    expect((await configurar({ dias: '30' })).corpo).toMatchObject({ guardadas: 8, situacao: { fase: 'filtro_novo' } });
    // sem a marca e sem nome nenhum, nada aparece, mesmo com tudo guardado
    await configurar({ campeonatos: '-' });
    expect([(await lista()).partidas, await logosDe(chefe), (await chefe.get(`/api/partidas/${daLiga()[0]!.id}`)).status]).toEqual([[], {}, 404]);
  });

  it('a fonte cai no meio: aparece como parcial, nunca como completa, e dá para desfazer só o que ela trouxe', async () => {
    await configurar({ teto: '3' });
    await sincronizar();
    const [primeira, { sucessoEm }] = [await lista(), (await painel()).situacao];
    await s.andar(HORA);
    await configurar();
    await sincronizar({ ensaio: true });
    for (const p of daLiga().slice(5)) inventada.trocas.set(`/en/match/${p.id}`, 503);
    const r = await sincronizar({}, 1);
    expect([r.situacao, r.novas.length, r.faltam]).toEqual(['parcial', 2, 3]);
    const meio = await painel();
    expect(meio).toMatchObject({ guardadas: 5, ultima: { novas: 2 }, situacao: { fase: 'parcial', sucessoEm, faltam: 3, falha: { codigo: 'http', http: 503 } } });
    expect(await eventos()).toContain('partidas_falharam');

    // mudar o filtro também apaga o aviso da parcial: o que ela contou já não vale
    expect((await configurar({ dias: '300' })).corpo.situacao).toMatchObject({ fase: 'filtro_novo', falha: null });

    // desfeita: volta a primeira inteira, e a parcial some do aviso
    const depois = (await chefe.post<RespostaAdminPartidas>(`/api/admin/partidas/${meio.ultima!.id}/desfazer`)).corpo;
    expect(depois).toMatchObject({ guardadas: 3, ultima: { novas: 3 }, situacao: { fase: 'pausada', falha: null } });
    expect((await lista()).partidas).toEqual(primeira.partidas);
    expect((await chefe.post<RespostaAdminPartidas>('/api/admin/partidas/retomar')).corpo.situacao.fase).toBe('filtro_novo');

    // a seguinte, inteira, traz tudo e limpa o aviso
    inventada.trocas.clear();
    await sincronizar();
    expect(await painel()).toMatchObject({ guardadas: 8, situacao: { fase: 'em_dia', falha: null, faltam: 0 } });
  });

  it('a parcial como primeira rodada de todas não vira sucesso, nem depois de desfeita', async () => {
    for (const p of daLiga().slice(2)) inventada.trocas.set(`/en/match/${p.id}`, 503);
    await sincronizar({}, 1);
    const { situacao, ultima } = await painel();
    expect(situacao).toMatchObject({ fase: 'parcial', sucessoEm: null, faltam: 6 });
    await chefe.post(`/api/admin/partidas/${ultima!.id}/desfazer`);
    expect((await chefe.post<RespostaAdminPartidas>('/api/admin/partidas/retomar')).corpo).toMatchObject({ guardadas: 0, situacao: { fase: 'nunca' } });
  });

  it('as guardadas no formato antigo aparecem na tela e ganham os campos novos sozinhas', async () => {
    await sincronizar();
    const inteiras = await s.sql<{ id: string; corpo: string }>('SELECT id, corpo FROM partidas ORDER BY id');
    for (const { id, corpo } of inteiras) {
      const antiga: Partial<Partida> = JSON.parse(corpo) as Partida;
      delete antiga.numeros;
      await s.sql(`UPDATE partidas SET corpo = '${JSON.stringify(antiga)}', hash = '${'0'.repeat(64)}' WHERE id = '${id}'`);
    }
    const { id } = daLiga()[0]!;
    expect((await lista()).partidas).toHaveLength(8);
    expect((await chefe.get<RespostaDaPartida>(`/api/partidas/${id}`)).corpo.partida.numeros).toEqual([]);
    expect((await sincronizar()).atualizadas).toHaveLength(8);
    expect(await s.sql('SELECT id, corpo FROM partidas ORDER BY id')).toEqual(inteiras);
    expect(await sincronizar()).toMatchObject({ puladas: 8, atualizadas: [] });
  });

  it('as logos: só WebP do tamanho certo e de um caminho da fonte; a que não veio fica como estava, e desfazer não mexe nelas', async () => {
    await sincronizar();
    const antes = await logosDe(chefe);
    expect(Object.values(antes).every((l) => l.startsWith('data:image/webp;base64,'))).toBe(true);
    const site = abrir();
    const { hora: horaDoSite } = await site.estado();
    const logo = '/imagens/times/Capivaras.svg';
    const envio = (mais: object): EnvioDasLogos => ({ formato: 2, hora: horaDoSite, logos: [{ caminho: logo, marca: null, imagem: null, ...mais }] });
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64');
    const grande = (await sharp({ create: { width: 200, height: 20, channels: 3, background: '#000' } }).webp().toBuffer()).toString('base64');
    for (const imagem of [svg, grande, 'AAAA']) await expect(site.logos(envio({ imagem }))).rejects.toMatchObject({ codigo: 'imagem_invalida' });
    for (const caminho of ['https://outro.exemplo/a.png', '//outro.exemplo/a.png', '/a/../b.png']) await expect(site.logos(envio({ caminho }))).rejects.toMatchObject({ codigo: 'formato' });
    await site.logos(envio({}));
    expect(await logosDe(chefe)).toEqual(antes);
    // o time trocou de logo e a nova não veio: a de antes continua até ela chegar
    inventada.logos['Capivaras'] = '/imagens/times/nova.svg';
    await chefe.post('/api/admin/partidas/reler');
    await sincronizar();
    expect(await logosDe(chefe)).toEqual(antes);
    expect(await s.sql("SELECT logo FROM times_das_partidas WHERE nome = 'Capivaras'")).toEqual([{ logo: '/imagens/times/nova.svg' }]);
    await chefe.post(`/api/admin/partidas/${(await painel()).ultima!.id}/desfazer`);
    await expect(site.logos(envio({}))).rejects.toMatchObject({ codigo: 'estado_errado' });
    expect(await s.sql('SELECT COUNT(*) AS n FROM logos_das_partidas WHERE conteudo IS NOT NULL')).toEqual([{ n: 2 }]);
    expect(await logosDe(chefe)).toEqual({}); // sem partida na lista, nenhum time a mostrar
  });
});
