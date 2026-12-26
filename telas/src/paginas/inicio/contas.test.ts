/** A primeira tela não faz conta nova: cada número tem que sair igual ao dos painéis (os mesmos da planilha). */
import { describe, expect, it } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerPlanilha, painelHomepage, tabelaDeMapas } from '../../../../shared/painel/src/index.ts';
import { segundaDaSemana } from '../../../../shared/painel/src/valores.ts';
import { ordenarLinhas, proximoSentido } from '../../componentes/ordem';
import { paraAsContas, SEM_FILTRO, semEscolhaDeTime } from '../../nucleo/filtros';
import { mapasDeFora, soDoPool } from '../../nucleo/pool';
import { contasDoInicio, eixoDoGrafico, graficoPorDia, jogosDoInicio, MINIMO_DE_ROUNDS_DO_MAPA, moldeDoMeio, NA_TIRA, ranking, type MapaNaLista } from './contas';

const tudo = lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas);
// o que a tela recebe por padrão: só os mapas do pool
const dados = soDoPool(tudo);
const soma = (lista: readonly number[]) => lista.reduce((a, b) => a + b, 0);

describe('os números da primeira tela', () => {
  const filtros = [
    ['sem filtro', paraAsContas(SEM_FILTRO)],
    ['só o tier 1', paraAsContas({ ...SEM_FILTRO, tiers: [true, false, false] })],
    ['um adversário', paraAsContas({ ...SEM_FILTRO, porAdversario: true, adversarios: [dados.mapas[0]!.adversario] })],
    ['dois adversários', paraAsContas({ ...SEM_FILTRO, porAdversario: true, adversarios: [...new Set(dados.mapas.map((m) => m.adversario))].slice(0, 2) })],
    ['um período', paraAsContas({ ...SEM_FILTRO, inicio: '2031-01-08', fim: '2031-01-16' })],
  ] as const;

  it.each(filtros)('%s: totais, ataque, defesa e primeiros duelos saem do painel da Homepage', (_nome, filtro) => {
    const c = contasDoInicio(dados, filtro);
    // o painel da planilha, com a planilha inteira: ele mesmo deixa o Consulate de fora
    const painel = painelHomepage(tudo, filtro);
    expect(c.totais.total).toBeGreaterThan(0);
    expect(c.totais).toMatchObject({ vitorias: painel.totais.wins, empates: painel.totais.draws, derrotas: painel.totais.losses, total: painel.totais.total });
    expect(c.totais.winrate).toBeCloseTo(painel.totais.wins / painel.totais.total, 12);
    expect(c.atk.valor).toBeCloseTo(painel.lados.atkWin, 12);
    expect(c.def.valor).toBeCloseTo(painel.lados.defWin, 12);
    expect(c.duelos.w).toBe(soma(painel.mapas.map((m) => m.duelos.geral.opk)));
    expect(c.duelos.n - c.duelos.w).toBe(soma(painel.mapas.map((m) => m.duelos.geral.opd)));
    // a linha de tendência do winrate soma os mesmos mapas do número grande
    expect(soma(c.winrateNoTempo.map((s) => s.w))).toBe(c.totais.vitorias);
    expect(soma(c.winrateNoTempo.map((s) => s.n))).toBe(c.totais.total);
    // somando os pontos do gráfico, dá o total dos cartões (os mapas inventados têm todos data)
    expect(soma(c.noTempo.map((s) => s.atk.w))).toBe(c.atk.w);
    expect(soma(c.noTempo.map((s) => s.def.n))).toBe(c.def.n);
  });

  it.each(filtros)('%s: o winrate com OPK e com OPD é o dos mesmos rounds dos primeiros duelos', (_nome, filtro) => {
    const { porDuelo, duelos } = contasDoInicio(dados, filtro);
    // contado round a round, com as mesmas condições escritas à mão
    const nomes = (filtro.adversarios ?? []).map((n) => n.toLowerCase());
    const dia = (iso: string | null | undefined) => (iso ? Date.parse(iso) / 86_400_000 + 25_569 : null);
    const [de, ate] = [dia(filtro.inicio as string | null), dia(filtro.fim as string | null)];
    const entra = dados.rounds.filter(
      (r) =>
        (filtro.porAdversario ? nomes.includes(r.adversario.toLowerCase()) : r.tier !== null && Boolean(filtro.tiers?.[r.tier] ?? true)) &&
        (de === null || (r.dia ?? 0) >= de) &&
        (ate === null || (r.dia ?? 0) <= ate) &&
        r.situacao === 'normal' &&
        r.lado !== null,
    );
    const contar = (duelo: string, lado: string | null, mapa: string | null) => {
      const quais = entra.filter((r) => r.duelo === duelo && (lado === null || r.lado === lado) && (mapa === null || r.mapa === mapa));
      const w = quais.filter((r) => r.resultado === 'W').length;
      return { w, n: w + quais.filter((r) => r.resultado === 'L').length };
    };
    expect(porDuelo.opk.geral.n).toBeGreaterThan(0);
    for (const [duelo, taxas] of [['OPK', porDuelo.opk], ['OPD', porDuelo.opd]] as const) {
      expect(taxas.geral).toMatchObject(contar(duelo, null, null));
      expect(taxas.atk).toMatchObject(contar(duelo, 'atk', null));
      expect(taxas.def).toMatchObject(contar(duelo, 'def', null));
      expect(taxas.geral.valor).toBeCloseTo(taxas.geral.w / taxas.geral.n, 12);
      for (const m of porDuelo.mapas) expect(m[duelo === 'OPK' ? 'opk' : 'opd'].geral).toMatchObject(contar(duelo, null, m.mapa));
    }
    // o cartão "First duels won" conta também o round sem W nem L
    expect(porDuelo.opk.geral.n).toBeLessThanOrEqual(duelos.w);
    expect(porDuelo.opd.geral.n).toBeLessThanOrEqual(duelos.n - duelos.w);
    expect(soma(porDuelo.mapas.map((m) => m.opk.geral.n))).toBe(porDuelo.opk.geral.n);
  });

  describe('o gráfico no tempo', () => {
    const hoje = new Date(2031, 0, 20, 9);
    const do_ = (parte: Partial<typeof SEM_FILTRO>) => paraAsContas({ ...SEM_FILTRO, ...parte }, hoje);
    it.each([
      ['sem período', {}, false],
      ['7 dias', { periodo: '7' }, true],
      ['30 dias', { periodo: '30' }, true],
      ['datas de 6 semanas', { inicio: '2030-12-02', fim: '2031-01-13' }, true],
      ['datas de 6 semanas e 1 dia', { inicio: '2030-12-01', fim: '2031-01-13' }, false],
      ['só o começo, há 6 semanas', { inicio: '2030-12-09' }, true],
      ['só o começo, há mais de 6 semanas', { inicio: '2030-12-08' }, false],
    ] as const)('%s: por dia = %s', (_nome, parte, porDia) => {
      const c = contasDoInicio(dados, do_(parte), hoje);
      expect(c.porDia).toBe(porDia);
      const chaves = new Set(jogosDoInicio(dados, do_(parte), c.painel).map((j) => (porDia ? j.dia! : segundaDaSemana(j.dia!))));
      expect(c.winrateNoTempo.map((x) => x.dia)).toEqual([...chaves].sort((a, b) => a - b));
      expect(c.noTempo.map((x) => x.dia)).toEqual([...chaves].sort((a, b) => a - b));
      expect(soma(c.winrateNoTempo.map((x) => x.n))).toBe(c.totais.total);
      expect(soma(c.noTempo.map((x) => x.atk.n + x.def.n))).toBe(c.atk.n + c.def.n);
    });
    it('só o fim: conta do primeiro scrim', () => {
      const primeiro = Math.min(...dados.mapas.map((m) => m.dia!));
      expect(graficoPorDia(dados, { fim: primeiro + 42 }, hoje)).toBe(true);
      expect(graficoPorDia(dados, { fim: primeiro + 43 }, hoje)).toBe(false);
    });
  });

  it('a tira vai do mais antigo ao mais novo e acaba no último jogado', () => {
    const c = contasDoInicio(dados, paraAsContas(SEM_FILTRO));
    expect(c.tira).toHaveLength(NA_TIRA);
    expect(c.tira.map((j) => j.dia!)).toEqual([...c.tira.map((j) => j.dia!)].sort((a, b) => a - b));
    expect(c.tira.at(-1)!.dia).toBe(Math.max(...tabelaDeMapas(dados, paraAsContas(SEM_FILTRO)).map((j) => j.dia ?? 0)));
    expect(c.periodo).not.toBeNull();
    expect(c.periodo!.inicio).toBeLessThanOrEqual(c.periodo!.fim);
  });

});

