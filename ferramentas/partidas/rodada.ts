/**
 * Uma rodada da sincronização: pergunta ao site o que ele tem, olha o índice da fonte, abre só as páginas que precisa e manda tudo de uma
 * vez. Qualquer coisa estranha para a rodada antes de gravar, e o site continua com o que tinha.
 */
import { createHash } from 'node:crypto';
import { caiuDemais, conferirPartida, type EnvioDasPartidas, type EstadoParaOColetor, estaNoFiltro, fonteEncolheu, FORMATO_DAS_PARTIDAS, type Partida, type PartidaJaGuardada, semPartida, temFiltro } from '../../shared/partidas.ts';
import { Parada } from './falha.ts';
import type { Fonte } from './fonte.ts';
import { type DoIndice, lerIndice } from './indice.ts';
import { type Aviso, lerPagina, PaginaTorta } from './pagina.ts';
import type { Site } from './site.ts';

const PAGINAS = { inicial: '/en', estatisticas: '/en/stats', partida: (id: string) => `/en/match/${id}` } as const;

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
/** Uma partida recente ainda pode ser corrigida na fonte sem que o índice mude (os números dos jogadores não estão nele). */
const RECENTE = { dias: 14, relerDepoisDe: 20 * HORA } as const;

/** O GitHub corta a rodada aos 45 minutos, e só se grava no fim: antes disso ela para de abrir páginas, e o resto fica para a próxima. */
const PRAZO = 30 * 60 * 1000;

export interface Opcoes {
  /** Coleta, confere e conta, mas não grava nada. */
  ensaio: boolean;
  /** A fonte encolheu mesmo (virada de temporada), ou tem mesmo muitas partidas sem jogadores: vale o que veio. */
  aceitarQueda: boolean;
  /** Quantas páginas tortas não param a rodada. Elas ficam de fora, e são tentadas de novo na próxima. */
  invalidasAceitas: number;
  agora?: () => number;
  anotar?: (linha: string) => void;
}

export interface Resumo {
  situacao: 'gravada' | 'ensaio' | 'pausada' | 'sem_filtro';
  naFonte: number;
  noFiltro: number;
  lidas: number;
  novas: Partida[];
  atualizadas: Partida[];
  inalteradas: number;
  /** As que nem precisaram ser abertas: o índice diz que são as mesmas. */
  puladas: number;
  invalidas: number;
  /** Ficaram para a próxima rodada, pelo teto ou pelo prazo. */
  faltam: number;
  avisos: Partial<Record<Aviso, number>>;
  sumidas: number;
  /** Nomes do filtro que não acharam nada: no registro público vai só a quantidade. */
  semPartida: string[];
}

const NADA: Omit<Resumo, 'situacao'> = { naFonte: 0, noFiltro: 0, lidas: 0, novas: [], atualizadas: [], inalteradas: 0, puladas: 0, invalidas: 0, faltam: 0, avisos: {}, sumidas: 0, semPartida: [] };

