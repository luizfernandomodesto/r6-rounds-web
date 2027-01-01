/** O coletor das partidas oficiais, sem rede: a fonte é inventada (ferramentas/inventar-partidas.ts), com a estrutura das páginas de verdade. */
import { beforeEach, describe, expect, it } from 'vitest';
import { type FonteInventada, inventarFonte, paginaDaPartida } from '../ferramentas/inventar-partidas.ts';
import { Parada } from '../ferramentas/partidas/falha.ts';
import { Fonte } from '../ferramentas/partidas/fonte.ts';
import { lerIndice } from '../ferramentas/partidas/indice.ts';
import { lerPagina } from '../ferramentas/partidas/pagina.ts';
import { type Opcoes, rodar } from '../ferramentas/partidas/rodada.ts';
import { dadosDaPagina } from '../ferramentas/partidas/rsc.ts';
import { abrirSite, type Site } from '../ferramentas/partidas/site.ts';
import { CONFIG_INICIAL, type ConfigDasPartidas, conferirPartida, eMapeado, type EnvioDasPartidas, type EstadoParaOColetor, estaNoFiltro, type Partida, semPartida } from '../shared/partidas.ts';
import { versaoDe } from '../ferramentas/assinar.ts';

const AGORA = Date.UTC(2031, 4, 21);
const HORA = 60 * 60 * 1000;
const ENDERECO = 'https://fonte.exemplo';

let inventada: FonteInventada;
let esperas: number[];
let registro: string[];
const abrirFonte = (mais: { tentativas?: number; buscar?: typeof fetch } = {}) =>
  new Fonte({ endereco: ENDERECO, agente: 'robo-de-teste/1.0', pausa: 0, buscar: inventada.buscar, esperar: (ms) => (esperas.push(ms), Promise.resolve()), anotar: (l) => registro.push(l), ...mais });

/** Um site de mentira: guarda o que recebe, como o de verdade faria. */
function siteDeMentira(config: Partial<ConfigDasPartidas> = {}) {
  const guardadas = new Map<string, EstadoParaOColetor['partidas'][number] & { partida: Partida }>();
  const envios: EnvioDasPartidas[] = [];
  const estado: EstadoParaOColetor = { pausada: false, config: { ...CONFIG_INICIAL, campeonatos: ['Liga Banana 2031'], times: ['Capivaras'], ...config }, base: 0, relerAntesDe: 0, hora: AGORA, sucessoEm: null, fonte: null, sumidas: 0, partidas: [] };
  const m = {
    estado, envios, guardadas, agora: AGORA,
    site: {
      estado: () => Promise.resolve(estado),
      falha: () => Promise.resolve(),
      gravar: (envio) => {
        envios.push(envio);
        estado.fonte = envio.fonte;
        estado.sumidas = envio.sumidas;
        for (const { partida, indice, marca } of envio.lidas) {
          guardadas.set(partida.id, {
            id: partida.id, hash: versaoDe(JSON.stringify(partida)), indice, lidaEm: m.agora, partida, ...(marca && { marca }),
            tem: { mapas: partida.mapas.length > 0, veto: partida.veto.length > 0, jogadores: partida.jogadores.length > 0 },
          });
        }
        for (const { id, indice } of envio.conferidas) Object.assign(guardadas.get(id)!, { indice, lidaEm: m.agora });
        estado.partidas = [...guardadas.values()];
        return Promise.resolve({ novas: 0, atualizadas: 0, inalteradas: 0 });
      },
    } satisfies Site,
    rodar: (mais: Partial<Opcoes> = {}, fonte = abrirFonte()) => rodar(fonte, m.site, estado, { ensaio: false, aceitarQueda: false, invalidasAceitas: 0, agora: () => m.agora, anotar: (l) => registro.push(l), ...mais }),
  };
  return m;
}
const resumo = (r: Awaited<ReturnType<typeof rodar>>) => [r.situacao, r.novas.length, r.atualizadas.length, r.inalteradas, r.puladas, r.invalidas, r.faltam];
const paginasPedidas = (): number => inventada.pedidos.filter((p) => p.caminho.startsWith('/en/match/')).length;
const codigoDe = (feito: Promise<unknown>): Promise<unknown> => feito.then(() => 'passou', (e: unknown) => (e instanceof Parada ? [e.codigo, e.http] : e));
const html = async (caminho: string): Promise<string> => (await inventada.buscar(ENDERECO + caminho)).text();

