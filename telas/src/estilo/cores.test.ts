/** As cores dos dois temas: os mesmos nomes, contraste para ler e nenhuma cor solta fora de tokens.css. */
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COR_DA_BARRA } from '../nucleo/tema';

const ler = (arquivo: string) => readFileSync(new URL(arquivo, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const regras = (css: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ seletor: m[1]!.trim().replace(/\s+/g, ' '), partes: m[2]!.split(';').map((x) => x.trim()).filter(Boolean) }));

type Tokens = Record<string, string>;
const TOKENS = regras(ler('./tokens.css'));
const tokensDe = (seletor: string): Tokens => {
  const lista = TOKENS.filter((r) => r.seletor === seletor).flatMap((r) => r.partes.filter((x) => x.startsWith('--')));
  return Object.fromEntries(lista.map((x) => [x.slice(2, x.indexOf(':')), x.slice(x.indexOf(':') + 1).trim()]));
};
const CLARO = tokensDe(':root');
const SO_ESCURO = tokensDe(":root[data-tema='escuro'], .sempre-escuro");
const ESCURO: Tokens = { ...CLARO, ...SO_ESCURO };
/** No menu da conta, na lista de escolher, na folha do celular e nas janelas. */
const POR_CIMA: Tokens = { ...ESCURO, ...tokensDe("[data-tema='escuro'] :is(.conta-menu, .balao, .folha, .janela)") };

