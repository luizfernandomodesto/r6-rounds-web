/** O card de um scrim: de que time é cada número e cada ban, e o que sai escrito na imagem. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { inventar } from '../../../../ferramentas/inventar';
import { lerDia, lerPlanilha, type MapaJogado } from '../../../../shared/painel/src/index.ts';
import { diaPorExtenso, montarCard } from './card';
import { logoDoOperador } from '../../componentes/operadores';
import { COLUNA, desenharCard, type Estilo, type Imagens, LARGURA, LARGURA_DO_NOME, type PalavrasDoCard } from './desenho';
import { scrimsDaLista } from './vods';

const lista = scrimsDaLista(lerPlanilha(inventar({ mapas: 60, semente: 11, estranhezas: true }).tabelas));
const jogo: MapaJogado = {
  ...lista[0]!,
  adversario: 'Capivaras',
  atk: { nos: 5, eles: 1 },
  def: { nos: 2, eles: 4 },
  resultado: 'W',
  bansAtk: { nossos: ['mir', 'smo', 'vig'], deles: ['ace', 'the', 'mav'] },
  bansDef: { nossos: ['iq', 'nom', 'buc'], deles: ['kai', '-', ''] },
};
const card = (parte: Partial<MapaJogado> = {}, nome = 'Capivaras Reais') => montarCard({ ...jogo, ...parte }, nome, new Map());

describe('de quem é cada coisa', () => {
  it('o ataque de cada time é o dele: o do adversário é a nossa metade de defesa', () => {
    const { nos, eles } = card();
    expect([nos.total, nos.atk.rounds, nos.def.rounds]).toEqual([7, 5, 2]);
    expect([eles.total, eles.atk.rounds, eles.def.rounds]).toEqual([5, 4, 1]);
    expect([nos.atk.bans, nos.def.bans]).toEqual([['mir', 'smo', 'vig'], ['iq', 'nom', 'buc']]);
    expect([eles.atk.bans, eles.def.bans]).toEqual([['kai', '-', ''], ['ace', 'the', 'mav']]);
  });

  it('em todo scrim inventado, ataque e defesa de cada time somam o total dele', () => {
    for (const j of lista.filter((x) => x.atk && x.def)) {
      const { nos, eles } = montarCard(j, 'X', new Map());
      for (const time of [nos, eles]) expect(time.atk.rounds! + time.def.rounds!).toBe(time.total);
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
    expect([nos.total, nos.atk.rounds, nos.def.rounds]).toEqual([null, 5, null]);
    expect([eles.total, eles.atk.rounds, eles.def.rounds]).toEqual([null, null, 1]);
  });

  it('a logo enviada para o fundo escuro ganha, e o nome é o que veio de fora', () => {
    const { eles } = montarCard(jogo, 'Capivaras Reais', new Map([['capivaras', { claro: 'data:claro', escuro: 'data:escuro' }]]));
    expect([eles.logo, eles.nome]).toEqual(['data:escuro', 'Capivaras Reais']);
  });
});

it('a data por extenso nas duas línguas, sem andar um dia por causa do fuso', () => {
  const dia = lerDia('03/01/31')!;
  expect([diaPorExtenso(dia, 'en'), diaPorExtenso(dia, 'pt')]).toEqual(['March 1, 2031', '1 de março de 2031']);
});

const PALAVRAS: PalavrasDoCard = { data: 'January 5, 2031', mapa: 'Bank', bans: 'Bans', ataque: 'Attack', defesa: 'Defense', letras: { W: 'W', L: 'L', T: 'D' } };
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
  const tracejadas: number[][] = [];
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
    lineTo: (x: number) => cantos.push(x),
    moveTo: (x: number) => (cantos = [x]),
    closePath: () => cantos.length === 3 && setas.push(cantos),
    setLineDash: (x: number[]) => x.length && tracejadas.push(x),
  };
  const tamanho = () => Number(/(\d+)px/.exec(c.font)![1]);
  const nada = ['arc', 'arcTo', 'fill', 'fillRect', 'stroke', 'save', 'restore', 'translate', 'scale'];
  const tela = { width: 0, height: 0, getContext: () => Object.assign(c, Object.fromEntries(nada.map((n) => [n, () => undefined]))) };
  desenharCard(tela as unknown as HTMLCanvasElement, qual, palavras, imagens, ESTILO);
  return { escritas, tracejadas, figuras, setas, tela, achar: (texto: string) => escritas.filter((e) => e.texto === texto) };
}

describe('o que sai na imagem', () => {
  beforeAll(() => void vi.stubGlobal('Path2D', class {}));
  afterAll(() => void vi.unstubAllGlobals());

  it('a data, os times, o placar, o mapa e os bans, e nada de botão', () => {
    const { escritas, tela } = desenhar();
    const textos = escritas.map((e) => e.texto);
    for (const x of ['January 5, 2031', '100 Thieves', 'Capivaras Reais', ':', '7', '5', 'Bank', 'W', 'L', 'Bans', 'Attack', 'Defense']) expect(textos, x).toContain(x);
    expect(textos.join(' ')).not.toMatch(/Bo1|Watch|Copy/);
    expect(tela.width).toBe(LARGURA * 2);
  });

  it('dos dois lados, o ataque é laranja e fica em cima da defesa, que é azul', () => {
    const { escritas, achar } = desenhar();
    expect([achar('Attack')[0]!.cor, achar('Defense')[0]!.cor]).toEqual(['atk-t', 'def-t']);
    expect(achar('Attack')[0]!.y).toBeLessThan(achar('Defense')[0]!.y);
    for (const [lado, ataque, defesa] of [['esquerda', '5', '2'], ['direita', '4', '1']] as const) {
      const dele = escritas.filter((e) => e.x < LARGURA / 2 === (lado === 'esquerda') && /^\d$/.test(e.texto));
      const a = dele.find((e) => e.cor === 'atk-t')!;
      const d = dele.find((e) => e.cor === 'def-t')!;
      expect([a.texto, d.texto], lado).toEqual([ataque, defesa]);
      expect(a.y, lado).toBeLessThan(d.y);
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

  it('cada ban no lado do time e na linha da metade dele, com a logo quando ela vem', () => {
    const { achar } = desenhar();
    const linha = { atk: achar('Attack')[0]!.y, def: achar('Defense')[0]!.y };
    for (const [sigla, lado, metade] of [['MI', 'nos', 'atk'], ['IQ', 'nos', 'def'], ['KA', 'eles', 'atk'], ['AC', 'eles', 'def']] as const) {
      const [ban] = achar(sigla);
      expect(ban!.x < LARGURA / 2 ? 'nos' : 'eles', sigla).toBe(lado);
      expect(Math.abs(ban!.y - linha[metade]), sigla).toBeLessThan(10);
    }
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

  it('sem nenhuma imagem saem as iniciais e as siglas, e a vaga vazia fica marcada', () => {
    const { achar, tracejadas } = desenhar();
    expect([achar('1T'), achar('CR'), achar('MI'), achar('AC')].map((x) => x.length)).toEqual([1, 1, 1, 1]);
    expect(tracejadas).toHaveLength(1);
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
      expect(LARGURA_DO_NOME / 2).toBeLessThan(COLUNA);
    }
  });

  it('sem placar, sem mapa e sem ban nenhum, o card sai assim mesmo', () => {
    const vazio = { nossos: ['', '', ''], deles: ['', '', ''] };
    const { achar, tracejadas } = desenhar(card({ atk: null, def: null, resultado: null, bansAtk: vazio, bansDef: vazio }), { ...PALAVRAS, mapa: 'No map name' });
    expect(achar('-')).toHaveLength(8);
    expect(achar('W').length + achar('L').length).toBe(0);
    expect(tracejadas).toHaveLength(12);
  });
});
