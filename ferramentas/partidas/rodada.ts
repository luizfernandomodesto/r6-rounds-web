/**
 * Uma rodada da sincronização: pergunta ao site o que ele tem, olha o índice da fonte, abre só as páginas que precisa e manda tudo de uma
 * vez. Uma página com defeito fica de fora e é contada; muitas param a rodada antes de gravar (limiteDeTortas), e o site continua com o que
 * tinha. Se a fonte cai no meio, o que já foi lido entra, e a rodada fica marcada como parcial.
 */
import { createHash } from 'node:crypto';
import {
  caiuDemais, conferirPartida, type EnvioDasPartidas, type EstadoParaOColetor, estaNoFiltro, fonteEncolheu, FORMATO_DAS_PARTIDAS, type LogoDoTimeOficial, MAXIMO_DE_LIGAS, MAXIMO_DE_LOGOS_POR_ENVIO, MAXIMO_DE_TORTAS, type Partida,
  PARTES_DA_PAGINA, type PartidaJaGuardada, semPartida, temFiltro,
} from '../../shared/partidas.ts';
import { Parada } from './falha.ts';
import type { Fonte } from './fonte.ts';
import { type DoIndice, lerIndice } from './indice.ts';
import { buscarLogos, type LogosDaRodada } from './logos.ts';
import { type Aviso, lerPagina, PaginaTorta } from './pagina.ts';
import { type Site, SiteRecusou } from './site.ts';

const PAGINAS = { inicial: '/en', estatisticas: '/en/stats', partida: (id: string) => `/en/match/${id}` } as const;

const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
/** Uma partida recente ainda pode ser corrigida na fonte sem que o índice mude (os números dos jogadores não estão nele). */
const RECENTE = { dias: 14, relerDepoisDe: 20 * HORA } as const;

/** O GitHub corta a rodada aos 45 minutos, e só se grava no fim: antes disso ela para de abrir páginas, e o resto fica para a próxima. */
const PRAZO = 30 * 60 * 1000;

/**
 * Quantas páginas com defeito uma rodada aguenta: 10% das que vai abrir, e sempre pelo menos 2. Passou disso, não é uma página: é a fonte
 * que mudou de jeito, e a rodada para sem gravar nada. As que já tinham vindo com defeito antes não entram na conta.
 */
export const limiteDeTortas = (aAbrir: number): number => Math.max(2, Math.floor(aAbrir * 0.1));
/** Mais do que isto sem nenhum jogador também é a fonte que mudou de jeito. */
const SEM_JOGADORES_ACEITAS = 0.9;

export interface Opcoes {
  /** Coleta, confere e conta, mas não grava nada. */
  ensaio: boolean;
  /** A fonte encolheu mesmo (virada de temporada), ou tem mesmo muitas partidas sem jogadores: vale o que veio. */
  aceitarQueda: boolean;
  /** Troca o limiteDeTortas por um número fixo. */
  invalidasAceitas?: number | null;
  agora?: () => number;
  anotar?: (linha: string) => void;
}

export interface Resumo {
  situacao: 'gravada' | 'parcial' | 'ensaio' | 'pausada' | 'sem_filtro';
  naFonte: number;
  noFiltro: number;
  lidas: number;
  novas: Partida[];
  atualizadas: Partida[];
  inalteradas: number;
  /** As que nem precisaram ser abertas: o índice diz que são as mesmas. */
  puladas: number;
  invalidas: number;
  /** Só no ensaio: a rodada de verdade teria parado por causa delas. */
  pararia: boolean;
  /** Releituras que vieram sem uma parte, ou com "#N/A": o que o site já tem não se perde. */
  protegidas: number;
  /** Por que a fonte parou no meio. */
  queda: Parada | null;
  /** null = não chegou a olhar. */
  logos: LogosDaRodada | null;
  /** Ficaram para a próxima rodada, pelo teto ou pelo prazo. */
  faltam: number;
  avisos: Partial<Record<Aviso, number>>;
  sumidas: number;
  /** Nomes do filtro que não acharam nada: no registro público vai só a quantidade. */
  semPartida: string[];
}

