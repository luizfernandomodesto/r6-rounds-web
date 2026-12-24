/**
 * Aba Kill Timings: a lista de kills, mortes e plants com a hora do relógio, e as contas que saem dela.
 *
 * A aba só tem as NOSSAS kills, as NOSSAS mortes e os plants. O relógio conta para trás a partir de 3:00;
 * depois do plant ele some da tela, e a aba guarda quantos segundos passaram desde o plant.
 * Linha sem hora nunca entra em conta nenhuma, e cada resultado diz quantas ficaram de fora.
 */
import { escolhido, noPeriodo, passa } from '../filtros.ts';
import type { Dados, Evento, FiltroBase, Lado, Round, TipoDeEvento } from '../tipos.ts';
import { formatarRelogio } from '../valores.ts';

const INICIO = 180;

export interface FiltroDeEventos extends FiltroBase {
  mapa?: string;
  lado?: Lado | '';
  bomb?: string;
  /** Nome do jogador, como em `Dados.jogadores`. Só vale para a lista, não para as contas. */
  jogador?: string;
  tipo?: TipoDeEvento | '';
}

function filtrar(dados: Dados, f: FiltroDeEventos): Evento[] {
  const mapa = escolhido(f.mapa);
  const bomb = escolhido(f.bomb);
  // A aba não tem o tier: ele vem do round. Sem filtro de tier ou adversário, entra tudo do período.
  const livre = !f.porAdversario && !f.tiers;
  const dentro = noPeriodo(f);
  const ok = passa(f);
  return dados.eventos.filter((e) => {
    if (mapa !== null && e.mapa.toLowerCase() !== mapa) return false;
    if (bomb !== null && e.bomb.toLowerCase() !== bomb) return false;
    if (f.lado && e.lado !== f.lado) return false;
    if (livre) return dentro(e.dia);
    const r = e.round === null ? undefined : dados.rounds[e.round];
    return ok({ dia: e.dia, adversario: e.adversario, tier: r?.tier ?? null });
  });
}

/** As linhas da aba, na ordem da planilha. */
export function tabelaKillTimings(dados: Dados, filtro: FiltroDeEventos = {}): Evento[] {
  const nome = escolhido(filtro.jogador);
  return filtrar(dados, filtro).filter(
    (e) =>
      (!filtro.tipo || e.tipo === filtro.tipo) &&
      (nome === null || (e.jogador !== null ? dados.jogadores[e.jogador]?.nome : e.quem)?.toLowerCase() === nome),
  );
}

/** Um pedaço do round no relógio: de 3:00 a 2:31, de 2:30 a 2:01... */
export interface Faixa {
  /** Segundos no relógio, do maior para o menor; os dois contam. */
  de: number;
  ate: number;
  /** "3:00 - 2:31" */
  rotulo: string;
}

export interface KillsEMortes {
  kills: number;
  mortes: number;
}

export interface Media {
  /** Quantas linhas (ou rounds) entraram na média. */
  quantos: number;
  /** Segundos; null = ainda não há nenhuma. Nas médias do relógio, é o que ele marcava (0 = fim do tempo). */
  media: number | null;
}

export interface RelogioDoJogador {
  jogador: string;
  /** Uma por faixa, na ordem de `faixas`. */
  porFaixa: KillsEMortes[];
  antesDoPlant: KillsEMortes;
  depoisDoPlant: KillsEMortes;
  /** O relógio médio das kills e das mortes antes do plant. */
  relogioDasKills: Media;
  relogioDasMortes: Media;
}

export interface PainelRelogio {
  /** false = nenhuma linha do filtro tem hora: a tela deve dizer que ainda não há dado. */
  temHora: boolean;
  linhas: {
    total: number;
    /** Com o relógio do round (antes do plant). */
    comRelogio: number;
    /** Com os segundos depois do plant. */
    depoisDoPlant: number;
    semHora: number;
  };
  /** Rounds com pelo menos uma linha com hora. */
  roundsComHora: number;
  faixas: Faixa[];
  time: Omit<RelogioDoJogador, 'jogador'>;
  jogadores: RelogioDoJogador[];
  primeiroDuelo: {
    /** Rounds em que TODAS as kills e mortes têm hora: só neles dá para saber qual foi a primeira. */
    rounds: number;
    /** Rounds com kills ou mortes que ficaram de fora porque falta alguma hora. */
    incompletos: number;
    /** O relógio no primeiro duelo dos rounds acima. */
    relogio: Media;
    /** O mesmo, só dos que ganhamos (OPK) e só dos que perdemos (OPD), pelo que diz a aba dos rounds. */
    opk: Media;
    opd: Media;
    /** Rounds em que o primeiro duelo só aconteceu depois do plant (não entram na média). */
    depoisDoPlant: number;
  };
  /** O relógio médio dos nossos plants no ataque. */
  plants: Media;
}

class Conta {
  private soma = 0;
  private n = 0;
  juntar(x: number): void {
    this.soma += x;
    this.n++;
  }
  pronta(): Media {
    return { quantos: this.n, media: this.n === 0 ? null : this.soma / this.n };
  }
}

