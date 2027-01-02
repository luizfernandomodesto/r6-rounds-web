/**
 * A página de uma partida. Nada aqui olha para classe de CSS nem para posição na tela: os mapas são os elementos com a chave de um mapa,
 * o veto são as linhas numeradas com um verbo, e cada número do jogador sai da coluna com o título dele.
 */
import { z } from 'zod';
import { ACOES_DO_VETO, ehCaminhoDeLogo, FORMATO_DO_ID, type JogadorDaPartida, type LogoDoTimeOficial, type MapaDaPartida, type NumerosDoTime, type Partida, type PassoDoVeto } from '../../shared/partidas.ts';
import type { DoIndice } from './indice.ts';
import { ERRO_DE_PLANILHA } from './planilha.ts';
import { arvoreDaPagina, ehElemento, type Elemento, type No, textosDe, todosOs } from './rsc.ts';

const texto = z.string().max(120).refine((t) => t.trim() !== '');
const contagem = z.int().min(0).max(999);
const placar = contagem.nullable();
const numero = z.number().min(0).max(100_000).nullable();
const time = z.union([z.literal(1), z.literal(2)]);

const SchemaDaPartida = z.strictObject({
  id: z.string().regex(FORMATO_DO_ID),
  campeonato: texto,
  fase: texto.nullable(),
  dia: z.iso.date(),
  formato: z.int().min(0).max(9),
  ordem: z.int().min(0),
  time1: texto,
  time2: texto,
  placar1: placar,
  placar2: placar,
  mapas: z.array(z.strictObject({ nome: texto, placar1: placar, placar2: placar })).max(9),
  veto: z.array(z.strictObject({ passo: contagem, time: time.nullable(), acao: z.enum(ACOES_DO_VETO), mapa: texto })).max(30),
  numeros: z.array(z.strictObject({ time, plants: numero, retake: numero, com5v4: numero, com4v5: numero })).max(2),
  jogadores: z
    .array(
      z.strictObject({
        time, apelido: texto, rating: numero, kills: numero, deaths: numero, opk: numero, opd: numero, clutches: numero, plants: numero,
        hs: numero, kost: numero, trades: numero, vivo: numero,
      }),
    )
    .max(30),
}) satisfies z.ZodType<Partida>;

/** O que não impede de gravar, mas vale contar. */
export type Aviso = 'sem_mapas' | 'sem_veto' | 'sem_jogadores' | 'sem_numeros_do_time' | 'com_erro_de_planilha' | 'mapas_sem_placar' | 'mapas_diferentes_do_indice' | 'tem_parciais';
export interface Lida {
  partida: Partida;
  avisos: Aviso[];
  /** Algum "#N/A" no lugar de um dado: o que falta pode ser só defeito de agora. */
  comErro: boolean;
  /** As logos dos dois times, das que a página mostra. */
  logos: LogoDoTimeOficial[];
}

/** O que está errado na página. Não leva nada do que ela diz: o motivo vai para um registro público. */
export class PaginaTorta extends Error {}

const numerosDe = (t: string): number[] => (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);

export function lerPagina(html: string, p: DoIndice): Lida {
  const arvore = arvoreDaPagina(html);
  const elementos = [...todosOs(arvore)];
  if (elementos.length === 0) throw new PaginaTorta('sem dados dentro');
  const avisos: Aviso[] = [];

  const titulo = elementos.map((e) => textosDe(e.filhos)).find((t) => t[0] === p.tournament && t.length <= 2);
  if (!titulo) throw new PaginaTorta('sem o campeonato');
  const escrita = titulo[1]?.replace(/^\s*·\s*/, '').trim() ?? '';
  const fase = ERRO_DE_PLANILHA.test(escrita) ? '' : escrita;

  const qualTime = (nome: string | null): 1 | 2 | null => (nome === p.team1 ? 1 : nome === p.team2 ? 2 : null);
  const { mapas: todosOsMapas, parciais } = lerMapas(elementos);
  const mapas = todosOsMapas.filter((m) => !ERRO_DE_PLANILHA.test(m.nome));
  const veto = lerVeto(elementos, qualTime).filter((v) => !ERRO_DE_PLANILHA.test(v.mapa));
  const linhas = lerJogadores(arvore, qualTime);
  const jogadores = linhas.filter((j) => !ERRO_DE_PLANILHA.test(j.apelido));
  const numeros = lerNumerosDosTimes(elementos, qualTime);
  const comErro = [escrita, ...textosDe(arvore)].some((t) => ERRO_DE_PLANILHA.test(t));

  if (parciais) avisos.push('tem_parciais');
  if (mapas.length === 0) avisos.push('sem_mapas');
  if (veto.length === 0) avisos.push('sem_veto');
  if (mapas.some((m) => m.placar1 === null || m.placar2 === null)) avisos.push('mapas_sem_placar');
  if (comErro) avisos.push('com_erro_de_planilha');
  if (numeros.length === 0) avisos.push('sem_numeros_do_time');
  if (jogadores.length === 0) avisos.push('sem_jogadores');
  const juntos = (l: readonly (readonly [string, number | null, number | null])[]) => JSON.stringify(l.map((m) => JSON.stringify(m)).sort());
  if (juntos(mapas.map((m) => [m.nome, m.placar1, m.placar2])) !== juntos(p.mapas.map((m) => [m.map_name, m.score1, m.score2]))) avisos.push('mapas_diferentes_do_indice');

  const lida = SchemaDaPartida.safeParse({
    id: p.id, campeonato: p.tournament, fase: fase || null, dia: p.date, formato: p.format, ordem: p.match_order,
    time1: p.team1, time2: p.team2, placar1: p.score1, placar2: p.score2, mapas, veto, numeros, jogadores,
  });
  if (!lida.success) throw new PaginaTorta(`campo fora do esperado: ${[...new Set(lida.error.issues.map((i) => i.path.filter((x) => typeof x === 'string').join('.')))].join(', ')}`);
  return { partida: lida.data, avisos, comErro, logos: lerLogos(elementos, [p.team1, p.team2]) };
}

