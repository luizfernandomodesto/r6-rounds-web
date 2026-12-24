/**
 * As telas de Rounds: a ordem da lista, os números das faixas contados de novo direto nas tabelas inventadas, e o
 * endereço de um round que continua achando o mesmo round depois que a planilha ganha linhas novas.
 */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerPlanilha } from '../../../../shared/painel/src/index.ts';
import { lerFiltros } from '../../nucleo/filtros';
import {
  acharRound,
  comResultado,
  duelosDosFiltros,
  enderecoDaLista,
  enderecoDoRound,
  faixaDosDuelos,
  faixaDosRounds,
  NA_FAIXA,
  parametrosDoRound,
  roundsDosFiltros,
  vizinhos,
} from './contas';

const remessa = inventar({ mapas: 30, semente: 4, estranhezas: true });
const dados = lerPlanilha(remessa.tabelas);
const [titulos, ...linhas] = remessa.tabelas.rounds.linhas;
const coluna = (nome: string) => {
  const i = titulos!.indexOf(nome);
  if (i < 0) throw new Error(`sem a coluna ${nome}`);
  return i;
};
const C = { time: coluna('Team Name'), mapa: coluna('Map'), lado: coluna('Side'), wl: coluna('W OR L'), duelo: coluna('OPK OR \nOPD') };
const semFiltro = lerFiltros('');
const nada = { mapa: '', lado: '' as const, bomb: '' };
/** As linhas cruas de round jogado: com mapa escrito e W ou L. */
const jogadas = linhas.filter((l) => /^[wl]$/i.test(l[C.wl]!) && l[C.mapa] !== '');

describe('a lista de rounds', () => {
  const indices = roundsDosFiltros(dados, semFiltro, nada);

  it('vem do treino mais novo para o mais antigo, e dentro do dia do último round para o primeiro', () => {
    for (let k = 1; k < indices.length; k++) {
      const antes = dados.rounds[indices[k - 1]!]!;
      const depois = dados.rounds[indices[k]!]!;
      expect(antes.dia!).toBeGreaterThanOrEqual(depois.dia!);
      if (antes.dia === depois.dia) expect(antes.linha).toBeGreaterThan(depois.linha);
    }
  });

  it('a faixa bate com a contagem feita direto nas linhas', () => {
    const f = faixaDosRounds(dados, indices);
    const ganhas = (quais: string[][]) => quais.filter((l) => /^w$/i.test(l[C.wl]!)).length;
    expect(f.total).toEqual({ w: ganhas(jogadas), n: jogadas.length });
    const ataque = jogadas.filter((l) => l[C.lado] === 'Attack');
    expect(f.atk).toEqual({ w: ganhas(ataque), n: ataque.length });
    expect(f.atk.n + f.def.n).toBe(f.total.n);
    const comDuelo = jogadas.filter((l) => l[C.duelo] !== '');
    expect(f.duelos).toEqual({ w: comDuelo.filter((l) => l[C.duelo] === 'OPK').length, n: comDuelo.length });
    expect(f.ultimos).toHaveLength(NA_FAIXA);
    // da mais antiga para a mais nova
    expect(f.ultimos.at(-1)).toBe(indices.find((i) => dados.rounds[i]!.resultado));
  });

  it('o filtro de resultado só mexe na lista', () => {
    const w = comResultado(dados, indices, 'W');
    expect(w.length).toBe(faixaDosRounds(dados, indices).total.w);
    expect(w.every((i) => dados.rounds[i]!.resultado === 'W')).toBe(true);
    expect(comResultado(dados, indices, '')).toEqual(indices);
  });
});

describe('o endereço de um round', () => {
  const indices = roundsDosFiltros(dados, semFiltro, nada);
  const i = indices[7]!;

  it('leva os filtros junto e volta para a mesma lista', () => {
    const para = enderecoDoRound('?mapa=Bank&tiers=1', dados.rounds[i]!);
    const busca = para.slice(para.indexOf('?'));
    expect(acharRound(dados, new URLSearchParams(busca))).toBe(i);
    expect(enderecoDaLista(busca)).toBe('/rounds?mapa=Bank&tiers=1');
    const deDuelos = enderecoDoRound('', dados.rounds[i]!, 'duels');
    expect(enderecoDaLista(deDuelos.slice(deDuelos.indexOf('?')))).toBe('/rounds/duels');
    // de uma strat, volta para a mesma strat aberta, com a busca e a ordem da lista
    const deStrats = enderecoDoRound('?side=ATK&ver=Pipoca+Rush&ord=winrate.desc', dados.rounds[i]!, 'strats');
    expect(enderecoDaLista(deStrats.slice(deStrats.indexOf('?')))).toBe('/strats?side=ATK&ver=Pipoca+Rush&ord=winrate.desc');
  });

  it('acha o mesmo round quando a linha dele mudou de lugar na planilha', () => {
    const p = new URLSearchParams(parametrosDoRound(dados.rounds[i]!));
    p.set('r', '999999');
    expect(acharRound(dados, p)).toBe(i);
  });

  it('não abre nada com um endereço inventado', () => {
    expect(acharRound(dados, new URLSearchParams(''))).toBeNull();
    expect(acharRound(dados, new URLSearchParams('r=1&rd=2000-01-01&rm=Bank&rn=1'))).toBeNull();
  });

  it('anterior e próximo ficam no mesmo jogo', () => {
    const r = dados.rounds[i]!;
    const { anterior, proximo } = vizinhos(dados, i);
    for (const j of [anterior, proximo]) {
      if (j === null) continue;
      expect([dados.rounds[j]!.mapa, dados.rounds[j]!.dia, dados.rounds[j]!.adversario]).toEqual([r.mapa, r.dia, r.adversario]);
    }
    if (anterior !== null) expect(vizinhos(dados, anterior).proximo).toBe(i);
  });
});

describe('a lista de duelos', () => {
  const lista = duelosDosFiltros(dados, semFiltro, { mapa: '', lado: '', res: '', bomb: '', jogador: '', situacao: '', primeiros: false, operador: '' });

  it('a faixa conta as kills, as mortes e as primeiras de cada', () => {
    const f = faixaDosDuelos(lista);
    expect(f.kills).toBe(lista.filter((d) => d.tipo === 'kill').length);
    expect(f.mortes).toBe(lista.length - f.kills);
    expect(f.primeirasKills).toBe(lista.filter((d) => d.abertura === 'OPK').length);
    expect(f.rounds).toBe(new Set(lista.map((d) => d.round)).size);
    expect(f.kills).toBeGreaterThan(0);
  });

  it('o filtro de jogador e o de resultado valem juntos', () => {
    const nome = dados.jogadores[0]!.nome;
    const so = duelosDosFiltros(dados, semFiltro, { mapa: '', lado: '', res: 'L', bomb: '', jogador: nome, situacao: '', primeiros: false, operador: '' });
    expect(so.length).toBe(lista.filter((d) => d.jogador === 0 && d.resultado === 'L').length);
  });
});
