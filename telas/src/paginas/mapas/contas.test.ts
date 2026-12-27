/**
 * A tela de Maps. Com um mapa: qual ela abre, e se o melhor e o pior bomb e a tira de treinos saem iguais à
 * contagem feita de novo, à mão, direto nas tabelas inventadas. Com vários: se é mesmo a soma das telas de cada mapa.
 */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerPlanilha, painelHomepage, type FiltroBase } from '../../../../shared/painel/src/index.ts';
import { soDosMapas } from '../../nucleo/pool';
import { MINIMO_DE_ROUNDS_DO_MAPA, type MapaNaLista, NA_TIRA } from '../inicio/contas';
import { type BombDoLado, bombsDaLista, contasDosMapas, decididos, listaDeMapas, mapaEscolhido, MINIMO_DE_ROUNDS_DO_BOMB, MAIOR_WINRATE, MAIS_JOGADOS, OPK_AO_LADO, ordenarBombs, ordenarMapas, poucosRounds, roundsDoBomb } from './contas';

const remessa = inventar({ mapas: 60, semente: 11 });
const dados = lerPlanilha(remessa.tabelas);
const MAPAS = listaDeMapas(dados);
/** Como a tela faz: os dados só com os mapas dela. */
const contasDe = (filtro: FiltroBase, ...mapas: string[]) => contasDosMapas(soDosMapas(dados, (m) => mapas.includes(m)), filtro, mapas.length === 1);

const [titulos, ...linhas] = remessa.tabelas.rounds.linhas;
const coluna = (nome: string) => {
  const i = titulos!.indexOf(nome);
  if (i < 0) throw new Error(`sem a coluna ${nome}`);
  return i;
};
const C = { data: coluna('Date'), time: coluna('Team Name'), mapa: coluna('Map'), bomb: coluna('Bomb'), tier: coluna('Tier'), lado: coluna('Side'), wl: coluna('W OR L'), duelo: coluna('OPK OR \nOPD') };
const dia = (mdy: string) => Number(`20${mdy.slice(6, 8)}${mdy.slice(0, 2)}${mdy.slice(3, 5)}`);
/** A data do jeito que o motor guarda: o número do dia, como na planilha. */
const numeroDoDia = (mdy: string) => (Date.UTC(2000 + Number(mdy.slice(6, 8)), Number(mdy.slice(0, 2)) - 1, Number(mdy.slice(3, 5))) - Date.UTC(1899, 11, 30)) / 86_400_000;

const FILTROS: [string, FiltroBase, (tier: string, data: string) => boolean][] = [
  ['sem filtro', {}, (tier) => tier !== ''],
  ['só tier 2', { tiers: { 1: false, 2: true, 3: false } }, (tier) => tier === '2'],
  ['desde 01/15/31', { inicio: '2031-01-15' }, (tier, data) => tier !== '' && dia(data) >= 20310115],
];

describe('que mapa a tela abre', () => {
  it('o do endereço (sem ligar para maiúscula); senão o mais jogado, e no empate o primeiro do alfabeto', () => {
    expect(MAPAS).toEqual([...new Set(linhas.map((l) => l[C.mapa]!))].sort((a, b) => a.localeCompare(b)));
    expect(mapaEscolhido(dados, {}, MAPAS[2]!.toUpperCase())).toBe(MAPAS[2]);
    const treinos = (mapa: string) => new Set(linhas.filter((l) => l[C.mapa] === mapa).map((l) => `${l[C.data]}|${l[C.time]}`)).size;
    const maisJogado = [...MAPAS].sort((a, b) => treinos(b) - treinos(a) || a.localeCompare(b))[0];
    expect(mapaEscolhido(dados, {}, '')).toBe(maisJogado);
    expect(mapaEscolhido(dados, {}, 'Mapa que nao existe')).toBe(maisJogado);
  });
});