/** Três partes: o lado do primeiro time, o nome do mapa e o lado do segundo. O placar é o número encostado no nome; os outros dois, depois do traço, são os de ataque e defesa, e nunca servem de placar. */
function lerMapas(elementos: readonly Elemento[]): { mapas: MapaDaPartida[]; parciais: boolean } {
  const mapas: MapaDaPartida[] = [];
  let parciais = false;
  for (const e of elementos) {
    if (e.chave === null || !FORMATO_DO_ID.test(e.chave)) continue;
    const partes = e.filhos.filter(ehElemento).map((f) => textosDe(f.filhos));
    const meio = partes.findIndex((t) => t.length === 1 && !/^[\s\d—–-]*$/.test(t[0]!));
    if (meio < 1 || partes.length !== 3) throw new PaginaTorta('um mapa sem o nome no meio');
    const [de, para] = [partes[0]!, partes[2]!];
    mapas.push({ nome: partes[1]![0]!, placar1: placarDe(de.at(-1)), placar2: placarDe(para[0]) });
    parciais ||= [...de.slice(0, -1), ...para.slice(1)].flatMap(numerosDe).some((n) => n !== 0);
  }
  return { mapas, parciais };
}

/** O número, ou null se no lugar dele há um traço, "#N/A" ou nada. Qualquer outra coisa é a página que mudou. */
function placarDe(t: string | undefined): number | null {
  if (t === undefined || /^[\s—–-]*$/.test(t) || ERRO_DE_PLANILHA.test(t)) return null;
  if (!/^\s*\d{1,3}\s*$/.test(t)) throw new PaginaTorta('um mapa com um placar que não entendi');
  return Number(t);
}

const VERBOS: Readonly<Record<string, PassoDoVeto['acao']>> = { removeu: 'removeu', removed: 'removeu', banned: 'removeu', escolheu: 'escolheu', picked: 'escolheu', restou: 'restou', remaining: 'restou', decider: 'restou' };

function lerVeto(elementos: readonly Elemento[], qualTime: (nome: string) => 1 | 2 | null): PassoDoVeto[] {
  const veto: PassoDoVeto[] = [];
  for (const e of elementos) {
    const [n, ponto, ...resto] = textosDe(e.filhos);
    if (e.chave === null || n !== e.chave || ponto !== '.' || !/^\d+$/.test(e.chave)) continue;
    const mapa = resto.at(-1);
    const verbo = (t: string | undefined) => (t === undefined ? undefined : VERBOS[t.trim().toLowerCase()]);
    if (resto.length === 3 && verbo(resto[0]) === 'restou') veto.push({ passo: Number(n), time: null, acao: 'restou', mapa: mapa! });
    else {
      const [time, acao] = [qualTime(resto[0] ?? ''), verbo(resto[1])];
      if (resto.length !== 3 || time === null || !acao || acao === 'restou') throw new PaginaTorta('um passo do veto que não entendi');
      veto.push({ passo: Number(n), time, acao, mapa: mapa! });
    }
  }
  return veto.sort((x, y) => x.passo - y.passo);
}

const DO_TIME: Readonly<Record<string, Exclude<keyof NumerosDoTime, 'time'>>> = { plants: 'plants', retake: 'retake', '5v4 conv.': 'com5v4', '4v5 conv.': 'com4v5' };

