/** O card de um scrim: de que time é cada número e cada ban, e o que sai escrito na imagem. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { type Lado, lerDia, lerPlanilha, type MapaJogado, roundsDeCadaMapa } from '../../../../shared/painel/src/index.ts';
import { diaPorExtenso, ladoDoComeco, montarCard } from './card';
import { logoDoOperador } from '../../componentes/operadores';
import { COLUNA, desenharCard, type Estilo, FAIXA, type Imagens, LARGURA, LARGURA_DO_NOME, type PalavrasDoCard } from './desenho';
import { scrimsDaLista } from './vods';

const dados = lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas);
const lista = scrimsDaLista(dados);
const jogo: MapaJogado = {
  ...lista[0]!,
  adversario: 'Capivaras',
  atk: { nos: 5, eles: 1 },
  def: { nos: 2, eles: 4 },
  resultado: 'W',
  bansAtk: { nossos: ['mir', 'smo', 'vig'], deles: ['ace', 'the', 'mav'] },
  bansDef: { nossos: ['iq', 'nom', 'buc'], deles: ['kai', '-', ''] },
};
const card = (parte: Partial<MapaJogado> = {}, nome = 'Capivaras Reais', comecou: Lado | null = 'atk') => montarCard({ ...jogo, ...parte }, comecou, nome, new Map());

describe('de quem é cada coisa', () => {
  it('o ataque de cada time é o dele: o do adversário é a nossa metade de defesa', () => {
    const { nos, eles } = card();
    expect([nos.total, nos.atk, nos.def]).toEqual([7, 5, 2]);
    expect([eles.total, eles.atk, eles.def]).toEqual([5, 4, 1]);
  });

  it('os bans na ordem do jogo: a metade em que cada time começou vem antes, e dentro dela a ordem em que saíram', () => {
    const nossos = { atk: { lado: 'atk', bans: ['mir', 'smo', 'vig'] }, def: { lado: 'def', bans: ['iq', 'nom', 'buc'] } };
    // a vaga vazia e a de quem não baniu ficam de fora
    const deles = { atk: { lado: 'atk', bans: ['kai'] }, def: { lado: 'def', bans: ['ace', 'the', 'mav'] } };
    const comecando = (lado: Lado | null) => {
      const { nos, eles } = card({}, 'X', lado);
      return [nos.comecou, nos.bans, eles.comecou, eles.bans];
    };
    expect(comecando('atk')).toEqual(['atk', [nossos.atk, nossos.def], 'def', [deles.def, deles.atk]]);
    expect(comecando('def')).toEqual(['def', [nossos.def, nossos.atk], 'atk', [deles.atk, deles.def]]);
    // sem saber: nenhum selo, e ataque antes de defesa nos dois
    expect(comecando(null)).toEqual([null, [nossos.atk, nossos.def], null, [deles.atk, deles.def]]);
    expect(card({ bansAtk: { nossos: ['?', '', 'mir'], deles: [] } }).nos.bans[0].bans).toEqual(['?', 'mir']);
  });

  it('em todo scrim inventado, ataque e defesa de cada time somam o total dele', () => {
    for (const j of lista.filter((x) => x.atk && x.def)) {
      const { nos, eles } = montarCard(j, ladoDoComeco(dados, j), 'X', new Map());
      for (const time of [nos, eles]) expect(time.atk! + time.def!).toBe(time.total);
    }
  });

  it('o resultado de um é o contrário do outro, e o empate é dos dois', () => {
    const letras = (resultado: MapaJogado['resultado']) => {
      const { nos, eles } = card({ resultado });
      return [nos.resultado, eles.resultado];
    };
    expect(letras('W')).toEqual(['W', 'L']);
    expect(letras('L')).toEqual(['L', 'W']);
    expect(letras('T')).toEqual(['T', 'T']);
    expect(letras(null)).toEqual([null, null]);
  });

  it('sem uma das metades não inventa o total', () => {
    const { nos, eles } = card({ def: null, resultado: null });
    expect([nos.total, nos.atk, nos.def]).toEqual([null, 5, null]);
    expect([eles.total, eles.atk, eles.def]).toEqual([null, null, 1]);
  });

  it('a logo enviada para o fundo escuro ganha, e o nome é o que veio de fora', () => {
    const { eles } = montarCard(jogo, null, 'Capivaras Reais', new Map([['capivaras', { claro: 'data:claro', escuro: 'data:escuro' }]]));
    expect([eles.logo, eles.nome]).toEqual(['data:escuro', 'Capivaras Reais']);
  });
});

describe('o lado em que o time começou', () => {
  const porMapa = roundsDeCadaMapa(dados);
  const i = dados.mapas.findIndex((m, n) => m.dia !== null && porMapa[n]!.length === 12);
  const alvo = dados.mapas[i]!;
  const primeiro = dados.rounds[porMapa[i]![0]!]!.lado!;
  const comRounds = (mudar: (r: (typeof dados.rounds)[number]) => Partial<(typeof dados.rounds)[number]> | null) => {
    const dele = new Set(porMapa[i]);
    return { ...dados, rounds: dados.rounds.flatMap((r, n) => (dele.has(n) ? (mudar(r) ? [{ ...r, ...mudar(r) }] : []) : [r])) };
  };

  it('é o do round 1 de cada scrim, e há dos dois', () => {
    const achados = dados.mapas.map((m) => ladoDoComeco(dados, m));
    dados.mapas.forEach((_, n) => expect(achados[n]).toBe(dados.rounds.find((r, k) => porMapa[n]!.includes(k) && r.numero === 1)?.lado ?? null));
    expect(new Set(achados.filter(Boolean))).toEqual(new Set(['atk', 'def']));
  });

  it('o round 1 sem lado não atrapalha: os outros dos bans dizem', () => {
    expect(ladoDoComeco(comRounds((r) => (r.numero === 1 ? { lado: null } : {})), alvo)).toBe(primeiro);
  });

  it('sem os primeiros rounds, ou com eles discordando, não chuta', () => {
    expect(ladoDoComeco(comRounds(() => null), alvo)).toBeNull();
    expect(ladoDoComeco(comRounds((r) => (r.numero! <= 3 ? null : {})), alvo)).toBeNull();
    expect(ladoDoComeco(comRounds(() => ({ lado: null })), alvo)).toBeNull();
    expect(ladoDoComeco(comRounds((r) => (r.numero === 2 ? { lado: primeiro === 'atk' ? 'def' : 'atk' } : {})), alvo)).toBeNull();
  });

  it('o mesmo mapa duas vezes no dia: cada um com o seu, e com os rounds de um só não dá para saber de qual são', () => {
    const outro = { ...alvo, linha: 9001 };
    const mapas = [outro, ...dados.mapas];
    expect([alvo, outro].map((m) => ladoDoComeco({ ...dados, mapas }, m))).toEqual([null, null]);
    const contrario = primeiro === 'atk' ? 'def' : 'atk';
    const rounds = [...dados.rounds, ...porMapa[i]!.map((k) => dados.rounds[k]!).map((r) => ({ ...r, lado: r.lado === 'atk' ? ('def' as const) : ('atk' as const) }))];
    expect([alvo, outro].map((m) => ladoDoComeco({ ...dados, mapas, rounds }, m))).toEqual([primeiro, contrario]);
    // e com rounds de dois e um scrim só na lista, também não
    expect(ladoDoComeco({ ...dados, rounds }, alvo)).toBeNull();
  });
});

it('a data por extenso nas duas línguas, sem andar um dia por causa do fuso', () => {
  const dia = lerDia('03/01/31')!;
  expect([diaPorExtenso(dia, 'en'), diaPorExtenso(dia, 'pt')]).toEqual(['March 1, 2031', '1 de março de 2031']);
});

const PALAVRAS: PalavrasDoCard = { data: 'January 5, 2031', mapa: 'Bank', bans: 'Bans', comecou: { atk: 'Started ATK', def: 'Started DEF' }, letras: { W: 'W', L: 'L', T: 'D' } };
/** Cada cor é o próprio nome, para se ver de que cor saiu cada coisa. */
const ESTILO: Estilo = { cores: new Proxy({}, { get: (_, nome) => nome }) as Estilo['cores'], txt: 'Texto', num: 'Numero' };