describe.each(FILTROS)('tela do mapa: %s', (_nome, filtro, entra) => {
  it('o número grande é o da aba Homepage', () => {
    for (const mapa of MAPAS) {
      const { resumo, atk, def, duelos } = contasDe(filtro, mapa);
      const linha = painelHomepage(dados, { ...filtro, mapas: [mapa] }).mapas[0]!;
      expect([mapa, resumo]).toEqual([mapa, { vitorias: linha.wins, empates: linha.draws, derrotas: linha.losses, scrims: linha.scrims, winrate: linha.winPct }]);
      expect([mapa, atk.w, atk.n, def.w, def.n]).toEqual([mapa, linha.atk.w, linha.atk.w + linha.atk.l, linha.def.w, linha.def.w + linha.def.l]);
      expect([mapa, duelos.w, duelos.n]).toEqual([mapa, linha.duelos.geral.opk, linha.duelos.geral.opk + linha.duelos.geral.opd]);
    }
  });

  it('o melhor e o pior bomb de cada lado são os de maior e menor parte ganha, entre os que têm o mínimo de rounds', () => {
    let comDestaque = 0;
    for (const mapa of MAPAS) {
      const c = contasDe(filtro, mapa);
      const porBomb = new Map<string, { w: number; l: number }>();
      for (const l of linhas) {
        if (l[C.mapa] !== mapa || !entra(l[C.tier]!, l[C.data]!)) continue;
        const k = `${l[C.lado] === 'Attack' ? 'atk' : 'def'}|${l[C.bomb]}`;
        const conta = porBomb.get(k) ?? { w: 0, l: 0 };
        conta[l[C.wl] === 'W' ? 'w' : 'l']++;
        porBomb.set(k, conta);
      }
      // os bombs que a própria planilha deixa de fora da conta não concorrem
      const naTela = new Set(c.bombs.flatMap((b) => [b.atk, b.def]).filter((x) => x.linha.rounds > 0).map((x) => `${x.lado}|${x.linha.bomb}`));
      // cada lado tem o seu melhor e o seu pior: a defesa não disputa com o ataque
      for (const lado of ['atk', 'def'] as const) {
        const candidatos = [...porBomb].filter(([k, x]) => k.startsWith(`${lado}|`) && naTela.has(k) && x.w + x.l >= MINIMO_DE_ROUNDS_DO_BOMB);
        const partes = candidatos.map(([, x]) => x.w / (x.w + x.l));
        const { melhor, pior } = c.destaques[lado];
        if (!candidatos.length) {
          expect([mapa, lado, melhor, pior]).toEqual([mapa, lado, null, null]);
          continue;
        }
        comDestaque++;
        expect(melhor!.linha.winPctDecididos).toBeCloseTo(Math.max(...partes), 10);
        // com a mesma porcentagem na tela não há "pior"
        if (Math.round(100 * Math.min(...partes)) === Math.round(100 * Math.max(...partes))) expect(pior).toBeNull();
        else expect(pior!.linha.winPctDecididos).toBeCloseTo(Math.min(...partes), 10);
        for (const x of [melhor!, ...(pior ? [pior] : [])]) {
          expect(x.lado).toBe(lado);
          const conta = porBomb.get(`${x.lado}|${x.linha.bomb}`)!;
          // um quadradinho por round
          expect(x.rounds).toHaveLength(conta.w + conta.l);
          expect(x.rounds.filter((r) => r.resultado === 'W')).toHaveLength(conta.w);
          // cada quadradinho é um round daquele bomb, naquele lado, e a fila vai do mais antigo para o mais novo
          for (const r of x.rounds) expect([r.mapa, r.bomb, r.lado]).toEqual([mapa, x.linha.bomb, lado]);
          expect(x.rounds.map((r) => r.dia)).toEqual(x.rounds.map((r) => r.dia).sort((a, b) => a! - b!));
        }
      }
    }
    expect(comDestaque).toBeGreaterThan(0);
  });

  it('o winrate com OPK e com OPD conta só os rounds deste mapa, em cada lado', () => {
    let comRounds = 0;
    for (const mapa of MAPAS) {
      const { porDuelo } = contasDe(filtro, mapa);
      const doMapa = linhas.filter((l) => l[C.mapa] === mapa && entra(l[C.tier]!, l[C.data]!));
      for (const duelo of ['OPK', 'OPD'] as const) {
        const contar = (lados: string[]) => {
          const quais = doMapa.filter((l) => l[C.duelo] === duelo && lados.includes(l[C.lado]!));
          const w = quais.filter((l) => l[C.wl] === 'W').length;
          return { w, n: w + quais.filter((l) => l[C.wl] === 'L').length };
        };
        const taxas = porDuelo[duelo === 'OPK' ? 'opk' : 'opd'];
        expect(taxas.atk).toMatchObject(contar(['Attack']));
        expect(taxas.def).toMatchObject(contar(['Defense']));
        expect(taxas.geral).toMatchObject(contar(['Attack', 'Defense']));
        comRounds += taxas.geral.n;
      }
    }
    expect(comRounds).toBeGreaterThan(0);
  });

  it('bans e operadores contam só o que passa no filtro', () => {
    for (const mapa of MAPAS) {
      const c = contasDe(filtro, mapa);
      const doMapa = linhas.filter((l) => l[C.mapa] === mapa && entra(l[C.tier]!, l[C.data]!));
      const scrims = new Set(doMapa.map((l) => `${l[C.data]}|${l[C.time]}`)).size;
      const doLado = (lado: string) => doMapa.filter((l) => l[C.lado] === lado).length;
      expect([mapa, c.bans.atk.mapas, c.bans.def.mapas]).toEqual([mapa, scrims, scrims]);
      expect([mapa, c.operadores.atk.rounds, c.operadores.def.rounds]).toEqual([mapa, doLado('Attack'), doLado('Defense')]);
    }
  });

  it('a tira são os últimos treinos do mapa, do mais antigo para o mais novo', () => {
    for (const mapa of MAPAS) {
      const c = contasDe(filtro, mapa);
      const dias = [...new Set(linhas.filter((l) => l[C.mapa] === mapa && entra(l[C.tier]!, l[C.data]!)).map((l) => numeroDoDia(l[C.data]!)))].sort((a, b) => a - b);
      expect([mapa, c.tira.map((j) => j.dia)]).toEqual([mapa, dias.slice(-NA_TIRA)]);
    }
  });
});

