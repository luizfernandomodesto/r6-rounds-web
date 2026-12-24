/** Liga cada linha da Homepage aos rounds dela, para a tela abrir um mapa e mostrar os rounds. */
import type { Dados } from './tipos.ts';

/**
 * Para cada mapa de `dados.mapas`, as posições em `dados.rounds` (vazio = o mapa ainda não tem rounds na aba).
 * Casa por dia + adversário + mapa. O mesmo mapa duas vezes no mesmo dia é separado pelo número do round
 * recomeçando; a Homepage está do mais novo para o mais antigo, e a aba dos rounds, ao contrário.
 */
export function roundsDeCadaMapa(dados: Dados): number[][] {
  const chave = (x: { dia: number | null; adversario: string; mapa: string }): string =>
    `${x.dia}|${x.adversario}|${x.mapa}`.toLowerCase();
  const blocos = new Map<string, number[][]>();
  dados.rounds.forEach((r, i) => {
    if (r.dia === null || r.mapa === '') return;
    const k = chave(r);
    const lista = blocos.get(k) ?? [];
    blocos.set(k, lista);
    const atual = lista.at(-1);
    const anterior = atual === undefined ? undefined : dados.rounds[atual.at(-1) as number];
    if (!atual || (r.numero !== null && anterior?.numero != null && r.numero <= anterior.numero)) lista.push([i]);
    else atual.push(i);
  });
  return dados.mapas.map((m) => blocos.get(chave(m))?.pop() ?? []);
}
