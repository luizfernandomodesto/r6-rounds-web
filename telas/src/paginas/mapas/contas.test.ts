/**
 * A tela de um mapa: que mapa ela abre, e se o melhor e o pior bomb, os jogadores e a tira de treinos saem iguais à
 * contagem feita de novo, à mão, direto nas tabelas inventadas.
 */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerPlanilha, painelHomepage, type FiltroBase } from '../../../../shared/painel/src/index.ts';
import { contasDoMapa, listaDeMapas, mapaEscolhido, MINIMO_DE_ROUNDS_DO_BOMB, NA_TIRA } from './contas';

const remessa = inventar({ mapas: 60, semente: 11 });
const dados = lerPlanilha(remessa.tabelas);
const nomes = dados.jogadores.map((j) => j.nome);
const MAPAS = listaDeMapas(dados);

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
      expect(contasDoMapa(dados, filtro, mapa).linha).toEqual(painelHomepage(dados, { ...filtro, mapas: [mapa] }).mapas[0]);
    }
  });

  it('o melhor e o pior bomb de cada lado são os de maior e menor parte ganha, entre os que têm o mínimo de rounds', () => {
    let comDestaque = 0;
    for (const mapa of MAPAS) {
      const c = contasDoMapa(dados, filtro, mapa);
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
        expect(melhor!.linha.winPct).toBeCloseTo(Math.max(...partes), 10);
        if (candidatos.length === 1) expect(pior).toBeNull();
        else expect(pior!.linha.winPct).toBeCloseTo(Math.min(...partes), 10);
        for (const x of [melhor!, ...(pior ? [pior] : [])]) {
          expect(x.lado).toBe(lado);
          const conta = porBomb.get(`${x.lado}|${x.linha.bomb}`)!;
          // um quadradinho por round
          expect(x.resultados).toHaveLength(conta.w + conta.l);
          expect(x.resultados.filter((r) => r === 'W')).toHaveLength(conta.w);
        }
      }
    }
    expect(comDestaque).toBeGreaterThan(0);
  });

  it('os jogadores do mapa saem da contagem na tabela, do melhor K/D para o pior', () => {
    for (const mapa of MAPAS) {
      const c = contasDoMapa(dados, filtro, mapa);
      const doMapa = linhas.filter((l) => l[C.mapa] === mapa && entra(l[C.tier]!, l[C.data]!));
      if (!c.jogadores.length) continue;
      expect([mapa, c.roundsComKills]).toEqual([mapa, doMapa.length]);
      for (const j of c.jogadores) {
        const kills = doMapa.reduce((s, l) => s + Number(l[coluna(`${nomes[j.indice]}\nKills`)]), 0);
        const mortes = doMapa.filter((l) => l[coluna(`${nomes[j.indice]}\nDied`)] === '1').length;
        expect([mapa, j.nome, j.kills, j.mortes]).toEqual([mapa, nomes[j.indice], kills, mortes]);
      }
      expect(c.jogadores).toHaveLength(nomes.length);
      expect(c.jogadores.map((j) => j.kd)).toEqual(c.jogadores.map((j) => j.kd).toSorted((a, b) => b - a));
    }
  });

  it('o winrate com OPK e com OPD conta só os rounds deste mapa, em cada lado', () => {
    let comRounds = 0;
    for (const mapa of MAPAS) {
      const { porDuelo } = contasDoMapa(dados, filtro, mapa);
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

  it('a tira são os últimos treinos do mapa, do mais antigo para o mais novo', () => {
    for (const mapa of MAPAS) {
      const c = contasDoMapa(dados, filtro, mapa);
      const dias = [...new Set(linhas.filter((l) => l[C.mapa] === mapa && entra(l[C.tier]!, l[C.data]!)).map((l) => numeroDoDia(l[C.data]!)))].sort((a, b) => a - b);
      expect([mapa, c.tira.map((j) => j.dia)]).toEqual([mapa, dias.slice(-NA_TIRA)]);
    }
  });
});