it('o scrim ainda sem placar conta nos scrims, no winrate e no período da tela de um mapa, e não na que junta, mesmo com um mapa só', () => {
  const [mapa] = MAPAS as [string];
  const novo = dados.mapas.filter((m) => m.mapa === mapa).sort((a, b) => b.dia! - a.dia!)[0]!;
  const sem = { ...dados, mapas: dados.mapas.map((m) => (m === novo ? { ...m, atk: null, def: null, resultado: null } : m)) };
  const { resumo, periodo } = contasDosMapas(soDosMapas(sem, (m) => m === mapa), {}, true);
  expect(resumo.scrims).toBe(resumo.vitorias + resumo.empates + resumo.derrotas + 1);
  expect(resumo.winrate).toBeCloseTo(resumo.vitorias / resumo.scrims, 12);
  expect(periodo!.fim).toBe(novo.dia);
  const junta = contasDosMapas(soDosMapas(sem, (m) => m === mapa), {}, false).resumo;
  expect(junta.scrims).toBe(junta.vitorias + junta.empates + junta.derrotas);
  expect(junta.winrate).toBeCloseTo(junta.vitorias / junta.scrims, 12);
});

it('o round ainda sem W ou L não entra na % do bomb, nem no mínimo de rounds do melhor e do pior', () => {
  const [mapa] = MAPAS as [string];
  const antes = contasDe({}, mapa).bombs.flatMap((b) => [b.atk, b.def]).sort((a, b) => b.linha.rounds - a.linha.rounds);
  // no bomb mais jogado, os 3 primeiros ganhos ficam sem marca; no segundo, sobram 5 rounds com W ou L
  const [mexido, quase] = antes as [(typeof antes)[number], (typeof antes)[number]];
  expect(quase.linha.rounds).toBeGreaterThan(MINIMO_DE_ROUNDS_DO_BOMB);
  const doBomb = (x: typeof mexido) => dados.rounds.filter((r) => r.mapa === mapa && r.lado === x.lado && r.bomb.toLowerCase() === x.linha.bomb.toLowerCase());
  const semMarca = new Set([...doBomb(mexido).filter((r) => r.resultado === 'W').slice(0, 3), ...doBomb(quase).slice(5)]);
  const sem = { ...dados, rounds: dados.rounds.map((r) => (semMarca.has(r) ? { ...r, resultado: null } : r)) };
  const { bombs, destaques } = contasDosMapas(soDosMapas(sem, (m) => m === mapa), {}, true);
  const agora = (x: typeof mexido) => bombs.map((b) => b[x.lado]).find((b) => b.linha.bomb === x.linha.bomb)!;
  expect(agora(mexido).linha).toMatchObject({ rounds: mexido.linha.rounds, w: mexido.linha.w - 3, l: mexido.linha.l });
  expect(agora(mexido).linha.winPctDecididos).toBeCloseTo((mexido.linha.w - 3) / (mexido.linha.rounds - 3), 12);
  expect(decididos(agora(quase).linha)).toBe(5);
  for (const { melhor, pior } of [destaques.atk, destaques.def]) {
    for (const x of [melhor, pior]) {
      if (!x) continue;
      expect([x.lado, x.linha.bomb]).not.toEqual([quase.lado, quase.linha.bomb]);
      expect(decididos(x.linha)).toBeGreaterThanOrEqual(MINIMO_DE_ROUNDS_DO_BOMB);
    }
  }
  const doLado = bombs.map((b) => b[mexido.lado].linha).filter((x) => decididos(x) >= MINIMO_DE_ROUNDS_DO_BOMB).map((x) => x.w / (x.w + x.l));
  expect(destaques[mexido.lado].melhor!.linha.winPctDecididos).toBeCloseTo(Math.max(...doLado), 12);
});

