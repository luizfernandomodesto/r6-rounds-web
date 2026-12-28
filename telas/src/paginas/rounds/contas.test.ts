/**
 * As telas de Rounds: a ordem da lista, os números das faixas contados de novo direto nas tabelas inventadas, e o
 * endereço de um round que continua achando o mesmo round depois que a planilha ganha linhas novas.
 */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerPlanilha } from '../../../../shared/painel/src/index.ts';
import { lerFiltros, paraAsContas } from '../../nucleo/filtros';
import { contasDasStrats } from '../strats/contas';
import {
  acharRound,
  comResultado,
  duelosDosFiltros,
  enderecoDaLista,
  enderecoDoRound,
  enderecoDosRoundsDaStrat,
  faixaDosDuelos,
  faixaDosRounds,
  jaSaoOsRoundsDaStrat,
  NA_FAIXA,
  operadoresJogados,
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
const nada = { mapa: '', lado: '' as const, bomb: '', strat: '' };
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

describe('os bombs marcados', () => {
  const de = (bomb: string) => roundsDosFiltros(dados, semFiltro, { ...nada, bomb });
  const bombs = [...new Set(dados.rounds.map((r) => r.bomb))].filter((b) => b && b !== '?');

  it('mais de um junta os rounds de cada um, de um mapa ou de vários; nenhum = todos', () => {
    const [a, b] = [bombs[0]!, bombs.find((x) => x.slice(0, 4) !== bombs[0]!.slice(0, 4))!];
    expect(de(a).length * de(b).length).toBeGreaterThan(0);
    expect(new Set(de(`${a},${b}`))).toEqual(new Set([...de(a), ...de(b)]));
    expect(de(` ${b.toUpperCase()} , ${a}`)).toEqual(de(`${a},${b}`));
    expect(de('')).toHaveLength(de([...bombs, '?'].join(',')).length);
    expect(de('Bomb Que Não Existe')).toEqual([]);
  });

  it('"?" são os rounds sem bomb na planilha, vazio ou "?", e soma com os outros', () => {
    const sem = de('?');
    expect(sem.length).toBeGreaterThan(0);
    expect(sem.every((i) => ['', '?'].includes(dados.rounds[i]!.bomb))).toBe(true);
    expect(de(`${bombs[0]!},?`)).toHaveLength(sem.length + de(bombs[0]!).length);
  });

  it('valem também nos duelos', () => {
    const pedido = { ...nada, res: '' as const, jogador: '', situacao: '' as const, primeiros: false, operador: '' };
    const marcados = bombs.slice(0, 2);
    const esperados = duelosDosFiltros(dados, semFiltro, pedido).filter((d) => marcados.includes(dados.rounds[d.round]!.bomb));
    expect(esperados.length).toBeGreaterThan(0);
    expect(duelosDosFiltros(dados, semFiltro, { ...pedido, bomb: marcados.join(',') }).map((d) => d.evento)).toEqual(esperados.map((d) => d.evento));
  });
});

describe('os rounds de uma strat', () => {
  const { strats } = contasDasStrats(dados, paraAsContas(semFiltro));

  it('dá em Rounds os mesmos rounds que a aba Strats conta, para cada strat', () => {
    expect(strats.length).toBeGreaterThan(20);
    // o gerador tem strats sem o bomb na planilha: elas também são uma linha à parte
    expect(strats.some((s) => s.bomb === '')).toBe(true);
    for (const s of strats) {
      const p = new URLSearchParams(enderecoDosRoundsDaStrat('', s).split('?')[1]);
      expect(p.get('strat')).toBe(s.strat);
      const achados = roundsDosFiltros(dados, semFiltro, { mapa: p.get('mapa')!, lado: s.lado, bomb: p.get('bomb') ?? '', strat: s.strat });
      // a lista de rounds mostra também os que ainda estão sem tier na planilha; as contas, não
      const n = achados.filter((i) => dados.rounds[i]!.tier !== null).length;
      expect(n, s.chave).toBe(s.vezes);
      for (const i of achados) expect([dados.rounds[i]!.mapa, dados.rounds[i]!.lado, dados.rounds[i]!.strat.toLowerCase()]).toEqual([s.mapa, s.lado, s.strat.toLowerCase()]);
    }
  });

  it('maiúscula não conta, e o filtro vale também nos duelos', () => {
    const s = strats[0]!;
    const de = (strat: string) => roundsDosFiltros(dados, semFiltro, { ...nada, mapa: s.mapa, strat });
    expect(de(s.strat.toUpperCase())).toEqual(de(s.strat));
    expect(de('Strat Que Não Existe')).toEqual([]);
    const pedido = { ...nada, res: '' as const, jogador: '', situacao: '' as const, primeiros: false, operador: '' };
    const esperados = duelosDosFiltros(dados, semFiltro, pedido).filter((d) => dados.rounds[d.round]!.strat.toLowerCase() === s.strat.toLowerCase());
    expect(duelosDosFiltros(dados, semFiltro, { ...pedido, strat: s.strat }).map((d) => d.evento)).toEqual(esperados.map((d) => d.evento));
    expect(esperados.length).toBeGreaterThan(0);
  });

  it('leva o período, o tier e o adversário; larga o que era da outra lista', () => {
    const s = { strat: 'Plano & Cia', mapa: 'Bank', lado: 'atk' as const, bomb: '(Bank) CEO' };
    const para = enderecoDosRoundsDaStrat('?p=30&tiers=12&adv=1&nome=Lobos&res=W&sd=x&mapa=Lair&ver=y&min=5&r=9', s);
    const p = new URLSearchParams(para.slice(para.indexOf('?')));
    expect(para.startsWith('/rounds?')).toBe(true);
    expect(Object.fromEntries(p)).toEqual({ adv: '1', nome: 'Lobos', tiers: '12', p: '30', mapa: 'Bank', lado: 'atk', bomb: '(Bank) CEO', strat: 'Plano & Cia' });
    // sem lado conhecido, esse filtro fica de fora; sem bomb na planilha, vazio e "?" são a mesma coisa
    expect(enderecoDosRoundsDaStrat('', { ...s, lado: null, bomb: '?' })).toBe('/rounds?mapa=Bank&bomb=%3F&strat=Plano+%26+Cia');
    expect(enderecoDosRoundsDaStrat('', { ...s, lado: null, bomb: '' })).toBe('/rounds?mapa=Bank&bomb=%3F&strat=Plano+%26+Cia');
    // de uma tela que não filtra por tier, ele não vai junto
    expect(enderecoDosRoundsDaStrat('?p=30&tiers=12', s, true)).toBe('/rounds?p=30&mapa=Bank&lado=atk&bomb=%28Bank%29+CEO&strat=Plano+%26+Cia');
  });

  it('sabe quando a lista já é a dela', () => {
    const s = { strat: 'Plano A', mapa: 'Bank', lado: 'atk' as const, bomb: '(Bank) CEO' };
    const busca = enderecoDosRoundsDaStrat('?p=30', s).slice('/rounds'.length);
    expect(jaSaoOsRoundsDaStrat('/rounds', `${busca}&res=W`, s)).toBe(true);
    expect(jaSaoOsRoundsDaStrat('/rounds/table', busca, s)).toBe(false);
    expect(jaSaoOsRoundsDaStrat('/rounds', busca, { ...s, lado: 'def' })).toBe(false);
    expect(jaSaoOsRoundsDaStrat('/rounds', busca, { ...s, strat: 'Plano B' })).toBe(false);
    expect(jaSaoOsRoundsDaStrat('/rounds', '', s)).toBe(false);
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
  const lista = duelosDosFiltros(dados, semFiltro, { mapa: '', lado: '', res: '', bomb: '', strat: '', jogador: '', situacao: '', primeiros: false, operador: '' });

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
    const so = duelosDosFiltros(dados, semFiltro, { mapa: '', lado: '', res: 'L', bomb: '', strat: '', jogador: nome, situacao: '', primeiros: false, operador: '' });
    expect(so.length).toBe(lista.filter((d) => d.jogador === 0 && d.resultado === 'L').length);
  });

  it('o filtro de operador separa os do ataque dos da defesa, sem faltar nem repetir nenhum', () => {
    const { atk, def } = operadoresJogados(dados);
    const doLado = (l: string) => [...new Set(dados.rounds.filter((r) => r.lado === l).flatMap((r) => r.operadores.map((o) => o.toLowerCase())))].filter((o) => o && o !== '?').sort();
    expect(atk).toEqual(doLado('atk'));
    expect(def).toEqual(doLado('def'));
    expect(atk.length).toBeGreaterThan(0);
    expect(def.length).toBeGreaterThan(0);
  });
});