interface Escrita {
  texto: string;
  x: number;
  y: number;
  cor: string;
  tamanho: number;
}

/** Um canvas que só anota o que foi desenhado: cada letra tem 0,55 do tamanho dela. */
function desenhar(qual = card(), palavras = PALAVRAS, imagens: Imagens = new Map()) {
  const escritas: Escrita[] = [];
  /** O meio de cada barrinha de troca de lado: é a única caixa de 2 de largura. */
  const trocas: { x: number; y: number }[] = [];
  const figuras: [number, number, number, number][] = [];
  /** Os cantos do desenho em curso, e os triângulos fechados: só a seta é um. */
  let cantos: number[] = [];
  const setas: number[][] = [];
  const c = {
    font: '',
    fillStyle: '',
    fillText(texto: string, x: number, y: number) {
      escritas.push({ texto, x, y, cor: this.fillStyle, tamanho: tamanho() });
    },
    measureText: (texto: string) => ({ width: [...texto].length * tamanho() * 0.55, actualBoundingBoxAscent: tamanho() * 0.7 }),
    drawImage: (_: unknown, ...onde: [number, number, number, number]) => figuras.push(onde),
    beginPath: () => (cantos = []),
    arcTo: (x1: number, y1: number, x2: number, y2: number, canto: number) => canto === 1 && x1 === x2 && y2 > y1 && trocas.push({ x: x1 - 1, y: (y1 + y2) / 2 }),
    lineTo: (x: number) => cantos.push(x),
    moveTo: (x: number) => (cantos = [x]),
    closePath: () => cantos.length === 3 && setas.push(cantos),
  };
  const tamanho = () => Number(/(\d+)px/.exec(c.font)![1]);
  const nada = ['arc', 'fill', 'fillRect', 'stroke', 'save', 'restore', 'translate', 'scale'];
  const tela = { width: 0, height: 0, getContext: () => Object.assign(c, Object.fromEntries(nada.map((n) => [n, () => undefined]))) };
  desenharCard(tela as unknown as HTMLCanvasElement, qual, palavras, imagens, ESTILO);
  return { escritas, trocas, figuras, setas, tela, achar: (texto: string) => escritas.filter((e) => e.texto === texto) };
}