it('os rounds sem bomb são os dos dois lados', () => {
  const [mapa] = MAPAS as [string];
  const tirados = (['atk', 'def'] as const).map((lado) => dados.rounds.find((r) => r.mapa === mapa && r.lado === lado)!);
  const sem = { ...dados, rounds: dados.rounds.map((r) => (tirados.includes(r) ? { ...r, bomb: '' } : r)) };
  expect(contasDosMapas(soDosMapas(sem, (m) => m === mapa), {}, true).semBomb).toBe(contasDe({}, mapa).semBomb + 2);
});

/** As contagens de várias listas (bans, operadores) somadas por nome. */
const somadas = (listas: readonly (readonly { operador: string; vezes?: number; rounds?: number }[])[]) => {
  const total = new Map<string, number>();
  for (const x of listas.flat()) total.set(x.operador, (total.get(x.operador) ?? 0) + (x.vezes ?? x.rounds ?? 0));
  return Object.fromEntries([...total].sort(([a], [b]) => a.localeCompare(b)));
};

describe.each(FILTROS)('os mapas juntos são a soma das telas de cada um: %s', (_nome, filtro) => {
  it.each([
    ['todos', MAPAS],
    ['dois', MAPAS.slice(1, 3)],
  ])('%s', (_quais, quais) => {
    const juntos = contasDe(filtro, ...quais);
    const cada = quais.map((m) => contasDe(filtro, m));
    const soma = (f: (c: (typeof cada)[number]) => number) => cada.reduce((s, c) => s + f(c), 0);

    expect([juntos.resumo.vitorias, juntos.resumo.empates, juntos.resumo.derrotas, juntos.resumo.scrims]).toEqual([
      soma((c) => c.resumo.vitorias), soma((c) => c.resumo.empates), soma((c) => c.resumo.derrotas), soma((c) => c.resumo.scrims),
    ]);
    expect(juntos.resumo.winrate).toBeCloseTo(juntos.resumo.vitorias / juntos.resumo.scrims, 12);
    for (const taxa of ['atk', 'def', 'duelos'] as const) {
      expect([taxa, juntos[taxa].w, juntos[taxa].n]).toEqual([taxa, soma((c) => c[taxa].w), soma((c) => c[taxa].n)]);
    }
    for (const duelo of ['opk', 'opd'] as const) {
      for (const lado of ['geral', 'atk', 'def'] as const) {
        const x = juntos.porDuelo[duelo][lado];
        expect([duelo, lado, x.w, x.n]).toEqual([duelo, lado, soma((c) => c.porDuelo[duelo][lado].w), soma((c) => c.porDuelo[duelo][lado].n)]);
      }
    }

    // os bombs: os mesmos, cada um com o seu mapa; o melhor e o pior saem dos que têm rounds de sobra (ou, faltando, do mínimo de sempre)
    expect(juntos.bombs).toEqual(cada.flatMap((c) => c.bombs));
    expect(juntos.semBomb).toBe(soma((c) => c.semBomb));
    expect(juntos.bombs.reduce((s, b) => s + roundsDoBomb(b), 0) + juntos.semBomb).toBeGreaterThan(0);
    for (const lado of ['atk', 'def'] as const) {
      const com = (n: number) => juntos.bombs.map((b) => b[lado].linha).filter((x) => x.w + x.l >= n).map((x) => x.winPctDecididos);
      const partes = com(12).length > 1 ? com(12) : com(MINIMO_DE_ROUNDS_DO_BOMB);
      const { melhor, pior } = juntos.destaques[lado];
      expect(melhor?.linha.winPctDecididos).toBe(partes.length ? Math.max(...partes) : undefined);
      const [maior, menor] = [Math.max(...partes), Math.min(...partes)];
      expect(pior?.linha.winPctDecididos).toBe(partes.length && Math.round(100 * menor) < Math.round(100 * maior) ? menor : undefined);
      for (const x of [melhor, pior]) if (x) expect(x.linha.bomb).toContain(x.mapa);
    }

    // bans e operadores
    for (const lado of ['atk', 'def'] as const) {
      expect(juntos.bans[lado].mapas).toBe(soma((c) => c.bans[lado].mapas));
      for (const de of ['nossos', 'deles'] as const) expect(somadas([juntos.bans[lado][de]])).toEqual(somadas(cada.map((c) => c.bans[lado][de])));
      expect(juntos.operadores[lado].rounds).toBe(soma((c) => c.operadores[lado].rounds));
      expect(somadas([juntos.operadores[lado].linhas])).toEqual(somadas(cada.map((c) => c.operadores[lado].linhas)));
    }

    // os últimos scrims e os últimos rounds perdidos: os mais novos, de qualquer um dos mapas
    const maisNovos = (dias: (number | null)[], n: number) => dias.map((d) => d ?? 0).sort((a, b) => b - a).slice(0, n);
    expect(juntos.tira.map((j) => j.dia).reverse()).toEqual(maisNovos(cada.flatMap((c) => c.tira.map((j) => j.dia)), NA_TIRA));
    const diasPerdidos = (c: (typeof cada)[number], nomesDosMapas: string[]) => c.perdidos.map((r) => {
      expect([r.resultado, nomesDosMapas.includes(r.mapa)]).toEqual(['L', true]);
      return r.dia;
    });
    expect(diasPerdidos(juntos, [...quais])).toEqual(maisNovos(cada.flatMap((c, k) => diasPerdidos(c, [quais[k]!])), 7));
  });
});

