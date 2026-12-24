/** Junta os avisos iguais num só, com a contagem e as primeiras linhas. */
import type { Aviso, NivelDoAviso, NomeDaAba, Texto } from './tipos.ts';

const LINHAS_NO_AVISO = 20;

interface Molde {
  nivel: NivelDoAviso;
  texto: (quantos: number, detalhe: string) => Texto;
}

const s = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`;

/** Todos os avisos que a leitura sabe dar, nas duas línguas. */
const MOLDES = {
  'aba-faltando': {
    nivel: 'erro',
    texto: (_n, d) => ({
      pt: `A aba "${d}" não chegou da planilha.`,
      en: `The "${d}" tab did not arrive from the sheet.`,
    }),
  },
  'titulos-faltando': {
    nivel: 'erro',
    texto: (_n, d) => ({
      pt: `Linha dos títulos não achada na aba "${d}".`,
      en: `Header row not found in the "${d}" tab.`,
    }),
  },
  'coluna-faltando': {
    nivel: 'erro',
    texto: (_n, d) => ({
      pt: `Falta a coluna "${d}". Os números que dependem dela ficam em branco.`,
      en: `The "${d}" column is missing. Numbers that need it stay blank.`,
    }),
  },
  'coluna-opcional-faltando': {
    nivel: 'info',
    texto: (_n, d) => ({ pt: `A coluna "${d}" não existe na aba.`, en: `The "${d}" column is not in the tab.` }),
  },
  'coluna-repetida': {
    nivel: 'aviso',
    texto: (_n, d) => ({
      pt: `Há duas colunas "${d}". A primeira vale.`,
      en: `There are two "${d}" columns. The first one is used.`,
    }),
  },
  'sem-jogadores': {
    nivel: 'erro',
    texto: () => ({
      pt: 'Nenhuma coluna de kills achada: jogadores desconhecidos.',
      en: 'No kills column was found, so the players are unknown.',
    }),
  },
  'jogador-desconhecido': {
    nivel: 'aviso',
    texto: (n, d) => ({
      pt: `${s(n, 'linha', 'linhas')} com um nome que não é de nenhum jogador: "${d}".`,
      en: `${s(n, 'row', 'rows')} with a name that is not one of the players: "${d}".`,
    }),
  },
  'dia-ilegivel': {
    nivel: 'aviso',
    texto: (n) => ({
      pt: `${s(n, 'linha com data que não dá', 'linhas com data que não dá')} para ler.`,
      en: `${s(n, 'row has a date', 'rows have a date')} that cannot be read.`,
    }),
  },
  'sem-mapa': {
    nivel: 'aviso',
    texto: (n) => ({
      pt: `${s(n, 'round sem', 'rounds sem')} o nome do mapa: só ${n === 1 ? 'aparece' : 'aparecem'} na lista de rounds e nas contas por bomb.`,
      en: `${s(n, 'round has', 'rounds have')} no map name and only ${n === 1 ? 'shows' : 'show'} in the round list and the bombsite numbers.`,
    }),
  },
  'mapa-desconhecido': {
    nivel: 'aviso',
    texto: (n, d) => ({
      pt: `${s(n, 'linha', 'linhas')} com um mapa que não está na lista: "${d}".`,
      en: `${s(n, 'row', 'rows')} with a map that is not in the list: "${d}".`,
    }),
  },
  'bomb-desconhecida': {
    nivel: 'aviso',
    texto: (n, d) => ({
      pt: `${s(n, 'round', 'rounds')} com uma bomb que não está na lista: "${d}".`,
      en: `${s(n, 'round', 'rounds')} with a bombsite that is not in the list: "${d}".`,
    }),
  },
  'sem-tier': {
    nivel: 'aviso',
    texto: (n) => ({
      pt: `${s(n, 'linha sem', 'linhas sem')} tier: só ${n === 1 ? 'conta' : 'contam'} no filtro por adversário.`,
      en: `${s(n, 'row has', 'rows have')} no tier and ${n === 1 ? 'counts' : 'count'} only in the opponent filter.`,
    }),
  },
  'nome-com-sobra': {
    nivel: 'aviso',
    texto: (n, d) => ({
      pt: `${s(n, 'linha', 'linhas')} com espaço ou tab sobrando no nome do time: "${d}".`,
      en: `${s(n, 'row', 'rows')} with an extra space or tab in the team name: "${d}".`,
    }),
  },
  'placar-nao-confere': {
    nivel: 'aviso',
    texto: (n) => ({
      pt: `${s(n, 'mapa', 'mapas')} em que o RESULT não é a soma de ATK e DEF.`,
      en: `${s(n, 'map', 'maps')} where RESULT is not the sum of ATK and DEF.`,
    }),
  },
  'sem-placar': {
    nivel: 'info',
    texto: (n) => ({ pt: `${s(n, 'mapa', 'mapas')} sem o placar completo.`, en: `${s(n, 'map', 'maps')} without a full score.` }),
  },
  'fora-do-vod': {
    nivel: 'info',
    texto: (n) => ({ pt: `${s(n, 'round', 'rounds')} fora do vídeo.`, en: `${s(n, 'round', 'rounds')} not in the VOD.` }),
  },
  'nao-jogado': {
    nivel: 'info',
    texto: (n) => ({ pt: `${s(n, 'round não jogado', 'rounds não jogados')}.`, en: `${s(n, 'round', 'rounds')} not played.` }),
  },
  'evento-desconhecido': {
    nivel: 'aviso',
    texto: (n, d) => ({
      pt: `${s(n, 'linha', 'linhas')} da Kill Timings com um evento desconhecido: "${d}".`,
      en: `${s(n, 'Kill Timings row', 'Kill Timings rows')} with an unknown event: "${d}".`,
    }),
  },
  'relogio-ilegivel': {
    nivel: 'aviso',
    texto: (n) => ({
      pt: `${s(n, 'linha', 'linhas')} com um relógio que não dá para ler.`,
      en: `${s(n, 'row', 'rows')} with a clock that cannot be read.`,
    }),
  },
  'evento-sem-round': {
    nivel: 'info',
    texto: (n) => ({
      pt: `${s(n, 'linha', 'linhas')} da Kill Timings sem o round na aba dos rounds.`,
      en: `${s(n, 'Kill Timings row has', 'Kill Timings rows have')} no matching round.`,
    }),
  },
} satisfies Record<string, Molde>;

export type CodigoDeAviso = keyof typeof MOLDES;

/** Todos os códigos, para o teste dos textos passar por cada um. */
export const CODIGOS_DE_AVISO = Object.keys(MOLDES) as CodigoDeAviso[];

export class Coletor {
  private readonly lista: Aviso[] = [];
  private readonly porChave = new Map<string, Aviso>();
  private readonly detalhes = new Map<Aviso, string>();

  anotar(aba: NomeDaAba | null, codigo: CodigoDeAviso, detalhe = '', linha?: number, coluna?: string): void {
    const chave = `${aba}|${codigo}|${detalhe.toLowerCase()}|${coluna ?? ''}`;
    let a = this.porChave.get(chave);
    if (!a) {
      a = { nivel: MOLDES[codigo].nivel, codigo, aba, texto: { pt: '', en: '' }, ...(coluna ? { coluna } : {}) };
      this.porChave.set(chave, a);
      this.lista.push(a);
      this.detalhes.set(a, detalhe);
    }
    a.quantos = (a.quantos ?? 0) + 1;
    if (linha !== undefined) {
      a.linhas ??= [];
      if (a.linhas.length < LINHAS_NO_AVISO) a.linhas.push(linha);
    }
  }

  /** Erros primeiro, depois avisos, depois as informações. */
  prontos(): Aviso[] {
    const peso: Record<NivelDoAviso, number> = { erro: 0, aviso: 1, info: 2 };
    for (const a of this.lista) {
      a.texto = MOLDES[a.codigo as CodigoDeAviso].texto(a.quantos ?? 1, this.detalhes.get(a) ?? '');
    }
    return [...this.lista].sort((a, b) => peso[a.nivel] - peso[b.nivel]);
  }
}