export async function rodar(fonte: Fonte, site: Site, estado: EstadoParaOColetor, opcoes: Opcoes): Promise<Resumo> {
  const { ensaio, aceitarQueda, invalidasAceitas, agora = () => Date.now(), anotar = () => undefined } = opcoes;
  const { config } = estado;
  if (estado.pausada && !ensaio) return { ...NADA, situacao: 'pausada' };
  if (!temFiltro(config)) return { ...NADA, situacao: 'sem_filtro' };
  fonte.pausa = config.pausa;
  const comeco = agora();

  // ---- o índice: duas páginas
  const inicial = await fonte.pedir(PAGINAS.inicial, 'índice 1 de 2');
  const estatisticas = await fonte.pedir(PAGINAS.estatisticas, 'índice 2 de 2');
  const indice = lerIndice(inicial.html ?? '', estatisticas.html ?? '');
  if (estado.fonte && !aceitarQueda && fonteEncolheu(estado.fonte, indice.contagem)) {
    const [a, d] = [estado.fonte, indice.contagem];
    throw new Parada('encolheu', `a fonte encolheu: de ${a.partidas} para ${d.partidas} partidas, de ${a.mapas} para ${d.mapas} mapas, de ${a.bans} para ${d.bans} bans`);
  }
  const naFonte = new Set(indice.partidas.map((p) => p.id));
  const sumidas = estado.partidas.filter((p) => !naFonte.has(p.id)).length;
  // (o site não apaga as que sumiram: as de antes já foram aceitas, e não podem parar as próximas rodadas)
  if (sumidas - estado.sumidas > 2 && !aceitarQueda && caiuDemais(estado.partidas.length - estado.sumidas, estado.partidas.length - sumidas)) {
    throw new Parada('encolheu', `${sumidas} das ${estado.partidas.length} partidas guardadas sumiram da fonte`);
  }

  // ---- o filtro
  const jogo = (p: DoIndice) => ({ campeonato: p.tournament, time1: p.team1, time2: p.team2 });
  const desde = config.dias === null ? '' : new Date(agora() - config.dias * DIA).toISOString().slice(0, 10);
  const escolhidas = indice.partidas.filter((p) => p.date >= desde && estaNoFiltro(config, jogo(p)));
  let invalidas = indice.tortas.filter((t) => estaNoFiltro(config, t)).length;

  // ---- o que abrir
  const fila = oQueAbrir(escolhidas, estado, agora());
  const daVez = fila.slice(0, config.teto);
  anotar(`${indice.partidas.length} partidas na fonte, ${escolhidas.length} no filtro, ${fila.length} para abrir, ${daVez.length} nesta rodada`);

  const lidas: EnvioDasPartidas['lidas'] = [];
  const conferidas: EnvioDasPartidas['conferidas'] = [];
  const avisos: Resumo['avisos'] = {};
  const demais = (): boolean => !ensaio && invalidas > invalidasAceitas;
  const parar = (): never => {
    throw new Parada('invalidas', `${invalidas} partida(s) com página torta; o limite é ${invalidasAceitas}`);
  };
  if (demais()) parar();
  let vistas = 0;
  for (const [i, { partida: p, guardada, perguntar }] of daVez.entries()) {
    if (agora() - comeco > PRAZO) {
      anotar('passou do prazo da rodada: o resto fica para a próxima');
      break;
    }
    vistas += 1;
    const nome = `partida ${i + 1} de ${daVez.length}`;
    try {
      const { html, marca } = await pedirPartida(fonte, p.id, nome, perguntar ? (guardada?.marca ?? null) : null);
      if (html === null) {
        conferidas.push({ id: p.id, indice: p.hash });
        continue;
      }
      const lida = lerPagina(html, p);
      // a mesma conferência que o site vai fazer: é ela que dá a ordem dos campos, e com ela o hash
      const partida = conferirPartida(lida.partida);
      if (!partida) throw new PaginaTorta('o site não aceitaria');
      if (guardada && (['mapas', 'veto', 'jogadores'] as const).some((parte) => guardada.tem[parte] && partida[parte].length === 0)) {
        throw new PaginaTorta('veio sem uma parte que o site já tem');
      }
      for (const aviso of lida.avisos) avisos[aviso] = (avisos[aviso] ?? 0) + 1;
      lidas.push({ partida, indice: p.hash, marca });
    } catch (erro) {
      if (!(erro instanceof PaginaTorta)) throw erro;
      invalidas += 1;
      anotar(`${nome}: inválida (${erro.message})`);
      if (demais()) parar();
    }
  }
  if (!aceitarQueda && lidas.length >= 5 && lidas.filter((l) => l.partida.jogadores.length === 0).length > lidas.length / 2) {
    throw new Parada('formato', 'mais da metade das páginas veio sem jogadores: a fonte mudou de jeito');
  }

  // ---- a diferença
  const hashes = new Map(estado.partidas.map((p) => [p.id, p.hash]));
  const hashDe = (p: Partida): string => createHash('sha256').update(JSON.stringify(p)).digest('hex');
  const novas = lidas.filter((l) => !hashes.has(l.partida.id)).map((l) => l.partida);
  const atualizadas = lidas.filter((l) => hashes.has(l.partida.id) && hashes.get(l.partida.id) !== hashDe(l.partida)).map((l) => l.partida);
  const semNada = semPartida(config, indice.partidas.map(jogo));
  const resumo: Resumo = {
    situacao: 'ensaio', naFonte: indice.partidas.length, noFiltro: escolhidas.length, lidas: lidas.length + conferidas.length, novas, atualizadas,
    inalteradas: lidas.length + conferidas.length - novas.length - atualizadas.length, puladas: escolhidas.length - fila.length, invalidas,
    faltam: fila.slice(vistas).filter((f) => f.precisa).length, avisos, sumidas, semPartida: semNada,
  };
  if (ensaio) return resumo;

  await site.gravar({
    formato: FORMATO_DAS_PARTIDAS, base: estado.base, hora: estado.hora, relerAntesDe: estado.relerAntesDe, lidas, conferidas, fonte: indice.contagem, sumidas, noFiltro: escolhidas.length, faltam: resumo.faltam, semPartida: semNada, invalidas, aceitarQueda,
  });
  return { ...resumo, situacao: 'gravada' };
}

interface ParaAbrir {
  partida: DoIndice;
  guardada: PartidaJaGuardada | undefined;
  /** Sem isto o site ficaria com falta ou com dado velho; as outras são só uma segunda olhada. */
  precisa: boolean;
  /** Basta perguntar à fonte se a página mudou. */
  perguntar: boolean;
}

/** As novas primeiro, da mais recente para a mais antiga; depois as que mudaram, as marcadas para reler e a segunda olhada nas recentes. */
function oQueAbrir(escolhidas: readonly DoIndice[], estado: EstadoParaOColetor, agora: number): ParaAbrir[] {
  const guardadas = new Map(estado.partidas.map((p) => [p.id, p]));
  const recentes = new Date(agora - RECENTE.dias * DIA).toISOString().slice(0, 10);
  const grupos: ParaAbrir[][] = [[], [], [], []];
  for (const partida of escolhidas) {
    const guardada = guardadas.get(partida.id);
    const grupo = !guardada ? 0 : guardada.indice !== partida.hash ? 1 : guardada.lidaEm < estado.relerAntesDe ? 2 : partida.date >= recentes && agora - guardada.lidaEm > RECENTE.relerDepoisDe ? 3 : null;
    if (grupo !== null) grupos[grupo]!.push({ partida, guardada, precisa: grupo < 3, perguntar: grupo === 3 });
  }
  for (const g of grupos) g.sort((x, y) => y.partida.date.localeCompare(x.partida.date) || y.partida.match_order - x.partida.match_order);
  // a segunda olhada começa por quem espera há mais tempo: com o teto baixo, seriam sempre as mesmas
  grupos[3]!.sort((x, y) => x.guardada!.lidaEm - y.guardada!.lidaEm);
  return grupos.flat();
}

/** Uma página que sumiu é um problema daquela partida, e não da fonte inteira. */
async function pedirPartida(fonte: Fonte, id: string, nome: string, marca: PartidaJaGuardada['marca'] | null) {
  try {
    return await fonte.pedir(PAGINAS.partida(id), nome, marca);
  } catch (erro) {
    if (erro instanceof Parada && (erro.http === 404 || erro.http === 410)) throw new PaginaTorta('a página não existe');
    throw erro;
  }
}
