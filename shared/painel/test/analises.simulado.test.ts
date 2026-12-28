/** Rounds jogados de mentira (analises.simulador.ts): o que as contas tiram das tabelas tem que bater com a verdade. */
import { describe, expect, it } from 'vitest';
import {
  coberturaDosDados,
  blocoParaATendencia,
  desempenhoPorJogo,
  jogadorNoTempo,
  eventosPorRound,
  linhaDoTempo,
  listaDeDuelos,
  painelAberturas,
  painelGanhosPerdidos,
  operadorMaisUsado,
  painelOperadores,
  painelSituacao,
  painelUltimoVivo,
  perfilDoJogador,
  rankingDeMapas,
  roundsPorDuelo,
  serieDaHomepage,
} from '../src/analises/index.ts';
import { painelHomepage, painelIndividualStats } from '../src/index.ts';
import { simular, type LanceDeVerdade, type RoundDeVerdade } from './analises.simulador.ts';

const sim = simular({ semente: 7, mapas: 60, oponentes: true });
const semNomes = simular({ semente: 11, mapas: 60 });
const total = sim.verdade.length;

const duelos = (v: RoundDeVerdade): LanceDeVerdade[] => v.lances.filter((l) => l.tipo !== 'plant');
/** Dois lances que nem o relógio nem o link separam. */
const juntos = (a: LanceDeVerdade, b: LanceDeVerdade): boolean => a.relogio === b.relogio && a.posPlant === b.posPlant && a.momento === b.momento;

/** A troca pela definição (analises/trocas.ts), tirada da verdade. */
function trocada(v: RoundDeVerdade, morte: LanceDeVerdade): boolean {
  const plant = v.lances.find((l) => l.tipo === 'plant')?.relogio ?? null;
  return duelos(v).some((k) => {
    if (k.tipo !== 'kill' || k.jogador === morte.jogador) return false;
    if (k.ordem < morte.ordem && !juntos(k, morte)) return false;
    if (k.outro !== morte.outro) return false;
    const s =
      morte.posPlant !== null
        ? k.posPlant === null ? -1 : k.posPlant - morte.posPlant
        : k.posPlant === null ? morte.relogio! - k.relogio! : morte.relogio! - plant! + k.posPlant;
    return s >= 0 && s <= 7;
  });
}

describe('o simulador cobre os casos', () => {
  it('tem plant, pós-plant, empate, cinco mortes e rounds sem duelo nenhum', () => {
    const todos = sim.verdade.flatMap(duelos);
    expect(total).toBe(600);
    expect(todos.some((l) => l.posPlant !== null)).toBe(true);
    expect(sim.verdade.filter((v) => duelos(v).some((a, i, d) => d.some((b, j) => i !== j && a.tipo !== b.tipo && juntos(a, b)))).length).toBeGreaterThan(3);
    expect(sim.verdade.filter((v) => duelos(v).filter((l) => l.tipo === 'morte').length === 5).length).toBeGreaterThan(20);
    expect(sim.verdade.some((v) => v.lances.some((l) => l.tipo === 'plant' && v.lado === 'def'))).toBe(true);
  });

  it('a leitura não reclama das tabelas inventadas', () => {
    expect(sim.dados.avisos).toEqual([]);
  });
});