describe('o que sai na imagem', () => {
  beforeAll(() => void vi.stubGlobal('Path2D', class {}));
  afterAll(() => void vi.unstubAllGlobals());

  it('a data, os times, o placar, o mapa e os bans, e nada de botão', () => {
    const { escritas, tela } = desenhar();
    const textos = escritas.map((e) => e.texto);
    for (const x of ['January 5, 2031', '100 Thieves', 'Capivaras Reais', ':', '7', '5', 'Bank', 'W', 'L', 'Bans', 'Started ATK', 'Started DEF']) expect(textos, x).toContain(x);
    expect(textos.join(' ')).not.toMatch(/Bo1|Watch|Copy/);
    expect(tela.width).toBe(LARGURA * 2);
  });

  it('nas parciais, o lado em que cada time começou fica em cima; o ataque é laranja e a defesa, azul', () => {
    for (const [comecou, nossoDeCima, deleDeCima] of [['atk', 'atk-t', 'def-t'], ['def', 'def-t', 'atk-t'], [null, 'atk-t', 'atk-t']] as const) {
      const { escritas } = desenhar(card({}, undefined, comecou));
      for (const [lado, ataque, defesa, deCima] of [['esquerda', '5', '2', nossoDeCima], ['direita', '4', '1', deleDeCima]] as const) {
        const dele = escritas.filter((e) => e.x < LARGURA / 2 === (lado === 'esquerda') && /^\d$/.test(e.texto) && /^(atk|def)-t$/.test(e.cor)).sort((a, b) => a.y - b.y);
        expect(dele[0]!.cor, `${comecou} ${lado}`).toBe(deCima);
        expect(Object.fromEntries(dele.map((e) => [e.cor, e.texto]))).toEqual({ 'atk-t': ataque, 'def-t': defesa });
      }
    }
  });

  it('cada coisa do lado do time dela, e a seta aponta para quem ganhou', () => {
    const lados = (d: ReturnType<typeof desenhar>, texto: string) => d.achar(texto).filter((e) => !/^(atk|def)-t$/.test(e.cor)).map((e) => (e.x < LARGURA / 2 ? 'nos' : 'eles'));
    const ganhamos = desenhar();
    for (const x of ['7', 'W', '1T', '100 Thieves']) expect(new Set(lados(ganhamos, x)), x).toEqual(new Set(['nos']));
    for (const x of ['5', 'L', 'CR', 'Capivaras Reais']) expect(new Set(lados(ganhamos, x)), x).toEqual(new Set(['eles']));
    expect([lados(ganhamos, '7'), lados(ganhamos, '5')].map((x) => x.length)).toEqual([2, 2]);
    const seta = ({ setas }: ReturnType<typeof desenhar>) => setas.map(([ponta, base]) => (ponta! < base! && base! < LARGURA / 2 ? 'nos' : ponta! > base! && base! > LARGURA / 2 ? 'eles' : 'errada'));
    expect(seta(ganhamos)).toEqual(['nos']);
    expect(seta(desenhar(card({ resultado: 'L' })))).toEqual(['eles']);
    expect(seta(desenhar(card({ resultado: 'T' })))).toEqual([]);
  });

  const SIGLAS = { nosAtk: ['MI', 'SM', 'VI'], nosDef: ['IQ', 'NO', 'BU'], elesAtk: ['KA'], elesDef: ['AC', 'TH', 'MA'] };
  const nossasEDeles = (comecou: Lado | null) =>
    comecou === 'def'
      ? [[...SIGLAS.nosDef, ...SIGLAS.nosAtk], [...SIGLAS.elesAtk, ...SIGLAS.elesDef]]
      : [[...SIGLAS.nosAtk, ...SIGLAS.nosDef], comecou ? [...SIGLAS.elesDef, ...SIGLAS.elesAtk] : [...SIGLAS.elesAtk, ...SIGLAS.elesDef]];

  it('os bans dos dois times numa linha só, na ordem do jogo, com a barrinha entre os tempos', () => {
    for (const comecou of ['atk', 'def', null] as const) {
      const { escritas, trocas, achar } = desenhar(card({}, undefined, comecou));
      const y = achar('MI')[0]!.y;
      const linha = escritas.filter((e) => /^[A-Z]{2}$/.test(e.texto) && Math.abs(e.y - y) < 1).sort((a, b) => a.x - b.x);
      const [nossas, deles] = nossasEDeles(comecou) as [string[], string[]];
      expect(linha.map((e) => e.texto), `${comecou}`).toEqual([...nossas, ...deles]);
      expect(linha.filter((e) => e.x < LARGURA / 2)).toHaveLength(6);
      // uma barrinha por time, entre o último ban de um tempo e o primeiro do outro
      expect(trocas).toHaveLength(2);
      const meio = comecou === 'atk' ? 3 : 1;
      for (const [troca, antes, depois] of [[trocas[0]!, linha[2]!, linha[3]!], [trocas[1]!, linha[5 + meio]!, linha[6 + meio]!]] as const) {
        expect(troca.x).toBeGreaterThan(antes.x);
        expect(troca.x).toBeLessThan(depois.x);
      }
      // os seis cabem no quadro, longe do "Bans" do meio
      const { ban } = FAIXA;
      const titulo = achar('Bans')[0]!;
      const metade = ([...titulo.texto].length * titulo.tamanho * 0.55) / 2;
      expect(linha[0]!.x - ban / 2).toBeGreaterThanOrEqual(24 + 16);
      expect(linha[5]!.x + ban / 2 + 8).toBeLessThanOrEqual(titulo.x - metade);
    }
  });

  it('o selo de cada time com a cor do lado em que ele começou; sem saber, nenhum', () => {
    const selos = (comecou: Lado | null) => desenhar(card({}, undefined, comecou)).escritas.filter((e) => e.texto.startsWith('Started')).map((e) => [e.x < LARGURA / 2 ? 'nos' : 'eles', e.texto, e.cor]);
    expect(selos('atk')).toEqual([['nos', 'Started ATK', 'atk-t'], ['eles', 'Started DEF', 'def-t']]);
    expect(selos('def')).toEqual([['nos', 'Started DEF', 'def-t'], ['eles', 'Started ATK', 'atk-t']]);
    expect(selos(null)).toEqual([]);
    // embaixo do nome do time e em cima das parciais, na mesma altura nos dois, também quando um nome tem mais linhas
    for (const nome of ['X', 'Associação Dos Tucanos Azuis Do Cerrado Brasileiro']) {
      const { escritas, achar } = desenhar(card({}, nome));
      const [um, outro] = [achar('Started ATK')[0]!, achar('Started DEF')[0]!];
      expect(um.y).toBe(outro.y);
      const nomes = escritas.filter((e) => e.texto === '100 Thieves' || (e.texto.length > 2 && nome.includes(e.texto)));
      for (const e of nomes) expect(e.y).toBeLessThan(um.y - 14);
      for (const e of escritas.filter((x) => /^\d$/.test(x.texto) && /^(atk|def)-t$/.test(x.cor))) expect(e.y).toBeGreaterThan(um.y + 14);
    }
  });

  it('com menos bans não há buraco: a distância é a mesma, e um tempo sem ban nenhum não deixa a barrinha', () => {
    const { achar, trocas } = desenhar(card({ bansAtk: { nossos: ['mir', '', 'vig'], deles: ['', '-', ''] } }));
    const { ban, entre } = FAIXA;
    expect(achar('VI')[0]!.x - achar('MI')[0]!.x).toBeCloseTo(ban + entre);
    expect(trocas.map((t) => t.x < LARGURA / 2)).toEqual([true]);
    // sobrou um ban do adversário, no meio da coluna dele
    expect(achar('KA')[0]!.x).toBeCloseTo(LARGURA - COLUNA);
  });

  it('a logo do operador entra no lugar da sigla', () => {
    const imagem = { width: 96, height: 96 } as unknown as HTMLImageElement;
    const comLogo = desenhar(card(), PALAVRAS, new Map([[logoDoOperador('mir', 'def')!, imagem], [logoDoOperador('ace', 'atk')!, imagem]]));
    expect(comLogo.figuras.map(([x]) => x < LARGURA / 2)).toEqual([true, false]);
    expect([comLogo.achar('MI'), comLogo.achar('AC')]).toEqual([[], []]);
  });

  it('W é verde, L é vermelho e empate é cinza', () => {
    const { achar } = desenhar();
    expect([achar('W')[0]!.cor, achar('L')[0]!.cor]).toEqual(['bom-t', 'ruim-t']);
    expect(desenhar(card({ resultado: 'T' })).achar('D').map((e) => e.cor)).toEqual(['tinta-2', 'tinta-2']);
  });

  it('sem nenhuma imagem saem as iniciais e as siglas', () => {
    const { achar } = desenhar();
    expect([achar('1T'), achar('CR'), achar('MI'), achar('AC')].map((x) => x.length)).toEqual([1, 1, 1, 1]);
  });

  it('a logo cabe inteira no quadro, sem esticar', () => {
    const logo = { width: 144, height: 42 } as unknown as HTMLImageElement;
    const { figuras } = desenhar(card(), PALAVRAS, new Map([[card().eles.logo, logo]]));
    expect(figuras).toHaveLength(1);
    const [, , largura, altura] = figuras[0]!;
    expect(largura).toBeCloseTo(80);
    expect(largura / altura).toBeCloseTo(144 / 42);
  });

  it('o nome comprido sai inteiro, em mais linhas e com letra menor, sem passar da coluna dele', () => {
    for (const nome of ['Associação Dos Tucanos Azuis Do Cerrado', 'Otorrinolaringologistasdocerradobrasilei', 'W'.repeat(90)]) {
      const { escritas } = desenhar(card({}, nome));
      const dele = escritas.filter((e) => e.x > LARGURA / 2 && e.texto.length > 2 && nome.replaceAll(' ', '').includes(e.texto.replaceAll(' ', '')));
      expect(dele.map((e) => e.texto).join('').replaceAll(' ', '')).toBe(nome.replaceAll(' ', ''));
      for (const e of dele) expect([...e.texto].length * e.tamanho * 0.55).toBeLessThanOrEqual(LARGURA_DO_NOME);
    }
    expect(LARGURA_DO_NOME / 2).toBeLessThan(COLUNA);
  });

  it('sem placar, sem mapa e sem ban nenhum, o card sai assim mesmo', () => {
    const vazio = { nossos: ['', '', ''], deles: ['', '', ''] };
    const { achar, trocas } = desenhar(card({ atk: null, def: null, resultado: null, bansAtk: vazio, bansDef: vazio }), { ...PALAVRAS, mapa: 'No map name' });
    expect(achar('-')).toHaveLength(10);
    expect(achar('W').length + achar('L').length).toBe(0);
    expect(trocas).toEqual([]);
  });
});