export function faixasDoRelogio(segundos = 30): Faixa[] {
  const passo = Number.isFinite(segundos) ? Math.min(INICIO, Math.max(5, Math.round(segundos))) : 30;
  const r: Faixa[] = [];
  for (let de = INICIO; de > 0; de -= passo) {
    const ate = de - passo <= 0 ? 0 : de - passo + 1;
    r.push({ de, ate, rotulo: `${formatarRelogio(de)} - ${formatarRelogio(ate)}` });
  }
  return r;
}

export function painelRelogio(dados: Dados, filtro: FiltroDeEventos = {}, segundosPorFaixa = 30): PainelRelogio {
  const faixas = faixasDoRelogio(segundosPorFaixa);
  const passo = faixas.length > 1 ? (faixas[0] as Faixa).de - (faixas[1] as Faixa).de : INICIO;
  const qual = (relogio: number): number => Math.min(faixas.length - 1, Math.floor((INICIO - relogio) / passo));
  const eventos = filtrar(dados, filtro);

  const novo = () => ({
    porFaixa: faixas.map((): KillsEMortes => ({ kills: 0, mortes: 0 })),
    antesDoPlant: { kills: 0, mortes: 0 },
    depoisDoPlant: { kills: 0, mortes: 0 },
    kill: new Conta(),
    morte: new Conta(),
  });
  type Soma = ReturnType<typeof novo>;
  const time = novo();
  const porJogador = dados.jogadores.map(novo);
  const linhas = { total: eventos.length, comRelogio: 0, depoisDoPlant: 0, semHora: 0 };
  const plants = new Conta();
  const rounds = new Map<string, { duelos: Evento[]; round: Round | undefined; temHora: boolean }>();

  for (const e of eventos) {
    const temHora = e.relogio !== null || e.posPlant !== null;
    if (e.relogio !== null) linhas.comRelogio++;
    else if (e.posPlant !== null) linhas.depoisDoPlant++;
    else linhas.semHora++;

    const chave = e.round !== null ? `r${e.round}` : `${e.dia}|${e.adversario}|${e.mapa}|${e.numero}|${e.url}`.toLowerCase();
    let r = rounds.get(chave);
    if (!r) rounds.set(chave, (r = { duelos: [], round: e.round === null ? undefined : dados.rounds[e.round], temHora: false }));
    r.temHora ||= temHora;

    if (e.tipo === 'plant') {
      if (e.relogio !== null && e.lado === 'atk') plants.juntar(e.relogio);
      continue;
    }
    r.duelos.push(e);
    if (!temHora) continue;
    const campo = e.tipo === 'kill' ? 'kills' : 'mortes';
    const donos: (Soma | undefined)[] = [time, e.jogador === null ? undefined : porJogador[e.jogador]];
    for (const s of donos) {
      if (!s) continue;
      if (e.relogio !== null) {
        s.antesDoPlant[campo]++;
        (s.porFaixa[qual(e.relogio)] as KillsEMortes)[campo]++;
        s[e.tipo].juntar(e.relogio);
      } else s.depoisDoPlant[campo]++;
    }
  }

  const primeiro = { relogio: new Conta(), opk: new Conta(), opd: new Conta() };
  let completos = 0;
  let incompletos = 0;
  let soDepoisDoPlant = 0;
  for (const { duelos, round } of rounds.values()) {
    if (duelos.length === 0) continue;
    if (duelos.some((e) => e.relogio === null && e.posPlant === null)) {
      incompletos++;
      continue;
    }
    completos++;
    // O relógio anda para trás: o primeiro duelo é o de número maior.
    const relogio = Math.max(...duelos.map((e) => e.relogio ?? -1));
    if (relogio < 0) {
      soDepoisDoPlant++;
      continue;
    }
    primeiro.relogio.juntar(relogio);
    if (round?.duelo === 'OPK') primeiro.opk.juntar(relogio);
    else if (round?.duelo === 'OPD') primeiro.opd.juntar(relogio);
  }

  const pronto = (s: Soma): Omit<RelogioDoJogador, 'jogador'> => ({
    porFaixa: s.porFaixa,
    antesDoPlant: s.antesDoPlant,
    depoisDoPlant: s.depoisDoPlant,
    relogioDasKills: s.kill.pronta(),
    relogioDasMortes: s.morte.pronta(),
  });
  return {
    temHora: linhas.comRelogio + linhas.depoisDoPlant > 0,
    linhas,
    roundsComHora: [...rounds.values()].filter((r) => r.temHora).length,
    faixas,
    time: pronto(time),
    jogadores: porJogador.map((s, n) => ({ jogador: dados.jogadores[n]?.nome ?? '', ...pronto(s) })),
    primeiroDuelo: {
      rounds: completos,
      incompletos,
      relogio: primeiro.relogio.pronta(),
      opk: primeiro.opk.pronta(),
      opd: primeiro.opd.pronta(),
      depoisDoPlant: soDepoisDoPlant,
    },
    plants: plants.pronta(),
  };
}