describe('sem morte escondida, tudo é certo', () => {
  it('todos os rounds entram', () => {
    expect(coberturaDosDados(sim.dados)).toMatchObject({ rounds: total, comKills: total, comContagemCerta: total, comOrdem: total, motivos: {}, comOponente: expect.any(Number) });
  });

  it('cada kill e morte: mesma ordem, mesmos vivos', () => {
    const porRound = eventosPorRound(sim.dados);
    let vazios = 0;
    sim.verdade.forEach((v, i) => {
      const linha = linhaDoTempo(sim.dados, i, porRound[i]);
      const porLinha = new Map(linha.lances.map((l) => [sim.dados.eventos[l.evento]!.linha, l]));
      expect(linha.lances).toHaveLength(v.lances.length);
      // Lances iguais em tudo (jogador, tipo e hora) podem trocar de lugar entre si: compara o conjunto.
      const certas = new Map<string, string[]>();
      const achadas = new Map<string, string[]>();
      for (const t of duelos(v)) {
        const l = porLinha.get(t.linha)!;
        const empatado = duelos(v).some((o) => o !== t && juntos(o, t));
        if (l.situacao === null) {
          expect(empatado).toBe(true);
          vazios++;
          continue;
        }
        const chave = `${t.tipo} ${t.jogador} ${t.relogio} ${t.posPlant} ${t.momento}`;
        certas.set(chave, [...(certas.get(chave) ?? []), t.nos > t.eles ? 'vantagem' : t.nos < t.eles ? 'desvantagem' : 'igual'].sort());
        achadas.set(chave, [...(achadas.get(chave) ?? []), l.situacao].sort());
        if (l.nos !== null && !empatado) expect([l.nos, l.eles]).toEqual([t.nos, t.eles]);
      }
      expect(achadas).toEqual(certas);
      // o que está em ordem certa está na ordem verdadeira
      const ordem = linha.lances.filter((l) => l.tipo !== 'plant');
      for (let a = 0; a + 1 < ordem.length; a++) {
        const x = v.lances.find((t) => t.linha === sim.dados.eventos[ordem[a]!.evento]!.linha)!;
        const y = v.lances.find((t) => t.linha === sim.dados.eventos[ordem[a + 1]!.evento]!.linha)!;
        if (ordem[a]!.grupo !== ordem[a + 1]!.grupo) expect(x.ordem).toBeLessThan(y.ordem);
      }
    });
    expect(vazios).toBeGreaterThan(0);
  });

  it('a soma por situação fecha com o número de kills e mortes', () => {
    const s = painelSituacao(sim.dados);
    const soma = (c: 'kills' | 'mortes'): number => s.time.vantagem[c] + s.time.igual[c] + s.time.desvantagem[c];
    expect(soma('kills') + soma('mortes') + s.semSituacao).toBe(sim.verdade.flatMap(duelos).length);
  });

  it('último vivo', () => {
    const vezes = [0, 0, 0, 0, 0];
    let semSaber = 0;
    for (const v of sim.verdade) {
      const mortes = duelos(v).filter((l) => l.tipo === 'morte');
      if (mortes.length < 4) continue;
      if (mortes.length === 4) vezes[[0, 1, 2, 3, 4].find((p) => !mortes.some((m) => m.jogador === p))!]!++;
      else if (juntos(mortes[3]!, mortes[4]!)) semSaber++;
      else vezes[mortes[4]!.jogador]!++;
    }
    const u = painelUltimoVivo(sim.dados);
    expect(u.semSaber).toBe(semSaber);
    expect(u.jogadores.map((j) => j.vezes)).toEqual(vezes);
  });

  for (const [nome, s, comNomes] of [['com os nomes', sim, true], ['sem os nomes', semNomes, false]] as const) {
    it(`KOST, trocas e Rating, ${nome}`, () => {
      const zeros = (): number[] => [0, 0, 0, 0, 0];
      const [kost, trocadas, kills, mortes, opk, opd, plants] = [zeros(), zeros(), zeros(), zeros(), zeros(), zeros(), zeros()];
      s.verdade.forEach((v, i) => {
        const r = s.dados.rounds[i]!;
        for (let p = 0; p < 5; p++) {
          const morte = duelos(v).find((l) => l.tipo === 'morte' && l.jogador === p);
          const matou = duelos(v).filter((l) => l.tipo === 'kill' && l.jogador === p).length;
          const foi = comNomes && morte !== undefined && trocada(v, morte);
          kills[p]! += matou;
          if (morte) mortes[p]!++;
          if (matou || r.objetivos[p]! > 0 || !morte || foi) kost[p]!++;
          if (foi) trocadas[p]!++;
          if (r.objetivos[p]! > 0 && v.lado === 'atk') plants[p]!++;
          if (r.duelista === p) (r.duelo === 'OPK' ? opk : opd)[p]!++;
        }
      });
      const { rounds, roundsComKills, roundsComTrocas, jogadores } = painelIndividualStats(s.dados).total.geral;
      const n = s.verdade.length;
      expect([rounds, roundsComKills]).toEqual([n, n]);
      expect(roundsComTrocas).toBe(comNomes ? n : 0);
      expect(jogadores.map((j) => j.mortesSabidas)).toEqual(comNomes ? mortes : zeros());
      expect(jogadores.map((j) => j.trocas)).toEqual(trocadas);
      expect(jogadores.map((j) => Math.round(j.kost * n))).toEqual(kost);
      jogadores.forEach((j, p) => {
        const [k, d, x, o, m, u, b] = [kills[p]!, mortes[p]!, kost[p]!, opk[p]!, opd[p]!, j.umContraX, plants[p]!].map((q) => q / n) as [number, number, number, number, number, number, number];
        expect(j.rating).toBeCloseTo(-0.4118 + 0.9366 * k + 1.1667 * (1 - d) + 0.5909 * x + 0.3211 * o - 0.3029 * m + 0.6918 * u + 0.264 * b, 10);
      });
      if (comNomes) expect(trocadas.reduce((a, b) => a + b)).toBeGreaterThan(20);
    });
  }

  it('primeiros duelos e o relógio deles', () => {
    const a = painelAberturas(sim.dados);
    const primeiros = sim.verdade.map((v) => ({ v, l: duelos(v)[0] })).filter((x) => x.l);
    expect(a.rounds).toBe(primeiros.length);
    expect(a.time.opk).toBe(primeiros.filter((x) => x.l!.tipo === 'kill').length);
    expect(a.time.comOpd.w).toBe(primeiros.filter((x) => x.l!.tipo === 'morte' && x.v.ganhou).length);
    a.jogadores.forEach((j, p) => {
      const dele = primeiros.filter((x) => x.l!.jogador === p && x.l!.tipo === 'kill');
      expect(j.opk).toBe(dele.length);
      const horas = dele.flatMap((x) => (x.l!.relogio === null ? [] : [x.l!.relogio]));
      expect(j.relogioDoOpk.quantos).toBe(horas.length);
      expect(j.relogioDoOpk.media).toBeCloseTo(horas.reduce((s, h) => s + h, 0) / horas.length, 9);
    });
    expect(a.jogadores.reduce((s, j) => s + j.parteDosOpk, 0)).toBeCloseTo(1, 9);
  });

  it('a lista de duelos: um por kill e morte, com a abertura marcada uma vez por round', () => {
    const lista = listaDeDuelos(sim.dados);
    expect(lista).toHaveLength(sim.verdade.flatMap(duelos).length);
    const aberturas = lista.filter((d) => d.abertura !== null);
    expect(aberturas).toHaveLength(sim.verdade.filter((v) => duelos(v).length > 0).length);
    expect(new Set(aberturas.map((d) => d.round)).size).toBe(aberturas.length);
    expect(lista.every((d) => d.oponente !== null && d.operador !== null && d.url.includes('&t='))).toBe(true);
    // filtros
    const um = listaDeDuelos(sim.dados, { jogador: 'Lume', tipo: 'morte', resultado: 'L', situacao: 'desvantagem' });
    expect(um.length).toBeGreaterThan(0);
    expect(um.every((d) => d.jogador === 1 && d.tipo === 'morte' && d.resultado === 'L' && d.situacao === 'desvantagem')).toBe(true);
    const op = lista[0]!.operador!;
    expect(listaDeDuelos(sim.dados, { operador: op }).every((d) => d.operador === op)).toBe(true);
  });
});