const NADA: Omit<Resumo, 'situacao'> = { naFonte: 0, noFiltro: 0, lidas: 0, novas: [], atualizadas: [], inalteradas: 0, puladas: 0, invalidas: 0, pararia: false, protegidas: 0, queda: null, logos: null, faltam: 0, avisos: {}, sumidas: 0, semPartida: [] };

export async function rodar(fonte: Fonte, site: Site, estado: EstadoParaOColetor, opcoes: Opcoes): Promise<Resumo> {
  const { ensaio, aceitarQueda, invalidasAceitas = null, agora = () => Date.now(), anotar = () => undefined } = opcoes;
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
  const tortasDoIndice = indice.tortas.filter((t) => estaNoFiltro(config, t)).length;

  // ---- o que abrir
  const fila = oQueAbrir(escolhidas, estado, agora());
  const daVez = fila.slice(0, config.teto);
  anotar(`${indice.partidas.length} partidas na fonte, ${escolhidas.length} no filtro, ${fila.length} para abrir, ${daVez.length} nesta rodada`);

  const lidas: EnvioDasPartidas['lidas'] = [];
  const conferidas: EnvioDasPartidas['conferidas'] = [];
  const avisos: Resumo['avisos'] = {};
  const logosVistas = new Map<string, LogoDoTimeOficial>();
  const conhecidas = new Set(estado.tortas);
  const tortas = new Set(escolhidas.map((p) => p.id).filter((id) => conhecidas.has(id)));
  const limite = invalidasAceitas ?? limiteDeTortas(daVez.length);
  let [tortasNovas, protegidas, vistas] = [0, 0, 0];
  /** `suspeita`: a página que não veio, enquanto não se sabe se o problema é dela ou da fonte inteira. */
  const fim: { queda: Parada | null; suspeita: { id: string; erro: Parada } | null } = { queda: null, suspeita: null };
  const contarTorta = (id: string, motivo: string): void => {
    if (!conhecidas.has(id)) tortasNovas += 1;
    tortas.add(id);
    anotar(`inválida (${motivo})`);
    if (tortasNovas > limite && !ensaio) throw new Parada('invalidas', `${tortasNovas} páginas com defeito em ${vistas}; o limite desta rodada é ${limite}`);
  };
  /** A fonte respondeu outra página: o problema era só daquela. */
  const eraSoEla = (): void => {
    const so = fim.suspeita;
    fim.suspeita = null;
    if (so) contarTorta(so.id, 'a fonte não entrega esta página');
  };
  /** A fonte caiu: o que já foi lido vale. Sem nada lido, é uma falha como outra. */
  const cair = (erro: Parada, semResposta: number): void => {
    if (lidas.length + conferidas.length === 0) throw erro;
    vistas -= semResposta;
    fim.queda = erro;
    anotar(`a fonte parou de responder no meio: ${erro.message}`);
  };
  for (const [i, { partida: p, guardada, perguntar }] of daVez.entries()) {
    if (agora() - comeco > PRAZO) {
      anotar('passou do prazo da rodada: o resto fica para a próxima');
      break;
    }
    vistas += 1;
    const nome = `partida ${i + 1} de ${daVez.length}`;
    try {
      const { html, marca } = await pedirPartida(fonte, p.id, nome, perguntar ? (guardada?.marca ?? null) : null);
      eraSoEla();
      tortas.delete(p.id);
      if (html === null) {
        conferidas.push({ id: p.id, indice: p.hash });
        continue;
      }
      const lida = lerPagina(html, p);
      // a mesma conferência que o site vai fazer: é ela que dá a ordem dos campos, e com ela o hash
      const partida = conferirPartida(lida.partida);
      if (!partida) throw new PaginaTorta('o site não aceitaria');
      // (quem compara e guarda o que já tinha é o site: semPerder)
      if (guardada && PARTES_DA_PAGINA.some((parte) => guardada.tem[parte] && (partida[parte].length === 0 || lida.comErro))) {
        protegidas += 1;
        anotar(`${nome}: veio com falta ou com "#N/A"; o que o site já tem não se perde`);
      }
      for (const l of lida.logos) logosVistas.set(l.nome, l);
      for (const aviso of lida.avisos) avisos[aviso] = (avisos[aviso] ?? 0) + 1;
      lidas.push({ partida, indice: p.hash, marca, comErro: lida.comErro });
    } catch (erro) {
      if (erro instanceof PaginaTorta) {
        eraSoEla();
        contarTorta(p.id, erro.message);
        continue;
      }
      // recusou (401, 403): a rodada para como está
      if (!(erro instanceof Parada) || (erro.codigo !== 'rede' && erro.codigo !== 'http')) throw erro;
      if (!fim.suspeita && !erro.espera) {
        fim.suspeita = { id: p.id, erro };
        continue;
      }
      cair(erro, fim.suspeita ? 2 : 1);
      break;
    }
  }
  if (fim.suspeita && !fim.queda) {
    // era a última: o índice diz se a fonte ainda está lá
    const { erro } = fim.suspeita;
    const esta = await fonte.pedir(PAGINAS.inicial, 'a fonte ainda responde?').then(() => true, () => false);
    if (esta) eraSoEla();
    else cair(erro, 1);
  }
  const { queda } = fim;
  if (!aceitarQueda && lidas.length >= 5 && lidas.filter((l) => l.partida.jogadores.length === 0).length > lidas.length * SEM_JOGADORES_ACEITAS) {
    throw new Parada('formato', 'quase todas as páginas vieram sem jogadores: a fonte mudou de jeito');
  }

  // ---- a diferença
  const hashes = new Map(estado.partidas.map((p) => [p.id, p.hash]));
  const hashDe = (p: Partida): string => createHash('sha256').update(JSON.stringify(p)).digest('hex');
  const novas = lidas.filter((l) => !hashes.has(l.partida.id)).map((l) => l.partida);
  const atualizadas = lidas.filter((l) => hashes.has(l.partida.id) && hashes.get(l.partida.id) !== hashDe(l.partida)).map((l) => l.partida);
  const semNada = semPartida(config, indice.partidas.map(jogo));
  const invalidas = tortasDoIndice + tortas.size;
  const resumo: Resumo = {
    situacao: 'ensaio', naFonte: indice.partidas.length, noFiltro: escolhidas.length, lidas: lidas.length + conferidas.length, novas, atualizadas,
    inalteradas: lidas.length + conferidas.length - novas.length - atualizadas.length, puladas: escolhidas.length - fila.length, invalidas,
    pararia: tortasNovas > limite, protegidas, queda, logos: null, faltam: fila.slice(vistas).filter((f) => f.precisa).length, avisos, sumidas, semPartida: semNada,
  };
  // as logos vêm por último, e nenhuma delas para a rodada. Com a fonte fora do ar, ficam para a próxima
  const buscar = () => buscarLogos(fonte, estado, [...logosVistas.values()], { continua: () => agora() - comeco <= PRAZO, anotar });
  if (ensaio) return { ...resumo, logos: queda ? null : await buscar() };

  await site.gravar({
    formato: FORMATO_DAS_PARTIDAS, base: estado.base, hora: estado.hora, relerAntesDe: estado.relerAntesDe, lidas, conferidas, fonte: indice.contagem, sumidas, noFiltro: escolhidas.length, faltam: resumo.faltam, semPartida: semNada, invalidas, tortas: [...tortas].slice(0, MAXIMO_DE_TORTAS),
    ligas: indice.ligas.filter((l) => escolhidas.some((p) => p.tournament === l.campeonato)).slice(0, MAXIMO_DE_LIGAS), times: [...logosVistas.values()],
    parcial: queda && { codigo: queda.codigo, http: queda.http }, aceitarQueda,
  });
  if (queda) return { ...resumo, situacao: 'parcial' };
  const logos = await buscar();
  await enviarLogos(site, estado, logos.lidas).catch((erro: unknown) => {
    // as partidas já entraram: sem as logos, os times aparecem com as iniciais até a próxima rodada
    if (!(erro instanceof SiteRecusou)) throw erro;
    anotar(`o site não guardou as logos (${erro.message})`);
  });
  return { ...resumo, situacao: 'gravada', logos };
}

