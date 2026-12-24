import type { Texto } from './tipos';

/** Só o que a planilha não tem escrito: resumos, rodapés, textos dos gráficos para leitor de tela. */
export const homepage = {
  resumoDosMapas: { pt: '{n} scrims · {w} W · {l} L · {t} T', en: '{n} scrims · {w} W · {l} L · {t} T' },
  resumoDosLados: { pt: 'DEF {def} · ATK {atk}', en: 'DEF {def} · ATK {atk}' },
  foraDaLista: {
    pt: 'Fora destas contas: {mapas}. Não estão na lista de mapas da Homepage.',
    en: 'Not counted here: {mapas}. They are not in the Homepage map list.',
  },
  foraDaListaItem: { pt: '{mapa} ({n} scrims)', en: '{mapa} ({n} scrims)' },
  quantosMapas: { pt: '{n} mapas, do mais novo ao mais antigo', en: '{n} maps, newest first' },
  umMapa: { pt: '1 mapa', en: '1 map' },
  nenhumMapa: { pt: 'Nenhum mapa com estes filtros', en: 'No maps with these filters' },
  nenhumMapaTexto: { pt: 'Tente outra data ou outro adversário.', en: 'Try another date or another opponent.' },
  semMapasNoGrafico: { pt: 'Nenhum mapa com estes filtros.', en: 'No maps with these filters.' },
  semanasSemNome: {
    pt: 'Escolha o adversário em Opp. name para ver as semanas, como na planilha.',
    en: 'Pick the opponent in Opp. name to see the weeks, as in the spreadsheet.',
  },
  graficoMapas: {
    pt: 'Barras de 0 a 100% por mapa: vitórias, empates e derrotas. Os números estão na tabela Map Winrate.',
    en: 'Bars from 0 to 100% per map: wins, draws and losses. The numbers are in the Map Winrate table.',
  },
  graficoLados: {
    pt: 'Duas barras por mapa: winrate de ataque e de defesa. Os números estão na tabela Side Winrate.',
    en: 'Two bars per map: attack and defense winrate. The numbers are in the Side Winrate table.',
  },
  graficoSemanas: {
    pt: 'Winrate de cada semana (linha) e quantas scrims a semana teve (colunas). Os números estão em Ver em tabela.',
    en: 'Winrate of each week (line) and how many scrims the week had (columns). The numbers are in View as table.',
  },
  tabelaDasSemanas: { pt: 'Winrate por semana, em tabela', en: 'Winrate by week, as a table' },
  vodDe: { pt: 'VOD de {mapa} contra {time}, {dia}', en: 'VOD of {mapa} against {time}, {dia}' },
  mapasJogados: { pt: 'Mapas jogados, do mais novo ao mais antigo', en: 'Maps played, newest first' },
} satisfies Record<string, Texto>;
