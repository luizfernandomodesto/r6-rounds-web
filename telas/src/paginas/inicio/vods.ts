/** A busca de VODs: quais scrims a lista mostra e o que casa com o texto digitado. */
import { type Dados, diaISO, type MapaJogado, tabelaDeMapas } from '../../../../shared/painel/src/index.ts';
import { outrosNomesDoMapa } from '../../componentes/mapas';
import { type FiltrosComuns, paraAsContas, semEscolhaDeTime } from '../../nucleo/filtros';
import { maisNovosPrimeiro } from './contas';

/** Sem escolha de tier nem de adversário, a lista mostra tudo, até o mapa ainda sem tier na planilha. */
export function scrimsDaLista(dados: Dados, f: FiltrosComuns): MapaJogado[] {
  const filtro = paraAsContas(f);
  return maisNovosPrimeiro(tabelaDeMapas(dados, semEscolhaDeTime(f) ? { inicio: filtro.inicio, fim: filtro.fim } : filtro));
}

const simples = (texto: string): string =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Os jeitos de escrever o dia: 01/05/31, 01/05/2031, 1/5/31, 1/5/2031 e 2031-01-05. */
function diasEscritos(dia: number): string[] {
  const iso = diaISO(dia);
  const [ano = '', mes = '', d = ''] = iso.split('-');
  const curto = ano.slice(2);
  const [m1, d1] = [String(Number(mes)), String(Number(d))];
  return [`${mes}/${d}/${curto}`, `${mes}/${d}/${ano}`, `${m1}/${d1}/${curto}`, `${m1}/${d1}/${ano}`, iso];
}

/** Cada palavra digitada tem que aparecer no adversário, no mapa ou no começo da data. "vs" não conta. */
export function casaComABusca(jogo: MapaJogado, texto: string): boolean {
  const palavras = simples(texto)
    .split(/\s+/)
    .filter((p) => p && p !== 'vs');
  if (!palavras.length) return true;
  const nomes = simples([jogo.adversario, jogo.mapa, ...outrosNomesDoMapa(jogo.mapa)].join(' '));
  const dias = jogo.dia === null ? [] : diasEscritos(jogo.dia);
  return palavras.every((p) => nomes.includes(p) || dias.some((d) => d.startsWith(p)));
}

export function buscarVods(lista: readonly MapaJogado[], texto: string, mapa: string): MapaJogado[] {
  const escolhido = mapa.toLowerCase();
  return lista.filter((j) => (escolhido === '' || j.mapa.toLowerCase() === escolhido) && casaComABusca(j, texto));
}

/** Os mapas da lista, de A a Z (os botões com foto). O escolhido fica, mesmo que o filtro o tenha tirado da lista. */
export function mapasDaLista(lista: readonly MapaJogado[], escolhido: string): string[] {
  const nomes = new Map<string, string>();
  for (const j of lista) if (j.mapa) nomes.set(j.mapa.toLowerCase(), j.mapa);
  if (escolhido && !nomes.has(escolhido.toLowerCase())) nomes.set(escolhido.toLowerCase(), escolhido);
  return [...nomes.values()].sort((a, b) => a.localeCompare(b));
}
