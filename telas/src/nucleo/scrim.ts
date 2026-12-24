/**
 * Um scrim (um mapa jogado) no endereço, para "Scrims recentes" e "Todos os scrims" abrirem os rounds dele.
 *
 *   ?sd=2031-01-05&sc=Capivaras&mapa=Bank&sv=1     (sv separa dois iguais no mesmo dia; sem ele, o primeiro)
 *
 * Os rounds saem da mesma ligação que o motor faz entre a linha da Homepage e a aba dos rounds.
 */
import { type Dados, diaISO, type MapaJogado, roundsDeCadaMapa, tabelaDeMapas } from '../../../shared/painel/src/index.ts';
import { CAMINHOS } from './destinos';
import { enderecoCom, lerFiltros, paraAsContas, semEscolhaDeTime } from './filtros';

export const DO_SCRIM = ['sd', 'sc', 'sv'] as const;

const mesmo = (a: MapaJogado, dia: string, adversario: string, mapa: string): boolean =>
  diaISO(a.dia) === dia && a.adversario.toLowerCase() === adversario.toLowerCase() && a.mapa.toLowerCase() === mapa.toLowerCase();

/** Este scrim passa nos filtros comuns da busca? */
function passaNosFiltros(dados: Dados, busca: string, jogo: MapaJogado): boolean {
  const f = lerFiltros(busca);
  const filtro = paraAsContas(f);
  return tabelaDeMapas({ ...dados, mapas: [jogo] }, semEscolhaDeTime(f) ? { inicio: filtro.inicio, fim: filtro.fim } : filtro).length > 0;
}

/**
 * O endereço da lista de rounds deste scrim; null = a linha não tem dia ou mapa para ser achada depois. Os filtros comuns vão
 * junto, menos quando esconderiam os rounds dele (a busca de VODs não usa os filtros das outras telas).
 */
export function enderecoDoScrim(dados: Dados, busca: string, jogo: MapaJogado): string | null {
  if (jogo.dia === null || jogo.mapa === '') return null;
  const dia = diaISO(jogo.dia);
  const vez = dados.mapas.filter((m) => mesmo(m, dia, jogo.adversario, jogo.mapa)).findIndex((m) => m.linha === jogo.linha);
  return enderecoCom(CAMINHOS.rounds, passaNosFiltros(dados, busca, jogo) ? busca : '', { mapa: jogo.mapa, sd: dia, sc: jogo.adversario, sv: vez > 0 ? String(vez) : '' });
}

export interface ScrimEscolhido {
  /** "2031-01-05", como está no endereço. */
  dia: string;
  /** "01/05/31", para mostrar. */
  quando: string;
  adversario: string;
  /** Posições em `dados.rounds`; vazio = o scrim não tem round preenchido (ou o link é velho). */
  rounds: ReadonlySet<number>;
}

/** null = nenhum scrim no endereço. */
export function scrimDoEndereco(dados: Dados, busca: string): ScrimEscolhido | null {
  const p = new URLSearchParams(busca);
  const dia = p.get('sd') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  const adversario = p.get('sc') ?? '';
  const mapa = p.get('mapa') ?? '';
  const iguais = dados.mapas.flatMap((m, i) => (mesmo(m, dia, adversario, mapa) ? [i] : []));
  const i = iguais[Number(p.get('sv') ?? 0)] ?? iguais[0];
  const quando = `${dia.slice(5, 7)}/${dia.slice(8, 10)}/${dia.slice(2, 4)}`;
  return { dia, quando, adversario, rounds: new Set(i === undefined ? [] : roundsDeCadaMapa(dados)[i]) };
}