/** O quadro de cada time: células com o título como chave e, depois dele, o número em %. A tabela dos jogadores também tem "Plants", mas sem %. */
function lerNumerosDosTimes(elementos: readonly Elemento[], qualTime: (nome: string | null) => 1 | 2 | null): NumerosDoTime[] {
  const numeros: NumerosDoTime[] = [];
  for (const e of elementos) {
    const time = qualTime(e.chave);
    if (time === null || numeros.some((n) => n.time === time)) continue;
    const celulas = [...todosOs(e.filhos)].flatMap((c) => {
      const campo = DO_TIME[c.chave?.trim().toLowerCase() ?? ''];
      const [, valor] = textosDe(c.filhos);
      return campo && valor !== undefined ? [[campo, /^\s*(\d+(?:\.\d+)?)\s*%\s*$/.exec(valor)?.[1]] as const] : [];
    });
    if (celulas.length === 0) continue;
    const de = (campo: string): number | null => {
      const valor = celulas.find(([c]) => c === campo)?.[1];
      return valor === undefined ? null : Number(valor);
    };
    numeros.push({ time, plants: de('plants'), retake: de('retake'), com5v4: de('com5v4'), com4v5: de('com4v5') });
  }
  return numeros.sort((x, y) => x.time - y.time);
}

/** A imagem com o nome do time no `alt`. A que não mora na própria fonte não serve: o coletor só busca coisas dela. */
function lerLogos(elementos: readonly Elemento[], times: readonly string[]): LogoDoTimeOficial[] {
  return times.flatMap((nome) => {
    const logo = elementos.find((e) => e.props['alt'] === nome && ehCaminhoDeLogo(e.props['src']))?.props['src'] as string | undefined;
    return logo === undefined ? [] : [{ nome, logo }];
  });
}

type Numeros = Omit<JogadorDaPartida, 'time' | 'apelido'>;
/** O título de cada coluna e o que ela diz. "35-19 (+16)" são dois números e uma conta; "-" é sem dado. */
const um = (campo: keyof Numeros) => (t: string): Partial<Numeros> => ({ [campo]: numerosDe(t)[0] ?? null });
const dois = (a: keyof Numeros, b: keyof Numeros) => (t: string): Partial<Numeros> => {
  const par = /^\s*(\d+)\s*-\s*(\d+)/.exec(t);
  return { [a]: par ? Number(par[1]) : null, [b]: par ? Number(par[2]) : null };
};
const COLUNAS: Readonly<Record<string, (t: string) => Partial<Numeros>>> = {
  rating: um('rating'), kd: dois('kills', 'deaths'), entry: dois('opk', 'opd'), clutches: um('clutches'), plants: um('plants'),
  'hs%': um('hs'), kost: um('kost'), trade: um('trades'), alive: um('vivo'),
};
const E_O_JOGADOR = new Set(['jogador', 'player']);
const nomeDaColuna = (e: Elemento): string => (e.chave ?? textosDe(e.filhos).join('')).trim().toLowerCase();

/** As tabelas com a linha de títulos "Jogador, Rating, KD...". O time é a chave do quadro em que ela está. */
function lerJogadores(arvore: readonly No[], qualTime: (nome: string | null) => 1 | 2 | null): JogadorDaPartida[] {
  const jogadores: JogadorDaPartida[] = [];
  const descer = (nos: readonly No[], time: 1 | 2 | null): void => {
    for (const e of nos.filter(ehElemento)) {
      const dono = qualTime(e.chave) ?? time;
      const linhas = e.filhos.filter(ehElemento);
      const titulos = linhas[0]?.filhos.filter(ehElemento).map(nomeDaColuna) ?? [];
      if (!E_O_JOGADOR.has(titulos[0] ?? '')) {
        descer(e.filhos, dono);
        continue;
      }
      if (dono === null) throw new PaginaTorta('uma tabela de jogadores sem time');
      const faltam = Object.keys(COLUNAS).filter((c) => !titulos.includes(c));
      if (faltam.length) throw new PaginaTorta(`a tabela de jogadores sem as colunas: ${faltam.join(', ')}`);
      for (const linha of linhas.slice(1)) {
        const celulas = linha.filhos.filter(ehElemento).map((c) => textosDe(c.filhos).join(''));
        if (celulas.length !== titulos.length) throw new PaginaTorta('uma linha de jogador com colunas a mais ou a menos');
        const numeros = Object.assign({}, ...titulos.map((t, i) => COLUNAS[t]?.(celulas[i]!) ?? {})) as Numeros;
        jogadores.push({ time: dono, apelido: celulas[0]!, ...numeros });
      }
    }
  };
  descer(arvore, null);
  return jogadores;
}