describe('a lista de bombs de cada lado', () => {
  // poucos scrims: há bomb sem nenhum round num dos lados, e porcentagens e quantidades de rounds repetidas
  const { bombs } = contasDosMapas(lerPlanilha(inventar({ mapas: 14, semente: 5 }).tabelas), {}, false);
  const sentidos = ['descending', 'ascending'] as const;
  const lados = ['atk', 'def'] as const;

  it.each(lados)('de vários mapas (%s), só os que têm round neste lado; de um mapa, todos dele; o que a planilha não conta, só com os avisos', (lado) => {
    const deUm = bombs.filter((b) => b.mapa === bombs[0]!.mapa);
    const comRound = bombs.map((b) => b[lado]).filter((b) => b.linha.rounds > 0);
    expect(comRound.length).toBeLessThan(bombs.length);
    expect(bombsDaLista(bombs, lado, false, false)).toEqual(comRound);
    expect(bombsDaLista(deUm, lado, true, false)).toEqual(deUm.map((b) => b[lado]));
    const zerado = { ...deUm[0]!, [lado]: { ...deUm[0]![lado], linha: { ...deUm[0]![lado].linha, rounds: 0, naoContados: 2 } } };
    for (const um of [true, false]) {
      expect(bombsDaLista([zerado], lado, um, false)).toEqual([]);
      expect(bombsDaLista([zerado], lado, um, true)).toEqual([zerado[lado]]);
    }
  });

  it.each(lados)('pelo winrate (%s): nos dois sentidos, quem não tem round com W ou L fica no fim, e no empate o mais jogado vem antes', (lado) => {
    const doLado = bombs.map((b) => b[lado]);
    const semRound = doLado.filter((b) => decididos(b.linha) === 0).length;
    expect(semRound).toBeGreaterThan(0);
    for (const sentido of sentidos) {
      const ordenados = ordenarBombs(doLado, { id: 'winrate', sentido });
      expect(new Set(ordenados)).toEqual(new Set(doLado));
      const com = ordenados.map((b) => b.linha).slice(0, doLado.length - semRound);
      expect(com.every((l) => decididos(l) > 0)).toBe(true);
      const s = sentido === 'descending' ? 1 : -1;
      let empates = 0;
      com.slice(1).forEach((l, i) => {
        const antes = com[i]!;
        expect(s * (antes.winPctDecididos - l.winPctDecididos)).toBeGreaterThanOrEqual(0);
        if (antes.winPctDecididos !== l.winPctDecididos) return;
        empates++;
        expect(decididos(antes)).toBeGreaterThanOrEqual(decididos(l));
      });
      expect(empates).toBeGreaterThan(0);
    }
  });

  it.each(lados)('pelos rounds (%s): a quantidade deste lado, sem olhar a do outro', (lado) => {
    const doLado = bombs.map((b) => b[lado]);
    const quantos = doLado.map((b) => b.linha.rounds).sort((a, b) => b - a);
    expect(ordenarBombs(doLado, MAIS_JOGADOS).map((b) => b.linha.rounds)).toEqual(quantos);
    expect(ordenarBombs(doLado, { id: 'rounds', sentido: 'ascending' }).map((b) => b.linha.rounds)).toEqual([...quantos].reverse());
  });

  it.each(lados)('pelo mapa e pelo nome (%s), de A a Z e de Z a A: entre os iguais, o mais jogado em cima, e a lista que recebeu não muda', (lado) => {
    const doLado = bombs.map((b) => b[lado]);
    const antes = [...doLado];
    const maisJogados = ordenarBombs(doLado, MAIS_JOGADOS);
    for (const [id, valor] of [['mapa', (b: BombDoLado) => b.mapa], ['bomb', (b: BombDoLado) => b.linha.nome]] as const) {
      const valores = [...new Set(doLado.map(valor))].sort((a, b) => a.localeCompare(b));
      expect(valores.length).toBeLessThan(doLado.length);
      const certo = (lista: string[]) => lista.flatMap((v) => maisJogados.filter((b) => valor(b) === v));
      expect(ordenarBombs(doLado, { id, sentido: 'ascending' })).toEqual(certo(valores));
      expect(ordenarBombs(doLado, { id, sentido: 'descending' })).toEqual(certo([...valores].reverse()));
    }
    expect(doLado).toEqual(antes);
  });
});