const mapa = (nome: string, vitorias: number, derrotas: number, rounds: number): MapaNaLista => ({
  mapa: nome,
  vitorias,
  empates: 0,
  derrotas,
  scrims: vitorias + derrotas,
  winrate: vitorias + derrotas ? vitorias / (vitorias + derrotas) : 0,
  atk: { w: 0, n: rounds / 2, valor: 0.5 },
  def: { w: 0, n: rounds / 2, valor: 0.5 },
  rounds,
});

describe('o desenho do gráfico e do meio da Home', () => {
  it('o eixo fica entre 25% e 75% enquanto tudo cabe ali, e abre de 0 a 100% quando algo sai', () => {
    expect(eixoDoGrafico([0.25, null, 0.75]).faixa).toEqual([0.25, 0.75]);
    expect(eixoDoGrafico([]).faixa).toEqual([0.25, 0.75]);
    for (const fora of [0, 0.24, 0.76, 1]) expect(eixoDoGrafico([0.5, fora])).toEqual({ faixa: [0, 1], marcas: [0, 0.25, 0.5, 0.75, 1] });
  });
  it('com um goal ou nenhum o gráfico fica com a largura toda; sem o gráfico, goals e agenda lado a lado', () => {
    expect(moldeDoMeio({ tempo: true, poucos: false })).toBe('ttttttttgggg/aaaaaaaagggg');
    expect(moldeDoMeio({ tempo: true, poucos: true })).toBe('tttttttttttt/aaaaaaaagggg');
    expect(moldeDoMeio({ tempo: false, poucos: true })).toBe(moldeDoMeio({ tempo: false, poucos: false }));
  });
});