beforeEach(() => {
  inventada = inventarFonte();
  esperas = [];
  registro = [];
});

describe('as páginas da fonte', () => {
  const indice = async () => lerIndice(await html('/en'), await html('/en/stats'));

  it('o índice junta a lista, os mapas e os bans, sem se confundir com as listas pequenas do mesmo nome', async () => {
    const { partidas, contagem, tortas } = await indice();
    expect(contagem).toEqual({ partidas: 12, mapas: 24, bans: 84 });
    expect(tortas).toEqual([]);
    expect(partidas[0]).toMatchObject({ tournament: 'Liga Banana 2031 Stage 1', team1: 'Capivaras', team2: 'Araras FC', date: '2031-05-20', mapas: [{ map_name: 'Bank', score1: 7, score2: 0 }, { map_name: 'Chalet' }] });
  });

  it('cada partida sai igual à que a fonte tem, com os campos em ordem', async () => {
    const { partidas } = await indice();
    for (const [i, p] of partidas.entries()) {
      const { partida, avisos } = lerPagina(await html(`/en/match/${p.id}`), p);
      expect(avisos).toEqual([]);
      expect(JSON.stringify(partida)).toBe(JSON.stringify(inventada.partidas[i]));
      expect(JSON.stringify(conferirPartida(partida))).toBe(JSON.stringify(partida));
    }
  });

  it('o apelido fica como foi escrito, e número que falta é null, nunca zero', async () => {
    const [primeiro, segundo] = inventada.partidas[0]!.jogadores;
    primeiro!.apelido = '  $$ Jiló 🍌 <b> ';
    segundo!.apelido = '$Lata';
    Object.assign(segundo!, { rating: null, kills: null, deaths: null, hs: null, vivo: null });
    const { partidas } = await indice();
    // o Next.js dobra o "$" do começo: é o jeito dele de dizer que é texto
    const pagina = (await html(`/en/match/${partidas[0]!.id}`)).replace('\\"$Lata\\"', '\\"$$$$Lata\\"').replace('\\"  $$', '\\"  $$$$');
    const { partida } = lerPagina(pagina, partidas[0]!);
    expect(partida.jogadores[0]!.apelido).toBe('  $$ Jiló 🍌 <b> ');
    expect(partida.jogadores[1]).toMatchObject({ apelido: '$Lata', rating: null, kills: null, deaths: null, hs: null, vivo: null, opk: segundo!.opk });
  });

  it('sem veto, sem jogadores ou com os mapas diferentes do índice: aviso, e não erro', async () => {
    const { partidas } = await indice();
    const p = inventada.partidas[0]!;
    expect(lerPagina(paginaDaPartida({ ...p, veto: [], jogadores: [] }), partidas[0]!).avisos).toEqual(['sem_veto', 'sem_jogadores']);
    expect(lerPagina(paginaDaPartida({ ...p, mapas: [{ ...p.mapas[0]!, placar2: 5 }, p.mapas[1]!] }), partidas[0]!).avisos).toEqual(['mapas_diferentes_do_indice']);
    expect(lerPagina(paginaDaPartida({ ...p, mapas: [] }), partidas[0]!).avisos).toEqual(['sem_mapas', 'mapas_diferentes_do_indice']);
  });

  it('"#N/A" no lugar do jogador é erro de planilha da fonte: não vira jogador, nem os zeros dele', async () => {
    const { partidas } = await indice();
    const p = inventada.partidas[0]!;
    const erro = (time: 1 | 2) => ({ ...p.jogadores[0]!, time, apelido: '#N/A', kills: 0 });
    expect(lerPagina(paginaDaPartida({ ...p, jogadores: [erro(1), erro(2)] }), partidas[0]!)).toMatchObject({ partida: { jogadores: [] }, avisos: ['jogadores_com_erro', 'sem_jogadores'] });
    const um = lerPagina(paginaDaPartida({ ...p, jogadores: [...p.jogadores.slice(0, 9), erro(2)] }), partidas[0]!);
    expect([um.partida.jogadores, um.avisos]).toEqual([p.jogadores.slice(0, 9), ['jogadores_com_erro']]);
  });

  it('a classe de CSS pode mudar; o nome de uma coluna ou de uma ação, não', async () => {
    const { partidas } = await indice();
    const [p, pagina] = [partidas[0]!, await html(`/en/match/${partidas[0]!.id}`)];
    expect(lerPagina(pagina.replaceAll('x1a2b3', 'outra-classe'), p).partida).toEqual(inventada.partidas[0]);
    const torta = (mexida: string) => () => lerPagina(mexida, p);
    expect(torta(pagina.replaceAll('\\"KOST\\"', '\\"Outra\\"'))).toThrow(/sem as colunas: kost/);
    expect(torta(pagina.replaceAll('removeu', 'sorteou'))).toThrow(/passo do veto/);
    expect(torta(pagina.replaceAll(p.tournament, 'Outro'))).toThrow(/campeonato/);
    expect(torta('<html>Confirme que você é humano</html>')).toThrow(/sem dados/);
    expect(torta(paginaDaPartida({ ...inventada.partidas[0]!, time1: 'Time Trocado' }))).toThrow();
  });

  it('o hash do índice só muda quando a partida muda, e não com a ordem das linhas', async () => {
    const antes = (await indice()).partidas.map((p) => p.hash);
    inventada.partidas[3]!.mapas[0]!.placar2 += 1;
    inventada.partidas[5]!.veto[0]!.mapa = 'Villa';
    const depois = (await indice()).partidas.map((p) => p.hash);
    expect(depois.flatMap((h, i) => (h === antes[i] ? [] : [i]))).toEqual([3, 5]);
  });

  it('índice vazio, cortado ou sem dados para tudo', async () => {
    const parada = async (estragar: () => void): Promise<unknown> => {
      inventada = inventarFonte();
      estragar();
      return codigoDe(indice());
    };
    expect(await parada(() => (inventada.partidas.length = 0))).toEqual(['vazia', null]);
    expect(await parada(() => (inventada.escondidas = 1))).toEqual(['encolheu', null]);
    expect(await parada(() => inventada.trocas.set('/en', '<html></html>'))).toEqual(['formato', null]);
    expect(await parada(() => inventada.partidas.forEach((p) => (p.dia = 'ontem')))).toEqual(['formato', null]);
  });

  it('os textos cortados entre um pedaço e outro se juntam', async () => {
    expect(dadosDaPagina(await html('/en'))).toContain('"totalMatches":12');
  });
});