describe('os números que também saem da planilha batem com os painéis', () => {
  it('ganhos e perdidos somados dão os totais da Individual Stats', () => {
    const g = painelGanhosPerdidos(sim.dados);
    const ind = painelIndividualStats(sim.dados).total.geral;
    g.jogadores.forEach((j, n) => {
      expect(j.ganhos.kills + j.perdidos.kills).toBe(ind.jogadores[n]!.kills);
      expect(j.ganhos.mortes + j.perdidos.mortes).toBe(ind.jogadores[n]!.mortes);
      expect(j.ganhos.rounds + j.perdidos.rounds).toBe(ind.roundsComKills);
    });
  });

  it('a série por semana soma o que o painel da Homepage mostra, com qualquer filtro', () => {
    for (const filtro of [{}, { tiers: { 1: true, 2: false, 3: true } }, { inicio: '01/07/26', fim: '02/01/26' }, { porAdversario: true, adversario: 'Lobos' }]) {
      const painel = painelHomepage(sim.dados, filtro);
      const serie = serieDaHomepage(sim.dados, filtro);
      const soma = (f: (p: (typeof serie)[number]) => number): number => serie.reduce((s, p) => s + f(p), 0);
      const linhas = (f: (l: (typeof painel.mapas)[number]) => number): number => painel.mapas.reduce((s, l) => s + f(l), 0);
      expect(soma((p) => p.mapas)).toBe(linhas((l) => l.scrims));
      expect(soma((p) => p.atk.w)).toBe(linhas((l) => l.atk.w));
      expect(soma((p) => p.atk.l)).toBe(linhas((l) => l.atk.l));
      expect(soma((p) => p.def.w)).toBe(linhas((l) => l.def.w));
      expect(soma((p) => p.def.l)).toBe(linhas((l) => l.def.l));
      expect(soma((p) => p.opk)).toBe(linhas((l) => l.duelos.geral.opk));
      expect(soma((p) => p.opd)).toBe(linhas((l) => l.duelos.geral.opd));
    }
  });

  it('os rounds por primeiro duelo batem com a verdade, por mapa e por lado', () => {
    const primeiro = (v: RoundDeVerdade): 'opk' | 'opd' | null => {
      const l = duelos(v)[0];
      return l ? (l.tipo === 'kill' ? 'opk' : 'opd') : null;
    };
    const lista = roundsPorDuelo(sim.dados, { mapas: [...new Set(sim.dados.rounds.map((r) => r.mapa))] });
    expect(lista.length).toBeGreaterThan(1);
    for (const m of lista)
      for (const duelo of ['opk', 'opd'] as const)
        for (const lado of ['atk', 'def'] as const) {
          // sim.verdade está na mesma ordem dos rounds
          const quais = sim.verdade.filter((v, i) => sim.dados.rounds[i]!.mapa === m.mapa && sim.dados.rounds[i]!.lado === lado && primeiro(v) === duelo);
          expect(m[duelo][lado]).toEqual({ w: quais.filter((v) => v.ganhou).length, l: quais.filter((v) => !v.ganhou).length });
        }
    // o time todo é o mesmo do painel de aberturas
    const a = painelAberturas(sim.dados).time;
    const soma = (duelo: 'opk' | 'opd', f: 'w' | 'l') => lista.reduce((s, m) => s + m[duelo].atk[f] + m[duelo].def[f], 0);
    expect({ w: soma('opk', 'w'), l: soma('opk', 'l') }).toEqual(a.comOpk);
    expect({ w: soma('opd', 'w'), l: soma('opd', 'l') }).toEqual(a.comOpd);
  });

  it('o perfil usa os números da Individual Stats, com o mapa e o lado escolhidos', () => {
    const ind = painelIndividualStats(sim.dados);
    const banco = ind.mapas.find((m) => m.mapa === 'Bank')!;
    const p = perfilDoJogador(sim.dados, 'Cometa', { mapa: 'Bank', lado: 'def' })!;
    expect(p.kd.valor).toBe(banco.def.jogadores[3]!.kd);
    expect(p.kost.valor).toBe(banco.def.jogadores[3]!.kost);
    expect(p.roundsComKills).toBe(banco.def.roundsComKills);
    expect(p.mapas.map((m) => m.mapa)).toEqual(['Bank']);
    const geral = perfilDoJogador(sim.dados, 'Cometa')!;
    expect(geral.kd.valor).toBe(ind.total.geral.jogadores[3]!.kd);
    expect(geral.melhorMapa?.roundsComKills).toBeGreaterThanOrEqual(12);
    expect(geral.operadorAtk?.rounds).toBeGreaterThan(0);
    expect(perfilDoJogador(sim.dados, 'Ninguém')).toBeNull();
  });
});