async function enviarLogos(site: Site, estado: EstadoParaOColetor, logos: LogosDaRodada['lidas']): Promise<void> {
  for (let i = 0; i < logos.length; i += MAXIMO_DE_LOGOS_POR_ENVIO) {
    await site.logos({ formato: FORMATO_DAS_PARTIDAS, hora: estado.hora, logos: logos.slice(i, i + MAXIMO_DE_LOGOS_POR_ENVIO) });
  }
}

interface ParaAbrir {
  partida: DoIndice;
  guardada: PartidaJaGuardada | undefined;
  /** Sem isto o site ficaria com falta ou com dado velho; as outras são só uma segunda olhada. */
  precisa: boolean;
  /** Basta perguntar à fonte se a página mudou. */
  perguntar: boolean;
}

/**
 * As novas primeiro, da mais recente para a mais antiga; depois as que mudaram, as marcadas para reler (ou de um formato antigo) e a segunda
 * olhada nas recentes. As que já vieram com defeito vão para o fim: não podem tomar, a cada rodada, o lugar das que dão certo.
 */
function oQueAbrir(escolhidas: readonly DoIndice[], estado: EstadoParaOColetor, agora: number): ParaAbrir[] {
  const guardadas = new Map(estado.partidas.map((p) => [p.id, p]));
  const recentes = new Date(agora - RECENTE.dias * DIA).toISOString().slice(0, 10);
  const tortas = new Set(estado.tortas);
  const grupos: ParaAbrir[][] = [[], [], [], []];
  for (const partida of escolhidas) {
    const guardada = guardadas.get(partida.id);
    // (a que da última vez veio com defeito também: senão o pedido para reler se perderia nela)
    const grupo = !guardada ? 0 : guardada.indice !== partida.hash ? 1 : guardada.antiga || tortas.has(partida.id) || guardada.lidaEm < estado.relerAntesDe ? 2 : partida.date >= recentes && agora - guardada.lidaEm > RECENTE.relerDepoisDe ? 3 : null;
    if (grupo !== null) grupos[grupo]!.push({ partida, guardada, precisa: grupo < 3, perguntar: grupo === 3 });
  }
  for (const g of grupos) g.sort((x, y) => y.partida.date.localeCompare(x.partida.date) || y.partida.match_order - x.partida.match_order);
  // a segunda olhada começa por quem espera há mais tempo: com o teto baixo, seriam sempre as mesmas
  grupos[3]!.sort((x, y) => x.guardada!.lidaEm - y.guardada!.lidaEm);
  const fila = grupos.flat();
  return [...fila.filter((f) => !tortas.has(f.partida.id)), ...fila.filter((f) => tortas.has(f.partida.id))];
}

/** Uma página que sumiu é um problema daquela partida, e não da fonte inteira. */
async function pedirPartida(fonte: Fonte, id: string, nome: string, marca: PartidaJaGuardada['marca'] | null) {
  try {
    return await fonte.pedir(PAGINAS.partida(id), nome, marca);
  } catch (erro) {
    const http = erro instanceof Parada && erro.codigo === 'http' && !erro.espera ? erro.http : null;
    if (http !== null && http < 500) throw new PaginaTorta(http === 404 || http === 410 ? 'a página não existe' : `a fonte respondeu ${http}`);
    throw erro;
  }
}