describe('os pedidos à fonte', () => {
  const resposta = (status: number, cabecalhos: Record<string, string> = {}) => () => new Response('x', { status, headers: cabecalhos });

  it('dizem quem são, um de cada vez, com a pausa entre eles', async () => {
    const fonte = abrirFonte();
    fonte.pausa = 5000;
    await fonte.pedir('/en', 'um');
    await fonte.pedir('/en/stats', 'dois');
    expect(inventada.pedidos.map((p) => [p.caminho, p.cabecalhos.get('User-Agent')])).toEqual([['/en', 'robo-de-teste/1.0'], ['/en/stats', 'robo-de-teste/1.0']]);
    expect(esperas).toHaveLength(1);
    expect(esperas[0]).toBeGreaterThan(4000);
  });

  it('429 e 5xx esperam cada vez mais, ou o que a fonte pedir; depois de tantas vezes, desistem', async () => {
    const vindas = [resposta(429), resposta(503), resposta(500, { 'Retry-After': '30' })];
    inventada.trocas.set('/en', () => (vindas.shift() ?? (() => new Response('veio')))());
    expect((await abrirFonte().pedir('/en', 'x')).html).toBe('veio');
    expect(esperas).toEqual([2000, 4000, 30_000]);
    inventada.trocas.set('/en', 502);
    const fonte = abrirFonte({ tentativas: 3 });
    expect(await codigoDe(fonte.pedir('/en', 'x'))).toEqual(['http', 502]);
    expect([...fonte.codigos]).toEqual([['502', 3]]);
    // pediu uma hora: voltar antes seria desrespeitar
    esperas = [];
    inventada.trocas.set('/en', resposta(429, { 'Retry-After': '3600' }));
    expect(await codigoDe(abrirFonte().pedir('/en', 'x'))).toEqual(['http', 429]);
    expect(esperas).toEqual([]);
  });

  it.each([401, 403])('%i para na hora, sem insistir', async (status) => {
    inventada.trocas.set('/en', status);
    expect(await codigoDe(abrirFonte().pedir('/en', 'x'))).toEqual(['negado', status]);
    expect([inventada.pedidos.length, esperas]).toEqual([1, []]);
  });

  it('desvio não é seguido, e sem rede o endereço não vai para o registro', async () => {
    inventada.trocas.set('/en', resposta(308, { Location: 'https://outro.exemplo' }));
    expect(await codigoDe(abrirFonte().pedir('/en', 'x'))).toEqual(['http', 308]);
    const semRede = abrirFonte({ tentativas: 2, buscar: () => Promise.reject(new Error(`getaddrinfo ${ENDERECO}`)) });
    const erro = (await semRede.pedir('/en', 'x').catch((e: unknown) => e)) as Parada;
    expect([erro.codigo, erro.message.includes('exemplo')]).toEqual(['rede', false]);
    expect(registro.join('\n')).not.toContain('exemplo');
  });

  it('com a marca da última vez, pergunta se mudou, e 304 não baixa nada', async () => {
    inventada.trocas.set('/en', resposta(200, { ETag: '"v1"', 'Last-Modified': 'Tue, 20 May 2031 10:00:00 GMT' }));
    const { marca } = await abrirFonte().pedir('/en', 'x');
    expect(marca).toEqual({ etag: '"v1"', modificada: 'Tue, 20 May 2031 10:00:00 GMT' });
    inventada.trocas.set('/en', () => new Response(null, { status: 304 }));
    expect(await abrirFonte().pedir('/en', 'x', marca)).toEqual({ html: null, marca });
    const { cabecalhos } = inventada.pedidos.at(-1)!;
    expect([cabecalhos.get('If-None-Match'), cabecalhos.get('If-Modified-Since')]).toEqual([marca!.etag, marca!.modificada]);
  });
});

