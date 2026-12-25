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
const SO_ESCURO = tokensDe(":root[data-tema='escuro']");
const ESCURO: Tokens = { ...CLARO, ...SO_ESCURO };
/** No menu da conta, na lista de escolher, na folha do celular e nas janelas. */
const POR_CIMA: Tokens = { ...ESCURO, ...tokensDe("[data-tema='escuro'] :is(.conta-menu, .balao, .folha, .janela)") };

const COR = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)|\b(?:white|black|Canvas(?:Text)?)\b/gi;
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
const IGUAIS = ['sobre-cor', 'no-principal', 'bt-no-principal-t', 'bloco-atk-t', 'dica-t', ...Object.keys(CLARO).filter((n) => /^(p-|av-)/.test(n))];
const temCor = (valor: string) => new RegExp(COR.source, 'i').test(valor);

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
  ['sobre-cor', ['acao', 'acao-forte', 'perigo', 'principal', 'bloco-def', 'ficha', 'av-0', 'av-1', 'av-2', 'av-3', 'av-4']],
  ['sobre-tinta', ['tinta']],
  ['dica-t', ['dica']],
  ['bloco-atk-t', ['bloco-atk']],
  ['bt-no-principal-t', ['bt-no-principal']],
  ['p-bom-t', ['p-bom']],
  ['p-ruim-t', ['p-ruim']],
];
/** Ponto, linha, barra, contorno de campo e foco: 3 ou mais. */
const DESENHO: [string, string[]][] = [
  ...[...DADOS, 'empate', 'neutro', 'aviso', 'acao-t', 'referencia'].map((d): [string, string[]] => [d, ['card', 'suave']]),
  ['borda-campo', ['campo', 'card', 'painel']],
  ['borda-data', ['card', 'bt']],
  ['borda-caixinha', ['card', 'por-cima']],
  ['foco', ['fundo', 'painel', 'card', 'suave', 'por-cima']],
  ['acao-forte', ['card']],
];
const medir = (tokens: Tokens, pares: [string, string[]][], minimo: number) =>
  pares.flatMap(([cor, fundos]) => fundos.map((f) => ({ par: `${cor} em ${f}`, razao: +contraste(tokens, cor, f).toFixed(2) }))).filter((x) => x.razao < minimo);

describe('dá para ler no escuro', () => {
  it('texto: 4,5 ou mais', () => expect(medir(ESCURO, TEXTO, 4.5)).toEqual([]));
  it('pontos, linhas, contornos e foco: 3 ou mais', () => expect(medir(ESCURO, DESENHO, 3)).toEqual([]));

  it('no menu, na folha e na janela também', () => {
    const dentro = ['por-cima', 'suave', 'bt', 'campo', 'caixa-seg'];
    const texto = ['tinta', 'tinta-2', 'tinta-3', 'acao-t'].map((c): [string, string[]] => [c, dentro]);
    expect(medir(POR_CIMA, [...texto, ['tinta', ['suave-mouse', 'acao-suave']], ['acao-forte-t', ['acao-suave', 'por-cima']]], 4.5)).toEqual([]);
    expect(medir(POR_CIMA, ['borda-campo', 'borda-data', 'borda-caixinha', 'foco'].map((c): [string, string[]] => [c, ['por-cima', 'campo']]), 3)).toEqual([]);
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
/** Cor fora de tokens.css só aqui, com o motivo. Cor nova vira token, com o valor dos dois temas. */
const SOLTAS: Record<string, string> = {
  '.avatar.grande': NO_BLOCO,
  '.principal::after': 'a trama do bloco índigo; o #000 é a máscara dela',
  '.anel .arco.d': NO_BLOCO,
  '.anel .arco.trilha': NO_BLOCO,
  '.wdl span': NO_BLOCO,
  '.wdl .d span::before': NO_BLOCO,
  '.t-T': NO_BLOCO,
  '.eixo': NO_BLOCO,
  '.g-hero header span': NO_BLOCO,
  '.g-total header span': NO_BLOCO,
  '.m-ult li': NO_BLOCO,
  '.m-ult .par i': NO_BLOCO,
  '.m-dia': NO_BLOCO,
  '.jh-barras ol': NO_BLOCO,
  '.jh-quem p': NO_BLOCO,
  '.jh-faixa > div': NO_BLOCO,
  '.jh-faixa dt': NO_BLOCO,
  '.jh-faixa dd.sub': NO_BLOCO,
  '.jh-faixa .dif.igual': NO_BLOCO,
  '.jh-faixa .dif small': NO_BLOCO,
  '.jh-ic': NO_BLOCO,
  '.jh-info small': NO_BLOCO,
  '.delta': NO_BLOCO,
  '.bd-num > span': NO_BLOCO,
  '.bd-sit .sit-barra .e': NO_BLOCO,
  '.sit-leg .e::before': NO_BLOCO,
  '.kpi.atk .icq': NO_BLOCO,
  '.kpi.def .icq': NO_BLOCO,
  '.retrato': 'a moldura e a sombra da foto, no bloco índigo',
  '.en-logo': 'a sombra do "6", no bloco índigo',
  '.capa::after': NA_FOTO,
  '.dm-capa': 'atrás da foto do mapa enquanto ela carrega',
  '.dm-capa::after': NA_FOTO,
  "[data-tema='escuro'] :is(.topo .marca, img[src$='-escuro.webp'])": 'no papel, o fundo que vai junto com a logo de tinta clara',
};

describe('cor nova é token', () => {
  const arquivos = readdirSync(new URL('.', import.meta.url)).filter((f) => f.endsWith('.css') && f !== 'tokens.css' && f !== 'fontes.css');
  const achadas = arquivos.flatMap((f) => regras(ler(`./${f}`)).flatMap((r) => r.partes.filter((p) => temCor(p.slice(p.indexOf(':') + 1))).map((p) => ({ onde: `${f}: ${r.seletor} { ${p} }`, seletor: r.seletor }))));

  it('nenhuma cor solta no CSS fora da lista, e a lista sem sobra', () => {
    expect(arquivos.length).toBeGreaterThanOrEqual(3);
    expect(achadas.filter((x) => !(x.seletor in SOLTAS)).map((x) => x.onde)).toEqual([]);
    expect(Object.keys(SOLTAS).filter((s) => !achadas.some((x) => x.seletor === s))).toEqual([]);
  });

  it('nas telas, cor escrita só nos desenhos que são iguais nos dois temas', () => {
    const pasta = new URL('../', import.meta.url);
    const DESENHOS = ['Bandeira.tsx', 'LogoR6.tsx', 'Retrato.tsx'];
    const soltas = readdirSync(pasta, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && !DESENHOS.some((d) => f.endsWith(d)))
      .filter((f) => /['"`]#[0-9a-f]{3,8}['"`]|rgba?\(/i.test(readFileSync(new URL(f, pasta), 'utf8')));
    expect(soltas).toEqual([]);
  });

  it('todo token usado existe', () => {
    const css = ['tokens.css', ...arquivos].map((f) => ler(`./${f}`)).join('\n');
    const nomes = (achar: RegExp) => new Set([...css.matchAll(achar)].map((m) => m[1]!));
    const criados = nomes(/[{;\s]--([\w-]+)\s*:/g);
    const postosPelasTelas = ['baixo', 'larga', 'media'];
    expect([...nomes(/var\(--([\w-]+)/g)].filter((n) => !criados.has(n) && !postosPelasTelas.includes(n))).toEqual([]);
  });
});