describe('a ordem dos mapas por winrate', () => {
  /** Metade dos rounds em cada lado; `atk` e `def` são os winrates deles. O OPK é o contrário do winrate do lado, com um primeiro duelo por round. Metade dos rounds com OPK, em que o winrate é o do ataque, e metade com OPD, em que é o da defesa. */
  const mapa = (nome: string, [vitorias, empates, derrotas]: readonly [number, number, number], rounds: number, atk = 0.5, def = 0.5): MapaNaLista => {
    const scrims = vitorias + empates + derrotas;
    const n = rounds / 2;
    const taxa = (v: number, de = n) => ({ w: v * de, n: de, valor: de ? v : 0 });
    const duelos = { atk: taxa(1 - atk), def: taxa(1 - def), geral: taxa(1 - (atk + def) / 2, rounds) };
    const comO = (v: number) => ({ atk: taxa(v, n / 2), def: taxa(v, n / 2), geral: taxa(v) });
    return { mapa: nome, vitorias, empates, derrotas, scrims, winrate: scrims ? vitorias / scrims : 0, atk: taxa(atk), def: taxa(def), duelos, porDuelo: { opk: comO(atk), opd: comO(def) }, rounds };
  };
  const MAPAS_DE_TESTE = [
    mapa('Kafe', [1, 0, 3], 48, 0.75, 0.25),
    mapa('Novo', [1, 0, 0], MINIMO_DE_ROUNDS_DO_MAPA - 2, 1, 1),
    mapa('Bank', [2, 1, 1], 48, 0.25, 0.5),
    mapa('Vazio', [0, 0, 0], 0),
    mapa('Club', [2, 0, 2], 48, 0.5, 0.75),
  ];
  const nomes = (id: string, sentido: 'ascending' | 'descending') => ordenarMapas(MAPAS_DE_TESTE, { id, sentido }).map((m) => m.mapa);

  it('começa pelo maior winrate; no empate, quem perdeu menos', () => {
    expect(ordenarMapas(MAPAS_DE_TESTE, MAIOR_WINRATE).map((m) => m.mapa)).toEqual(['Bank', 'Club', 'Kafe', 'Novo', 'Vazio']);
  });

  it('nos winrates, o mapa com poucos rounds e o sem nenhum ficam no fim nos dois sentidos, mesmo com 100%', () => {
    expect(nomes('winrate', 'ascending')).toEqual(['Kafe', 'Bank', 'Club', 'Novo', 'Vazio']);
    expect(nomes('atk', 'descending')).toEqual(['Kafe', 'Club', 'Bank', 'Novo', 'Vazio']);
    expect(nomes('atk', 'ascending')).toEqual(['Bank', 'Club', 'Kafe', 'Novo', 'Vazio']);
    expect(nomes('def', 'descending')).toEqual(['Club', 'Bank', 'Kafe', 'Novo', 'Vazio']);
  });

  it('pelo OPK, cada coluna com a porcentagem dela; o mínimo é o de primeiros duelos', () => {
    expect(nomes('atkOpk', 'descending')).toEqual(['Bank', 'Club', 'Kafe', 'Novo', 'Vazio']);
    expect(nomes('defOpk', 'descending')).toEqual(['Kafe', 'Bank', 'Club', 'Novo', 'Vazio']);
    expect(nomes('defOpk', 'ascending')).toEqual(['Club', 'Bank', 'Kafe', 'Novo', 'Vazio']);
    // 5 de 8, 4 de 8 e 3 de 8
    expect(nomes('opk', 'descending')).toEqual(['Bank', 'Kafe', 'Club', 'Novo', 'Vazio']);
    // rounds de sobra, mas quase nenhum com o primeiro duelo na planilha; e nenhum: "poucos" num, um traço no outro
    const [bank, kafe] = [MAPAS_DE_TESTE[2]!, MAPAS_DE_TESTE[0]!];
    const semDuelos = { ...bank, duelos: { ...bank.duelos, geral: { w: 3, n: 3, valor: 1 } } };
    const nenhum = { ...kafe, duelos: { ...kafe.duelos, geral: { w: 0, n: 0, valor: 0 } } };
    expect([semDuelos, nenhum].map((m) => [poucosRounds(m, 'winrate'), poucosRounds(m, 'opk')])).toEqual([[false, true], [false, false]]);
    for (const sentido of ['ascending', 'descending'] as const) {
      expect(ordenarMapas([nenhum, semDuelos, MAPAS_DE_TESTE[4]!], { id: 'opk', sentido }).map((m) => m.mapa)).toEqual(['Club', 'Bank', 'Kafe']);
    }
  });

  it('pelo winrate com OPK e com OPD, cada um com a porcentagem dele; o mínimo é o de rounds com OPK, ou com OPD', () => {
    expect(nomes('comOpk', 'descending')).toEqual(['Kafe', 'Club', 'Bank', 'Novo', 'Vazio']);
    expect(nomes('comOpk', 'ascending')).toEqual(['Bank', 'Club', 'Kafe', 'Novo', 'Vazio']);
    expect(nomes('comOpd', 'descending')).toEqual(['Club', 'Bank', 'Kafe', 'Novo', 'Vazio']);
    // rounds de sobra no mapa, mas poucos com OPK
    const bank = MAPAS_DE_TESTE[2]!;
    const quaseSem = { ...bank, porDuelo: { ...bank.porDuelo, opk: { ...bank.porDuelo.opk, geral: { w: 11, n: 11, valor: 1 } } } };
    expect([poucosRounds(quaseSem, 'winrate'), poucosRounds(quaseSem, 'comOpk'), poucosRounds(quaseSem, 'comOpd')]).toEqual([false, true, false]);
    expect(ordenarMapas([quaseSem, MAPAS_DE_TESTE[0]!], { id: 'comOpk', sentido: 'descending' }).map((m) => m.mapa)).toEqual(['Kafe', 'Bank']);
  });

  it('o OPK ao lado de cada winrate é o do mesmo lado', () => {
    expect(OPK_AO_LADO).toEqual({ atk: 'atkOpk', def: 'defOpk', winrate: 'opk' });
  });

  it('pelo nome e pelos scrims, todos entram na ordem', () => {
    expect(nomes('mapa', 'ascending')).toEqual(['Bank', 'Club', 'Kafe', 'Novo', 'Vazio']);
    expect(nomes('mapa', 'descending')).toEqual(['Vazio', 'Novo', 'Kafe', 'Club', 'Bank']);
    expect(nomes('scrims', 'descending')).toEqual(['Bank', 'Club', 'Kafe', 'Novo', 'Vazio']);
    expect(nomes('scrims', 'ascending')).toEqual(['Vazio', 'Novo', 'Bank', 'Club', 'Kafe']);
  });

  it('num lado, o mínimo é o de rounds daquele lado; sem nenhum scrim, não é "poucos"', () => {
    const curto = mapa('Curto', [2, 0, 0], MINIMO_DE_ROUNDS_DO_MAPA + 4);
    expect([poucosRounds(curto, 'winrate'), poucosRounds(curto, 'atk'), poucosRounds(curto, 'def')]).toEqual([false, true, true]);
    expect(poucosRounds(mapa('Vazio', [0, 0, 0], 0), 'winrate')).toBe(false);
  });

  it('com scrims ainda sem placar: sem round, o traço do lado fica depois de quem tem número; e a ordem por scrims é a do V/E/D da linha', () => {
    const semPlacar = { ...mapa('Labs', [0, 0, 0], 0), scrims: 1 };
    const ordem = (id: string, sentido: 'ascending' | 'descending') => ordenarMapas([semPlacar, ...MAPAS_DE_TESTE], { id, sentido }).map((m) => m.mapa);
    for (const sentido of ['ascending', 'descending'] as const) expect(ordem('atk', sentido).slice(-3)).toEqual(['Novo', 'Labs', 'Vazio']);
    expect(ordem('winrate', 'ascending').slice(-3)).toEqual(['Labs', 'Novo', 'Vazio']);
    const mais = { ...mapa('Villa', [3, 0, 0], 36), scrims: 9 };
    expect(ordenarMapas([mais, ...MAPAS_DE_TESTE], { id: 'scrims', sentido: 'descending' }).map((m) => m.mapa).indexOf('Villa')).toBe(3);
  });
});