describe('uma rodada', () => {
  it('a primeira traz as do filtro; a segunda, igual, não abre página nenhuma', async () => {
    const m = siteDeMentira();
    m.agora = AGORA + 30 * 24 * HORA; // nenhuma é recente
    // 8 da liga, e 2 da copa com o time
    const escolhidas = inventada.partidas.filter((p) => p.campeonato.startsWith('Liga Banana 2031') || [p.time1, p.time2].includes('Capivaras')).length;
    expect(resumo(await m.rodar())).toEqual(['gravada', escolhidas, 0, 0, 0, 0, 0]);
    expect(paginasPedidas()).toBe(escolhidas);
    expect(resumo(await m.rodar())).toEqual(['gravada', 0, 0, 0, escolhidas, 0, 0]);
    expect(paginasPedidas()).toBe(escolhidas);
    expect(m.envios[1]!.lidas).toEqual([]);
  });

  it('o ensaio conta tudo e não grava; funciona até com a sincronização pausada', async () => {
    const m = siteDeMentira({ teto: 3 });
    m.estado.pausada = true;
    const r = await m.rodar({ ensaio: true });
    expect(resumo(r)).toEqual(['ensaio', 3, 0, 0, 0, 0, r.noFiltro - 3]);
    expect(m.envios).toEqual([]);
  });

  it('pausada ou sem filtro: nenhum pedido à fonte', async () => {
    const pausada = siteDeMentira();
    pausada.estado.pausada = true;
    expect((await pausada.rodar()).situacao).toBe('pausada');
    expect((await siteDeMentira({ campeonatos: [], times: [] }).rodar()).situacao).toBe('sem_filtro');
    expect(inventada.pedidos).toEqual([]);
  });

  it('com o teto, as mais novas vêm primeiro e o resto fica para as próximas', async () => {
    const m = siteDeMentira({ times: [], teto: 5 });
    const daLiga = inventada.partidas.filter((p) => p.campeonato.startsWith('Liga')).map((p) => p.id);
    expect(resumo(await m.rodar())).toEqual(['gravada', 5, 0, 0, 0, 0, 3]);
    expect([...m.guardadas.keys()]).toEqual(daLiga.slice(0, 5));
    expect(resumo(await m.rodar())).toEqual(['gravada', 3, 0, 0, 5, 0, 0]);
    expect([...m.guardadas.keys()]).toEqual(daLiga);
  });

  it('a que mudou no índice é lida de novo, e só ela; a recente é conferida uma vez por dia', async () => {
    const m = siteDeMentira({ campeonatos: ['liga banana 2031'], times: [] });
    await m.rodar();
    const alvo = inventada.partidas.findLast((p) => p.campeonato.startsWith('Liga'))!;
    alvo.mapas[0]!.placar2 += 1;
    expect(resumo(await m.rodar())).toEqual(['gravada', 0, 1, 0, 7, 0, 0]);
    expect(m.guardadas.get(alvo.id)!.partida).toEqual(alvo);

    // só o número de um jogador mudou: o índice não conta isso
    inventada.partidas[0]!.jogadores[0]!.kills = 50;
    m.agora += 21 * HORA;
    const recentes = inventada.partidas.filter((p) => p.campeonato.startsWith('Liga') && p.dia >= '2031-05-08').length;
    expect(resumo(await m.rodar())).toEqual(['gravada', 0, 1, recentes - 1, 8 - recentes, 0, 0]);
  });

  it('marcadas para reler: todas de novo, e nada muda se nada mudou', async () => {
    const m = siteDeMentira({ times: [], teto: 5 });
    await m.rodar();
    await m.rodar();
    m.agora += HORA;
    m.estado.relerAntesDe = m.agora;
    expect(resumo(await m.rodar())).toEqual(['gravada', 0, 0, 5, 0, 0, 3]);
    expect(resumo(await m.rodar())).toEqual(['gravada', 0, 0, 3, 5, 0, 0]);
  });

  it('304 numa recente: nada é baixado, e ela conta como conferida', async () => {
    const m = siteDeMentira({ campeonatos: [], times: ['Capivaras'], dias: 2 });
    const { id } = inventada.partidas[0]!;
    const inteira = await html(`/en/match/${id}`);
    inventada.trocas.set(`/en/match/${id}`, () => new Response(inteira, { headers: { ETag: '"v1"' } }));
    await m.rodar();
    m.agora += 21 * HORA;
    inventada.trocas.set(`/en/match/${id}`, () => new Response(null, { status: 304 }));
    expect(resumo(await m.rodar())).toEqual(['gravada', 0, 0, 1, 0, 0, 0]);
    expect(m.envios.at(-1)).toMatchObject({ lidas: [], conferidas: [{ id }] });
  });

  it('página torta ou sumida: por padrão para tudo; com limite, só ela fica de fora', async () => {
    const m = siteDeMentira({ times: [] });
    inventada.trocas.set(`/en/match/${inventada.partidas[1]!.id}`, '<html>manutenção</html>');
    inventada.trocas.set(`/en/match/${inventada.partidas[4]!.id}`, 404);
    expect(await codigoDe(m.rodar())).toEqual(['invalidas', null]);
    expect([m.envios.length, paginasPedidas()]).toEqual([0, 2]); // parou na primeira
    expect(resumo(await m.rodar({ ensaio: true }))).toEqual(['ensaio', 6, 0, 0, 0, 2, 0]);
    expect(await codigoDe(m.rodar({ invalidasAceitas: 1 }))).toEqual(['invalidas', null]);
    expect(resumo(await m.rodar({ invalidasAceitas: 2 }))).toEqual(['gravada', 6, 0, 0, 0, 2, 0]);
  });

  it('a que o site já tem nunca é trocada por uma vazia', async () => {
    const m = siteDeMentira({ times: [] });
    await m.rodar();
    const p = inventada.partidas[0]!;
    p.ordem += 1;
    p.jogadores = [];
    expect(await codigoDe(m.rodar())).toEqual(['invalidas', null]);
    expect(m.envios).toHaveLength(1);
  });

  it('se a maioria vem sem jogadores, a página mudou de jeito: nada entra', async () => {
    for (const p of inventada.partidas.slice(2)) p.jogadores = [];
    const m = siteDeMentira({ times: [] });
    expect(await codigoDe(m.rodar())).toEqual(['formato', null]);
    expect(m.envios).toEqual([]);
    // se a fonte é assim mesmo, quem roda diz
    expect((await m.rodar({ aceitarQueda: true })).situacao).toBe('gravada');
  });

  it('perto do prazo do GitHub ela para de abrir páginas, grava o que leu e deixa o resto para a próxima', async () => {
    const m = siteDeMentira({ times: [] });
    let relogio = AGORA;
    const devagar = () => (relogio += 4 * 60 * 1000);
    const r = await m.rodar({ agora: devagar });
    expect([r.situacao, r.novas.length > 0, r.novas.length + r.faltam]).toEqual(['gravada', true, 8]);
    expect(r.faltam).toBeGreaterThan(0);
    expect(resumo(await m.rodar())).toEqual(['gravada', r.faltam, 0, 0, r.novas.length, 0, 0]);
  });

  it('com o teto menor que as recentes, a segunda olhada passa por todas', async () => {
    inventada = inventarFonte({ quantas: 12 });
    for (const p of inventada.partidas) Object.assign(p, { dia: '2031-05-20', campeonato: 'Liga Banana 2031' });
    const m = siteDeMentira({ times: [], teto: 2 });
    for (let i = 0; i < 6; i++) await m.rodar();
    const antes = m.agora;
    for (let i = 0; i < 8; i++) {
      m.agora += 11 * HORA;
      await m.rodar();
    }
    expect([...m.guardadas.values()].filter((g) => g.lidaEm === antes)).toEqual([]);
  });

  it('fonte que encolhe mais de 10% para tudo, a não ser que quem roda diga que é isso mesmo', async () => {
    inventada = inventarFonte({ quantas: 30 });
    const m = siteDeMentira({ times: [] });
    await m.rodar();
    inventada.partidas.splice(0, 4);
    expect(await codigoDe(m.rodar())).toEqual(['encolheu', null]);
    const r = await m.rodar({ aceitarQueda: true });
    expect([r.situacao, r.sumidas]).toEqual(['gravada', 3]);
    expect(m.guardadas.size).toBe(20); // nenhuma foi apagada
    // aceita uma vez, as próximas rodadas seguem; se sumirem outras, para de novo
    expect((await m.rodar()).situacao).toBe('gravada');
    const outras = inventada.partidas.filter((p) => p.campeonato.startsWith('Liga')).slice(0, 3);
    inventada.partidas.push(...inventarFonte({ quantas: 60 }).partidas.slice(40));
    for (const p of outras) inventada.partidas.splice(inventada.partidas.indexOf(p), 1);
    expect(await codigoDe(m.rodar())).toEqual(['encolheu', null]);
  });

  it('uma linha torta do índice só importa se for do filtro', async () => {
    inventada = inventarFonte({ quantas: 40 });
    const daCopa = inventada.partidas.find((p) => p.campeonato.startsWith('Copa') && ![p.time1, p.time2].includes('Capivaras'))!;
    daCopa.formato = -1;
    expect((await siteDeMentira().rodar()).situacao).toBe('gravada');
    inventada.partidas[0]!.formato = -1;
    expect(await codigoDe(siteDeMentira().rodar())).toEqual(['invalidas', null]);
  });

  it('o registro, que é público, só tem contagens', async () => {
    const m = siteDeMentira({ times: ['Capivaras', 'Time Digitado Errado'] });
    const r = await m.rodar();
    expect(r.semPartida).toEqual(['Time Digitado Errado']);
    const tudo = registro.join('\n');
    expect(tudo).toContain('partida 1 de');
    for (const p of inventada.partidas) for (const nome of [p.id, p.campeonato, p.time1, p.time2, ...p.jogadores.map((j) => j.apelido)]) expect(tudo).not.toContain(nome);
    expect(tudo).not.toMatch(/exemplo|Errado/);
  });
});