describe('mapa sem placar na planilha', () => {
  it('conta como scrim no winrate, e a barra tem o total certo para dizer a mesma porcentagem', () => {
    const alvo = dados.mapas.find((m) => m.resultado === 'L' && m.tier === 1)!;
    const sem = { ...dados, mapas: dados.mapas.map((m) => (m === alvo ? { ...m, resultado: null, atk: null, def: null } : m)) };
    const mapas = contasDoInicio(sem, paraAsContas(SEM_FILTRO)).mapas;
    const m = mapas.find((x) => x.mapa === alvo.mapa)!;
    expect(m.scrims).toBe(m.vitorias + m.empates + m.derrotas + 1);
    for (const x of mapas) expect(x.vitorias / x.scrims).toBeCloseTo(x.winrate, 12);
  });
});

describe('o que entra em ranking', () => {
  it('mapa com poucos rounds vai para o fim, mesmo com 100%', () => {
    const r = ranking([mapa('Novo', 1, 0, MINIMO_DE_ROUNDS_DO_MAPA - 1), mapa('Velho', 1, 3, 48)], 'geral');
    expect(r.map((x) => [x.mapa.mapa, x.poucos])).toEqual([
      ['Velho', false],
      ['Novo', true],
    ]);
  });

  it('no ataque conta o mínimo de rounds de ataque, e mapa sem round do lado fica fora', () => {
    const r = ranking([mapa('Curto', 2, 0, 20), mapa('Zero', 0, 0, 0)], 'atk');
    expect(r.map((x) => [x.mapa.mapa, x.poucos])).toEqual([['Curto', true]]);
  });
});

describe('com os mapas de fora do pool ligados', () => {
  const filtro = paraAsContas(SEM_FILTRO);
  it('o mapa entra nas tabelas e em todos os totais', () => {
    const [sem, com] = [contasDoInicio(dados, filtro), contasDoInicio(tudo, filtro)];
    const [mapa = ''] = mapasDeFora(tudo);
    const dele = painelHomepage(tudo, { ...filtro, mapas: [mapa] }).mapas[0]!;
    expect(dele.scrims).toBeGreaterThan(0);
    expect(sem.painel.mapas.map((m) => m.mapa)).not.toContain(mapa);
    expect(com.painel.mapas.map((m) => m.mapa)).toContain(mapa);
    expect(com.totais.total).toBe(sem.totais.total + dele.scrims);
    expect(com.totais.vitorias).toBe(sem.totais.vitorias + dele.wins);
    expect(com.atk.w).toBe(sem.atk.w + dele.atk.w);
    expect(com.duelos.w).toBe(sem.duelos.w + dele.duelos.geral.opk);
    expect(soma(com.winrateNoTempo.map((s) => s.n))).toBe(com.totais.total);
    expect(soma(com.noTempo.map((s) => s.def.n))).toBe(com.def.n);
  });
});

describe('o que o pé diz que ficou de fora', () => {
  it.each([
    ['sem filtro', SEM_FILTRO],
    ['só o tier 2', { ...SEM_FILTRO, tiers: [false, true, false] as const }],
    ['um período', { ...SEM_FILTRO, inicio: '2031-01-08', fim: '2031-01-16' }],
  ] as const)('%s: a tabela da Homepage = os números + os de fora', (_nome, f) => {
    const filtro = paraAsContas(f);
    const c = contasDoInicio(dados, filtro);
    const fora = c.naoContados.semTier + c.naoContados.semPlacar + c.naoContados.semMapa;
    // sem escolha de tier, a tabela tem também o scrim ainda sem tier
    const tabela = tabelaDeMapas(dados, semEscolhaDeTime(f) ? { inicio: filtro.inicio, fim: filtro.fim } : filtro);
    expect(tabela.length).toBe(c.totais.total + fora);
  });
});

describe('ordenar a tabela pelo título', () => {
  it('número começa do maior, texto de A a Z, e o segundo toque inverte', () => {
    expect(proximoSentido(null, 'w', false)).toBe('descending');
    expect(proximoSentido(null, 'mapa', true)).toBe('ascending');
    expect(proximoSentido({ id: 'w', sentido: 'descending' }, 'w', false)).toBe('ascending');
    expect(ordenarLinhas([2, 10, 1], (x) => x, 'descending')).toEqual([10, 2, 1]);
    expect(ordenarLinhas(['b', 'a'], (x) => x, 'ascending')).toEqual(['a', 'b']);
  });
});