const COR = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)/gi;
/** Todo jeito de escrever uma cor à mão, para achar as soltas: código, função e nome (os do CSS e os do navegador). */
const NOMES_DE_COR = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse chocolate coral
  cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgr[ae]y darkgreen darkkhaki darkmagenta darkolivegreen darkorange darkorchid
  darkred darksalmon darkseagreen darkslateblue darkslategr[ae]y darkturquoise darkviolet deeppink deepskyblue dimgr[ae]y dodgerblue firebrick
  floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gr[ae]y green greenyellow honeydew hotpink indianred indigo ivory khaki lavender
  lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgr[ae]y lightgreen lightpink lightsalmon lightseagreen
  lightskyblue lightslategr[ae]y lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple
  mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace
  olive olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategr[ae]y snow springgreen
  steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen
  Canvas(?:Text)? Button(?:Face|Text|Border) Field(?:Text)? Highlight(?:Text)? Mark(?:Text)? LinkText AccentColor(?:Text)? GrayText`.trim().split(/\s+/).join('|');
const FUNCAO_DE_COR = '\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\\((?:[^()]|\\([^()]*\\))*\\)';
const COR_A_MAO = new RegExp(`#[0-9a-f]{3,8}\\b|${FUNCAO_DE_COR}|(?<![\\w-])(?:${NOMES_DE_COR})(?![\\w-])`, 'gi');
/** As cores escritas à mão num valor do CSS (nome de token não conta: --na-white não é branco). */
const escritas = (valor: string) => [...valor.replace(/--[\w-]+|url\([^)]*\)|(["']).*?\1/g, '').matchAll(COR_A_MAO)].map((m) => m[0].replace(/\s+/g, ' '));
type Rgb = [number, number, number];
type Rgba = [...Rgb, number];
function lerCor(texto: string): Rgba {
  const rgba = /^rgba?\((.+)\)$/.exec(texto)?.[1]?.split(',').map(Number);
  if (rgba) return [rgba[0]!, rgba[1]!, rgba[2]!, rgba[3] ?? 1];
  const h = texto.slice(1);
  const seis = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(seis.slice(i, i + 2), 16)).concat(1) as Rgba;
}
const cores = (tokens: Tokens, nome: string): Rgba[] => [...tokens[nome]!.matchAll(COR)].map((m) => lerCor(m[0]));
const sobre = (c: Rgba, fundo: Rgb): Rgb => [0, 1, 2].map((i) => c[i]! * c[3] + fundo[i]! * (1 - c[3])) as Rgb;
const luz = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** O pior contraste entre as cores dos dois tokens (um degradê tem várias). */
function contraste(tokens: Tokens, frente: string, fundo: string, atras = 'card'): number {
  const base = cores(tokens, atras)[0]!.slice(0, 3) as Rgb;
  const razoes = cores(tokens, fundo).flatMap((f) => {
    const f3 = sobre(f, base);
    return cores(tokens, frente).map((c) => {
      const [x, y] = [luz(sobre(c, f3)), luz(f3)];
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    });
  });
  return Math.min(...razoes);
}

/** Estas são iguais nos dois temas: o que está em cima do bloco índigo e das cores cheias, que não mudam de cara. */
const IGUAIS = ['sobre-cor', 'sobre-viva', 'no-principal', 'dica-t', ...Object.keys(CLARO).filter((n) => /^(p-|av-)/.test(n))];
const temCor = (valor: string) => escritas(valor).length > 0;

describe('os tokens dos dois temas', () => {
  it('toda cor do claro existe no escuro (ou está na lista das iguais), e o escuro não inventa nome', () => {
    const faltam = Object.entries(CLARO).filter(([n, v]) => (temCor(v) || n.startsWith('sombra')) && !(n in SO_ESCURO) && !IGUAIS.includes(n));
    expect(faltam).toEqual([]);
    expect(Object.keys(SO_ESCURO).filter((n) => !(n in CLARO))).toEqual([]);
    expect(IGUAIS.filter((n) => n in SO_ESCURO || !(n in CLARO))).toEqual([]);
    expect(Object.keys(POR_CIMA).filter((n) => !(n in CLARO))).toEqual([]);
  });

  it('o escuro só vale na tela: o papel sai sempre claro', () => {
    const css = ler('./tokens.css');
    const naTela = /@media screen \{(?:[^{}]*\{[^{}]*\})*\s*\}/.exec(css)![0];
    expect(naTela).toContain(":root[data-tema='escuro']");
    expect(css.replace(naTela, '')).not.toContain('data-tema');
  });

  it('a cor da barra do navegador é o fundo da página', () => {
    expect([COR_DA_BARRA.claro, COR_DA_BARRA.escuro]).toEqual([CLARO.fundo, ESCURO.fundo]);
  });

  it('os quadros das logos em People têm o cartão e a letra do modo de cada um', () => {
    expect([CLARO['p-modo-claro'], CLARO['p-modo-claro-t']]).toEqual([CLARO.card, CLARO.tinta]);
    expect([CLARO['p-modo-escuro'], CLARO['p-modo-escuro-t']]).toEqual([ESCURO.card, ESCURO.tinta]);
  });

  it('nem preto puro nem cinza morto no fundo, e cada camada mais clara que a de baixo', () => {
    const camadas = ['fundo', 'painel', 'card', 'suave', 'por-cima', 'dica'].map((n) => cores(ESCURO, n)[0]!);
    const luzes = camadas.map((c) => luz(c.slice(0, 3) as Rgb));
    expect(luzes).toEqual([...luzes].sort((a, b) => a - b));
    for (const [r, , b] of camadas) expect(b - r).toBeGreaterThanOrEqual(12);
  });
});

const FUNDOS = ['fundo', 'painel', 'card', 'card-mouse', 'suave', 'suave-mouse', 'por-cima', 'bt', 'campo', 'caixa-seg', 'caixa-idioma'];
const DADOS = ['atk', 'def', 'bom', 'ruim'];
/** [cor, em cima de quê]: texto normal, 4,5 ou mais. */
const TEXTO: [string, string[]][] = [
  ['tinta', [...FUNDOS, 'escolhido', 'topo', 'barra', 'acao-suave', ...DADOS.map((d) => `${d}-s`), 'neutro-s']],
  ['tinta-2', [...FUNDOS, 'bom-s', 'ruim-s', 'neutro-s']],
  ['tinta-3', ['fundo', 'painel', 'card', 'card-mouse', 'suave', 'por-cima', 'campo', 'caixa-seg', 'caixa-idioma', 'barra']],
  ['acao-t', ['fundo', 'painel', 'card', 'card-mouse', 'suave', 'por-cima', 'campo', 'acao-suave']],
  ['acao-forte-t', ['card', 'suave', 'por-cima', 'acao-suave']],
  ...DADOS.map((d): [string, string[]] => [`${d}-t`, ['card', 'card-mouse', 'suave', `${d}-s`]]),
  ['ruim-t', ['fundo', 'painel', 'por-cima', 'bt']],
  ['aviso-t', ['aviso-s', 'card']],
  ['sobre-cor', ['acao', 'acao-forte', 'perigo', 'principal', 'bloco-def', 'bloco-duelo', 'bloco-perda', 'ficha', 'av-0', 'av-1', 'av-2', 'av-3', 'av-4']],
  ['sobre-tinta', ['tinta']],
  ['dica-t', ['dica']],
  ['bloco-atk-t', ['bloco-atk']],
  ['bt-no-principal-t', ['bt-no-principal']],
  ['p-bom-t', ['p-bom']],
  ['p-ruim-t', ['p-ruim']],
  ['p-empate-t', ['p-empate']],
];
/** Ponto, linha, barra, contorno de campo e foco: 3 ou mais. */
const DESENHO: [string, string[]][] = [
  ...[...DADOS, 'empate', 'neutro', 'aviso', 'acao-t', 'referencia'].map((d): [string, string[]] => [d, ['card', 'suave']]),
  ['borda-campo', ['campo', 'card', 'painel']],
  ['borda-data', ['card', 'bt']],
  ['borda-caixinha', ['card', 'por-cima']],
  ['foco', ['fundo', 'painel', 'card', 'suave', 'por-cima']],
  ['acao-forte', ['card']],
  ['barra-t', ['card', 'suave', 'trilho']],
  ...['p-bom', 'p-bom-2', 'p-ruim', 'p-ruim-2', 'p-ruim-3', 'p-empate', 'bt-no-principal'].map((p): [string, string[]] => [p, ['principal']]),
];
/** Letra grande e grossa: a porcentagem na fatia. 3 ou mais. */
const NA_FATIA: [string, string[]][] = [
  ['sobre-tinta', ['bom', 'ruim']],
  ['sobre-cor', ['jog-azul', 'jog-rosa', 'jog-vermelho']],
  ['sobre-viva', ['jog-laranja', 'jog-verde']],
];
const medir = (tokens: Tokens, pares: [string, string[]][], minimo: number) =>
  pares.flatMap(([cor, fundos]) => fundos.map((f) => ({ par: `${cor} em ${f}`, razao: +contraste(tokens, cor, f).toFixed(2) }))).filter((x) => x.razao < minimo);

describe('dá para ler no escuro', () => {
  it('texto: 4,5 ou mais', () => expect(medir(ESCURO, TEXTO, 4.5)).toEqual([]));
  it('pontos, linhas, contornos e foco: 3 ou mais', () => expect(medir(ESCURO, DESENHO, 3)).toEqual([]));

  it('a porcentagem dentro da fatia da pizza, nos dois temas', () => {
    for (const tokens of [CLARO, ESCURO]) expect(medir(tokens, NA_FATIA, 3)).toEqual([]);
  });

  it('o cartão e o botão na cor de cada jogador, nos dois temas: o branco e os números de ganho e de perda', () => {
    const blocos = Object.keys(CLARO).filter((n) => /^p-jog-[a-z]+$/.test(n));
    expect(blocos).toHaveLength(5);
    for (const tokens of [CLARO, ESCURO]) {
      expect(medir(tokens, [['sobre-cor', blocos]], 4.5)).toEqual([]);
      expect(medir(tokens, ['p-bom', 'p-ruim'].map((p): [string, string[]] => [p, blocos]), 3)).toEqual([]);
      for (const bloco of blocos) for (const cor of ['p-bom-2', 'p-ruim-3']) expect(contraste(tokens, cor, 'p-no-jog', bloco), `${cor} em ${bloco}`).toBeGreaterThanOrEqual(4.5);
      // o vermelho é de um jogador, não de uma perda: o que é perda fica bem mais claro que o cartão dele
      expect(contraste(tokens, 'p-ruim', 'p-jog-vermelho')).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('no menu, na folha e na janela também', () => {
    const dentro = ['por-cima', 'suave', 'bt', 'campo', 'caixa-seg'];
    const texto = ['tinta', 'tinta-2', 'tinta-3', 'acao-t'].map((c): [string, string[]] => [c, dentro]);
    expect(medir(POR_CIMA, [...texto, ['tinta', ['suave-mouse', 'acao-suave']], ['acao-forte-t', ['acao-suave', 'por-cima']], ['sobre-cor', ['acao', 'acao-forte']]], 4.5)).toEqual([]);
    expect(medir(POR_CIMA, ['borda-campo', 'borda-data', 'borda-caixinha', 'foco'].map((c): [string, string[]] => [c, ['por-cima', 'campo']]), 3)).toEqual([]);
  });

  it('a barra do ataque e a da defesa dentro dos quadros verde e vermelho', () => {
    for (const quadro of ['bom-s', 'ruim-s']) for (const lado of ['atk', 'def']) expect(contraste(ESCURO, lado, 'trilho-na-cor', quadro), `${lado} em ${quadro}`).toBeGreaterThanOrEqual(3);
  });

  it('os números pequenos de ganho e de perda dentro do bloco índigo', () => {
    for (const cor of ['p-bom-2', 'p-ruim-3']) expect(contraste(ESCURO, cor, 'no-principal', 'principal'), cor).toBeGreaterThanOrEqual(4.5);
  });

  it('o texto fraco não fica mais difícil de ler que no claro', () => {
    for (const fundo of ['fundo', 'card', 'suave']) for (const cor of ['tinta-2', 'tinta-3']) expect(contraste(ESCURO, cor, fundo), `${cor} em ${fundo}`).toBeGreaterThanOrEqual(Math.min(contraste(CLARO, cor, fundo), 7));
  });

  it('nada de branco puro em bloco grande', () => {
    for (const nome of [...FUNDOS, 'tinta', 'bt-no-principal', 'atras-da-foto', 'trilho']) expect(luz(cores(ESCURO, nome)[0]!.slice(0, 3) as Rgb), nome).toBeLessThan(0.86);
  });
});

const NO_BLOCO = 'em cima do bloco índigo, laranja ou azul, que continua escuro ou cheio nos dois temas';
const NA_FOTO = 'véu em cima da foto do mapa, para o nome aparecer';
/** Cor fora de tokens.css só aqui: o motivo e as cores que o seletor pode ter. Cor nova vira token, com o valor dos dois temas. */
const SOLTAS: Record<string, readonly [motivo: string, ...cores: string[]]> = {
  '.avatar.grande': [NO_BLOCO, 'rgba(255, 255, 255, .28)'],
  '.principal::after': ['a trama do bloco índigo; o #000 é a máscara dela', 'rgba(255, 255, 255, .09)', '#000'],
  '.anel .arco.trilha': [NO_BLOCO, 'rgba(255, 255, 255, .13)'],
  '.wdl span': [NO_BLOCO, 'rgba(255, 255, 255, .92)'],
  '.eixo': [NO_BLOCO, 'rgba(255, 255, 255, .92)'],
  '.hm-cartoes .kpi:is(.mapas, .duelo, .perda) .icq': [NO_BLOCO, 'rgba(255, 255, 255, .18)'],
  '.hm-cartoes .kpi:not(.atk) .faisca i': [NO_BLOCO, 'rgba(255, 255, 255, .28)'],
  '.m-res': [NO_BLOCO, 'rgba(255, 255, 255, .1)'],
  'a.m-res:hover': [NO_BLOCO, 'rgba(255, 255, 255, .2)'],
  '.m-ult li': [NO_BLOCO, 'rgba(255, 255, 255, .16)'],
  'a.m-scrim:hover': [NO_BLOCO, 'rgba(255, 255, 255, .12)'],
  '.m-ult .par i': [NO_BLOCO, 'rgba(255, 255, 255, .8)'],
  '.m-adv small': [NO_BLOCO, 'rgba(255, 255, 255, .92)'],
  '.m-dia': [NO_BLOCO, 'rgba(255, 255, 255, .92)'],
  'a.jh-goals:hover': [NO_BLOCO, 'rgba(14, 6, 66, .5)'],
  '.jh-faixa > div': [NO_BLOCO, 'rgba(255, 255, 255, .18)'],
  '.jh-faixa dt': [NO_BLOCO, 'rgba(255, 255, 255, .9)'],
  '.jh-faixa dd.sub': [NO_BLOCO, 'rgba(255, 255, 255, .86)'],
  '.jh-faixa .dif.igual': [NO_BLOCO, 'rgba(255, 255, 255, .86)'],
  '.jh-faixa .dif small': [NO_BLOCO, 'rgba(255, 255, 255, .8)'],
  '.jh-duelos i': [NO_BLOCO, 'rgba(255, 255, 255, .8)'],
  '.jh-ic .thumb': ['a moldura da foto do mapa, no bloco índigo', 'rgba(255, 255, 255, .9)'],
  '.jh-ic': [NO_BLOCO, 'rgba(255, 255, 255, .14)'],
  '.jh-info small': [NO_BLOCO, 'rgba(255, 255, 255, .94)'],
  '.delta': [NO_BLOCO, 'rgba(255, 255, 255, .16)'],
  '.bd-num > span': [NO_BLOCO, 'rgba(255, 255, 255, .9)'],
  '.kpi.atk .icq': [NO_BLOCO, 'rgba(255, 255, 255, .34)'],
  '.kpi.def .icq': [NO_BLOCO, 'rgba(255, 255, 255, .18)'],
  '.retrato': ['a moldura e a sombra da foto, no bloco índigo', 'rgba(255, 255, 255, .9)', 'rgba(0, 0, 0, .6)'],
  '.en-logo': ['a sombra do "6", no bloco índigo', 'rgba(8, 10, 40, .45)'],
  '.capa::after': [NA_FOTO, 'rgba(8, 16, 48, .82)'],
  '.po-logo': ['o quadrado da logo oficial, que é escuro nos dois temas', '#1b1d22', '#e8eaee'],
  '.dm-capa': ['atrás da foto do mapa enquanto ela carrega', '#172048'],
  '.dm-capa::after': [NA_FOTO, 'rgba(8, 16, 48, .2)', 'rgba(8, 16, 48, .78)'],
  '.janela::backdrop': ['reserva para navegador de antes de 2024, que não leva o token até atrás da janela', 'rgba(12, 20, 44, .45)'],
  '.gl-visor::backdrop': ['reserva para navegador de antes de 2024, que não leva o token até atrás da janela', 'rgba(6, 8, 16, .97)'],
  '.folha::backdrop': ['reserva para navegador de antes de 2024, que não leva o token até atrás da janela', 'rgba(12, 20, 44, .45)'],
};

/** No claro muitos pares são a mesma cor, e quem desenha no claro não percebe a troca. O seletor e o motivo de quem pode. */
const DESENHADOS_COM_TEXTO = ['.faisca.atk', '.faisca.def', '.serie.atk, .ponto.atk', '.serie.def, .ponto.def', '.op-sinal'];
const PODEM_TROCAR: Record<string, string> = {
  ...Object.fromEntries(DESENHADOS_COM_TEXTO.map((s) => [s, 'linha, ponto ou sinal que usa currentColor: é desenho, não letra'])),
  '.graf-pe dt::before': 'o ponto da legenda, na cor da linha do gráfico',
  '.cx-item .cx i': 'o quadradinho de "alguns marcados", dentro da caixinha',
  '.cx-item.marcada .cx': 'a caixinha marcada; no escuro, escuro.css põe o contorno claro',
};

describe('cor nova é token', () => {
  const arquivos = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.css') && f !== 'tokens.css' && f !== 'fontes.css');
  const achadas = arquivos.flatMap((f) =>
    regras(ler(`./${f}`)).flatMap((r) => r.partes.flatMap((p) => escritas(p.slice(p.indexOf(':') + 1)).map((cor) => ({ onde: `${f}: ${r.seletor} { ${p} }`, seletor: r.seletor, cor })))),
  );
  const podem = (seletor: string): readonly string[] => SOLTAS[seletor]?.slice(1) ?? [];

  it('cada token no lugar dele: cor de fundo não vira letra nem contorno, e cor de letra não vira fundo', () => {
    const CHEIAS = 'acao|acao-forte|atk|def|bom|ruim|perigo|aviso|empate|neutro|neutro-2|barra-t|chave';
    const errado = (parte: string) => {
      const [nome, valor] = [parte.slice(0, parte.indexOf(':')), parte.slice(parte.indexOf(':') + 1)];
      const usa = (tokens: string) => new RegExp(`var\\(--(?:${tokens})\\)`).test(valor);
      if (/^(?:color|fill|-webkit-text-fill-color)$/.test(nome)) return usa(CHEIAS);
      if (/^(?:border|outline|stroke)/.test(nome)) return usa('acao|acao-forte');
      return /^background/.test(nome) && usa('acao-t|acao-forte-t|atk-t|def-t|bom-t|ruim-t|aviso-t');
    };
    for (const x of ['color: var(--acao)', 'color: var(--acao-forte)', 'color: var(--atk)', 'border: 1px solid var(--acao)', 'outline-color: var(--acao-forte)', 'background: var(--acao-t)']) expect(errado(x), x).toBe(true);
    for (const x of ['color: var(--acao-t)', 'background: var(--acao)', 'border-color: var(--acao-t)', 'background: var(--atk)', 'color: var(--atk-t)']) expect(errado(x), x).toBe(false);
    const trocados = arquivos.flatMap((f) => regras(ler(`./${f}`)).flatMap((r) => r.partes.filter(errado).map((p) => ({ onde: `${f}: ${r.seletor} { ${p} }`, seletor: r.seletor }))));
    expect(trocados.filter((x) => !(x.seletor in PODEM_TROCAR)).map((x) => x.onde)).toEqual([]);
    expect(Object.keys(PODEM_TROCAR).filter((s) => !trocados.some((x) => x.seletor === s))).toEqual([]);
  });

  it('acha a cor escrita de qualquer jeito, e não confunde com nome de token', () => {
    const soltas = ['red', '1px solid White', '#123456', '#abc', 'rgba(0, 0, 0, .5)', 'oklch(60% .2 280)', 'color-mix(in srgb, var(--acao) 40%, transparent)', 'hwb(12 0% 0%)', 'light-dark(#fff, var(--card))', 'CanvasText'];
    expect(soltas.filter((x) => !temCor(x))).toEqual([]);
    const nenhuma = ['var(--card)', '1px solid var(--linha-2)', 'transparent', 'currentColor', 'none', 'var(--na-white)', "url('/red.webp')", '"r n a v"', 'background-color .16s, color .16s'];
    expect(nenhuma.filter(temCor)).toEqual([]);
  });

  it('nenhuma cor solta no CSS fora da lista, e a lista sem sobra', () => {
    expect(arquivos.length).toBeGreaterThanOrEqual(3);
    expect(achadas.filter((x) => !podem(x.seletor).includes(x.cor)).map((x) => x.onde)).toEqual([]);
    expect(Object.keys(SOLTAS).flatMap((s) => podem(s).filter((cor) => !achadas.some((x) => x.seletor === s && x.cor === cor)).map((cor) => `${s}: ${cor}`))).toEqual([]);
  });

  it('nas telas, cor escrita só nos desenhos que são iguais nos dois temas', () => {
    const pasta = new URL('../', import.meta.url);
    const DESENHOS = ['Bandeira.tsx', 'LogoR6.tsx', 'Retrato.tsx'];
    // código e função em qualquer texto; nome ("white") só onde vai uma cor, senão uma palavra comum acusaria
    const CODIGO = new RegExp(`(["'\`])(?:#[0-9a-f]{3,8}|${FUNCAO_DE_COR})\\1`, 'i');
    const LUGAR = /\b(?:fill|stroke|color|background|stopColor|floodColor|\w+Color)\s*[=:]\s*\{?\s*(["'`])(.*?)\1/g;
    const temNaTela = (tsx: string) => CODIGO.test(tsx) || [...tsx.matchAll(LUGAR)].some((m) => temCor(m[2]!));
    for (const x of ['<path fill="white" />', '<stop stopColor="#fff" />', "style={{ color: 'red' }}", "style={{ background: 'oklch(60% .2 280)' }}", '<path stroke={"black"} />', "const c = '#123456';"]) expect(temNaTela(x), x).toBe(true);
    for (const x of ['<path fill="none" stroke="currentColor" />', "style={{ color: 'var(--atk)' }}", '<a href="#lista">Red</a>']) expect(temNaTela(x), x).toBe(false);
    const soltas = readdirSync(pasta, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && !DESENHOS.some((d) => f.endsWith(d)))
      .filter((f) => temNaTela(readFileSync(new URL(f, pasta), 'utf8')));
    expect(soltas).toEqual([]);
  });

  it('todo token usado existe', () => {
    const css = ['tokens.css', ...arquivos].map((f) => ler(`./${f}`)).join('\n');
    const nomes = (achar: RegExp) => new Set([...css.matchAll(achar)].map((m) => m[1]!));
    const criados = nomes(/[{;\s]--([\w-]+)\s*:/g);
    const postosPelasTelas = ['altura', 'baixo', 'larga', 'media'];
    expect([...nomes(/var\(--([\w-]+)/g)].filter((n) => !criados.has(n) && !postosPelasTelas.includes(n))).toEqual([]);
  });
});