describe('a conversa com o site', () => {
  it('tenta de novo sem rede e com 5xx, assinando outra vez; um não do site é definitivo', async () => {
    const numeros: (string | null)[] = [];
    const vindas: (() => Promise<Response>)[] = [() => Promise.reject(new Error('rede')), () => Promise.resolve(new Response('', { status: 502 })), () => Promise.resolve(Response.json({ novas: 1 }))];
    const buscar: typeof fetch = (_, init) => {
      numeros.push(new Headers(init?.headers).get('X-Site-Numero'));
      return (vindas.shift() ?? (() => Promise.resolve(Response.json({ erro: 'velha' }, { status: 409 }))))();
    };
    const site = abrirSite('https://site.exemplo', 'chave', { buscar, esperar: () => Promise.resolve() });
    expect(await site.gravar({} as EnvioDasPartidas)).toEqual({ novas: 1 });
    expect(new Set(numeros).size).toBe(3);
    await expect(site.estado()).rejects.toMatchObject({ codigo: 'velha' });
    expect(numeros).toHaveLength(4);
  });
});

describe('o filtro', () => {
  const c = (mais: Partial<ConfigDasPartidas>): ConfigDasPartidas => ({ ...CONFIG_INICIAL, ...mais });
  const jogo = { campeonato: 'Liga Banana 2031 Stage 1', time1: 'DarkZero Esports', time2: 'Capivaras' };

  it('campeonato pelo começo do nome, em palavras inteiras; time em qualquer jeito de escrever', () => {
    expect(['liga banana', 'LIGA  Banana 2031', 'Liga Ban', 'Banana 2031', 'Liga Banana 2031 Stage 1 Extra'].map((n) => estaNoFiltro(c({ campeonatos: [n] }), jogo))).toEqual([true, true, false, false, false]);
    expect(['dz', 'DarkZero', 'capivaras', 'DarkZero AC', 'Capivara'].map((n) => estaNoFiltro(c({ times: [n] }), jogo))).toEqual([true, true, true, false, false]);
  });

  it('com as duas listas, basta uma, ou têm que ser as duas; sem nenhuma, nada entra', () => {
    const [sim, nao] = [{ campeonatos: ['Liga Banana'], times: ['Outro'] }, { campeonatos: ['Copa'], times: ['Outro'] }];
    expect([sim, nao].map((l) => estaNoFiltro(c(l), jogo))).toEqual([true, false]);
    expect([sim, { ...sim, times: ['DZ'] }, { ...sim, times: [] }].map((l) => estaNoFiltro(c({ ...l, combinar: 'as_duas' }), jogo))).toEqual([false, true, true]);
    expect(estaNoFiltro(c({}), jogo)).toBe(false);
    expect(semPartida(c({ campeonatos: ['Liga Banana', 'Copa'], times: ['DZ', 'Outro'] }), [jogo])).toEqual(['Copa', 'Outro']);
  });

  it('o time que o site não conhece é apontado; o de base conta pelo principal', () => {
    const doSite = new Set(['capivaras']);
    expect(['Cloud9', 'DarkZero Academy', 'Capivaras', 'Capivaras AC', '100 Thieves', 'Time Novo'].map((t) => eMapeado(t, doSite))).toEqual([true, true, true, true, true, false]);
  });
});
