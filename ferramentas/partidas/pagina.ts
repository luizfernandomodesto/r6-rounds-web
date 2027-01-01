/**
 * A página de uma partida. Nada aqui olha para classe de CSS nem para posição na tela: os mapas são os elementos com a chave de um mapa,
 * o veto são as linhas numeradas com um verbo, e cada número do jogador sai da coluna com o título dele.
 */
import { z } from 'zod';
import { ACOES_DO_VETO, FORMATO_DO_ID, type JogadorDaPartida, type MapaDaPartida, type Partida, type PassoDoVeto } from '../../shared/partidas.ts';
import type { DoIndice } from './indice.ts';
import { arvoreDaPagina, ehElemento, type Elemento, type No, textosDe, todosOs } from './rsc.ts';

const texto = z.string().max(120).refine((t) => t.trim() !== '');
const contagem = z.int().min(0).max(999);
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
  placar1: contagem,
  placar2: contagem,
  mapas: z.array(z.strictObject({ nome: texto, placar1: contagem, placar2: contagem })).max(9),
  veto: z.array(z.strictObject({ passo: contagem, time: time.nullable(), acao: z.enum(ACOES_DO_VETO), mapa: texto })).max(30),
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
export type Aviso = 'sem_mapas' | 'sem_veto' | 'sem_jogadores' | 'jogadores_com_erro' | 'mapas_diferentes_do_indice' | 'tem_parciais';
export interface Lida {
  partida: Partida;
  avisos: Aviso[];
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
  const fase = titulo[1]?.replace(/^\s*·\s*/, '').trim() ?? '';

  const qualTime = (nome: string | null): 1 | 2 | null => (nome === p.team1 ? 1 : nome === p.team2 ? 2 : null);
  const { mapas, parciais } = lerMapas(elementos);
  const veto = lerVeto(elementos, qualTime);
  const linhas = lerJogadores(arvore, qualTime);
  const jogadores = linhas.filter((j) => !ERRO_DE_PLANILHA.test(j.apelido));

  if (parciais) avisos.push('tem_parciais');
  if (mapas.length === 0) avisos.push('sem_mapas');
  if (veto.length === 0) avisos.push('sem_veto');
  if (jogadores.length < linhas.length) avisos.push('jogadores_com_erro');
  if (jogadores.length === 0) avisos.push('sem_jogadores');
  const juntos = (l: readonly (readonly [string, number, number])[]) => JSON.stringify(l.map((m) => JSON.stringify(m)).sort());
  if (juntos(mapas.map((m) => [m.nome, m.placar1, m.placar2])) !== juntos(p.mapas.map((m) => [m.map_name, m.score1, m.score2]))) avisos.push('mapas_diferentes_do_indice');

  const lida = SchemaDaPartida.safeParse({
    id: p.id, campeonato: p.tournament, fase: fase || null, dia: p.date, formato: p.format, ordem: p.match_order,
    time1: p.team1, time2: p.team2, placar1: p.score1, placar2: p.score2, mapas, veto, jogadores,
  });
  if (!lida.success) throw new PaginaTorta(`campo fora do esperado: ${[...new Set(lida.error.issues.map((i) => i.path.filter((x) => typeof x === 'string').join('.')))].join(', ')}`);
  return { partida: lida.data, avisos };
}

/** Três partes: o lado do primeiro time, o nome do mapa e o lado do segundo. O placar é o número mais perto do nome; os outros dois são os de ataque e defesa. */
function lerMapas(elementos: readonly Elemento[]): { mapas: MapaDaPartida[]; parciais: boolean } {
  const mapas: MapaDaPartida[] = [];
  let parciais = false;
  for (const e of elementos) {
    if (e.chave === null || !FORMATO_DO_ID.test(e.chave)) continue;
    const partes = e.filhos.filter(ehElemento).map((f) => textosDe(f.filhos));
    const meio = partes.findIndex((t) => t.length === 1 && !/^[\s\d—–-]*$/.test(t[0]!));
    if (meio < 1 || partes.length !== 3) throw new PaginaTorta('um mapa sem o nome no meio');
    const [de, para] = [partes[0]!, partes[2]!].map((t) => t.flatMap(numerosDe));
    const [placar1, placar2] = [de!.at(-1), para![0]];
    if (placar1 === undefined || placar2 === undefined) throw new PaginaTorta('um mapa sem placar');
    parciais ||= [...de!.slice(0, -1), ...para!.slice(1)].some((n) => n !== 0);
    mapas.push({ nome: partes[1]![0]!, placar1, placar2 });
  }
  return { mapas, parciais };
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

/** A fonte às vezes publica "#N/A" no lugar do jogador, com tudo zerado: não é ninguém, e aqueles zeros não são números dele. */
const ERRO_DE_PLANILHA = /^\s*#(?:N\/A|REF!|VALUE!|NAME\?|DIV\/0!|NULL!|NUM!|ERROR!)\s*$/i;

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