describe('mapas jogados, operadores e ranking', () => {
  it('o desempenho no tempo soma os mesmos kills e mortes', () => {
    const d = desempenhoPorJogo(sim.dados, {}, 'Brisa');
    expect(d.jogos).toHaveLength(60);
    const geral = painelIndividualStats(sim.dados).total.geral.jogadores;
    const soma = (jogos: typeof d.jogos, c: 'kills' | 'mortes') => jogos.reduce((s, j) => s + j[c], 0);
    expect([soma(d.jogos, 'kills'), soma(d.jogos, 'mortes')]).toEqual([geral[0]!.kills, geral[0]!.mortes]);
    expect(d.ultimos.mapas).toBe(5);
    expect(d.anteriores.mapas).toBe(5);
    expect(d.tendencia).toBeCloseTo(d.ultimos.rating! / d.anteriores.rating! - 1, 9);
    expect(d.melhor!.rating).toBeGreaterThanOrEqual(d.pior!.rating);
    expect([...d.jogos].sort((a, b) => a.dia! - b.dia!)).toEqual(d.jogos);
    expect(d.jogos.every((j) => j.posicoes.length === j.rounds)).toBe(true);
    // com 9 mapas não há 5 de cada lado para comparar
    const curto = desempenhoPorJogo(simular({ semente: 5, mapas: 9 }).dados, {}, 'Brisa');
    expect([curto.ultimos.mapas, curto.anteriores.mapas, curto.tendencia]).toEqual([5, 4, null]);
    const time = desempenhoPorJogo(sim.dados);
    expect(time.jogador).toBeNull();
    // o do time é a média dos cinco, mapa a mapa
    const cadaUm = sim.dados.jogadores.map((j) => desempenhoPorJogo(sim.dados, {}, j.nome).jogos);
    time.jogos.forEach((j, i) => expect(j.rating).toBeCloseTo(cadaUm.reduce((s, x) => s + x[i]!.rating, 0) / 5, 10));
    expect(soma(time.jogos, 'kills')).toBe(sim.verdade.flatMap(duelos).filter((l) => l.tipo === 'kill').length);
  });

  it('o jogador em cada bloco de dias: o Rating é o dos rounds do bloco, e os rounds com o OPK e o OPD dele somam os do período', () => {
    const { dados } = sim;
    const p = dados.jogadores.findIndex((j) => j.nome === 'Brisa');
    // o dia da planilha conta de 30/12/1899
    const escrito = (dia: number) => new Date((dia - 25569) * 86_400_000).toISOString().slice(0, 10);
    for (const lado of ['', 'atk', 'def'] as const) {
      const { comOpk, comOpd } = painelAberturas(dados, { lado }).jogadores[p]!;
      for (const dias of [1, 7, 28] as const) {
        const blocos = jogadorNoTempo(dados, { lado }, 'Brisa', dias);
        expect(blocos.map((b) => b.dia)).toEqual([...new Set(blocos.map((b) => b.dia))].sort((a, b) => a - b));
        const soma = (qual: 'comOpk' | 'comOpd') => ({ w: blocos.reduce((s, b) => s + b[qual].w, 0), l: blocos.reduce((s, b) => s + b[qual].l, 0) });
        expect([soma('comOpk'), soma('comOpd')]).toEqual([comOpk, comOpd]);
        for (const b of blocos) {
          // o mesmo que a aba dá com o filtro de datas no bloco
          const noBloco = painelIndividualStats(dados, { inicio: escrito(b.dia), fim: escrito(b.dia + dias - 1) }).total[lado || 'geral'];
          expect(b.rating).toBeCloseTo(noBloco.jogadores[p]!.rating, 10);
        }
      }
    }
    expect(jogadorNoTempo(dados, {}, 'Ninguém', 7)).toEqual([]);
    // sem nenhuma kill escrita, o bloco não tem Rating: não é um Rating 0
    const emBranco = { ...dados, rounds: dados.rounds.map((r) => ({ ...r, kills: r.kills.map(() => null), mortes: r.mortes.map(() => 0 as const) })) };
    expect(jogadorNoTempo(emBranco, {}, 'Brisa', 28).every((b) => b.rating === null)).toBe(true);
  });

  it('o passo da tendência: o menor em que o período cabe em 14 pontos', () => {
    const de = (...dias: number[]) => blocoParaATendencia(dias);
    expect([de(), de(46357), de(46370, 46357), de(46357, 46371), de(46357, 46454), de(46357, 46455), de(46357, 47357)]).toEqual([1, 1, 1, 7, 7, 28, 28]);
  });

  it('operadores: um por jogador e round, e a soma das kills fecha', () => {
    const o = painelOperadores(sim.dados, {}, 'Brisa');
    const lados = [...o.atk.linhas, ...o.def.linhas];
    expect(o.atk.rounds + o.def.rounds).toBe(total);
    expect(lados.reduce((s, l) => s + l.rounds, 0)).toBe(total);
    expect(lados.reduce((s, l) => s + l.kills, 0)).toBe(painelIndividualStats(sim.dados).total.geral.jogadores[0]!.kills);
    // o mais usado de cada lado é o mesmo no cartão do jogador e na tabela dos cinco
    const perfil = perfilDoJogador(sim.dados, 'Brisa')!;
    for (const lado of ['atk', 'def'] as const) {
      const maisUsado = operadorMaisUsado(o, lado)!;
      expect(maisUsado.rounds).toBe(Math.max(...o[lado].linhas.map((l) => l.rounds)));
      expect(lado === 'atk' ? perfil.operadorAtk : perfil.operadorDef).toEqual(maisUsado);
    }
    expect(operadorMaisUsado({ atk: { rounds: 3, comOperador: 0, linhas: [] }, def: o.def }, 'atk')).toBeNull();
    const time = painelOperadores(sim.dados);
    expect(time.atk.linhas.reduce((s, l) => s + l.rounds, 0)).toBe(5 * time.atk.rounds);
  });

  it('o ranking só tem mapa com amostra', () => {
    const r = rankingDeMapas(painelHomepage(sim.dados, { porAdversario: true, adversario: 'Lobos' }), 'atk', 12);
    expect(r.mapas.every((m) => m.rounds >= 12)).toBe(true);
    expect(r.poucos.every((m) => m.rounds < 12)).toBe(true);
    expect([...r.mapas].sort((a, b) => b.winrate - a.winrate)).toEqual(r.mapas);
  });
});

describe('com morte do outro time que ninguém vê', () => {
  const s = simular({ semente: 5, mapas: 40, invisiveis: 0.06 });

  it('só marca como incerto round que tem morte escondida, e não põe número neles', () => {
    const porRound = eventosPorRound(s.dados);
    let marcados = 0;
    let escondidos = 0;
    s.verdade.forEach((v, i) => {
      const linha = linhaDoTempo(s.dados, i, porRound[i]);
      if (v.temInvisivel) escondidos++;
      if (linha.contagem) return;
      marcados++;
      expect(v.temInvisivel).toBe(true);
      expect(linha.motivos).toEqual(['conta-nao-fecha']);
      expect(linha.lances.every((l) => l.nos === null && l.situacao === null)).toBe(true);
    });
    expect(marcados).toBeGreaterThan(0);
    // nem toda morte escondida dá para perceber (no tempo, por exemplo)
    expect(marcados).toBeLessThan(escondidos);
    expect(painelSituacao(s.dados).cobertura.usados).toBe(s.verdade.length - marcados);
  });
});
