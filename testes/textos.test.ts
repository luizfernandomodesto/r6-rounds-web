import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { ERROS, EVENTOS, type Lingua } from '../shared/mensagens';
import { CODIGOS_DE_AVISO, Coletor } from '../shared/painel/src/avisos.ts';
import { lacunas, type Texto } from '../telas/src/textos/tipos';

/**
 * Dois cuidados com os textos do site:
 *  1. todo texto existe em português e em inglês, com as mesmas lacunas, e sem travessão;
 *  2. nenhuma tela tem texto escrito direto no código (ele ficaria sem tradução);
 *  3. só rótulos diretos: nada de conversa com quem lê (we/our/you/your, nós/nosso/você/seu), nada de exclamação
 *     nem de pergunta. Vale para as telas, as mensagens do servidor e os avisos da leitura da planilha;
 *  4. título, coluna, aba, rótulo e botão têm maiúscula em cada palavra ("Map Winrate", "Winrate Por Mapa"), pedido do
 *     analista. Contagem ("12 scrims"), nota explicativa e frase com ponto final ficam como frase.
 */
const TELAS = join(import.meta.dirname, '..', 'telas', 'src');
const TEXTOS = join(TELAS, 'textos');

function arquivos(pasta: string, fim: string): string[] {
  return readdirSync(pasta, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(fim))
    .map((e) => join(e.parentPath, e.name))
    .sort();
}

const ehTexto = (x: unknown): x is Texto => typeof x === 'object' && x !== null && 'pt' in x && 'en' in x;

describe('os textos do site', () => {
  it('cada área tem o seu arquivo, e todos são conferidos aqui', async () => {
    const areas = arquivos(TEXTOS, '.ts').filter((a) => !a.endsWith('tipos.ts'));
    expect(areas.length).toBeGreaterThanOrEqual(11);
    let conferidos = 0;
    for (const arquivo of areas) {
      const modulo = (await import(arquivo)) as Record<string, Record<string, unknown>>;
      for (const [area, textos] of Object.entries(modulo)) {
        for (const [chave, texto] of Object.entries(textos)) {
          const onde = `${relative(TELAS, arquivo)} ${area}.${chave}`;
          expect(ehTexto(texto), `${onde}: precisa ter pt e en`).toBe(true);
          const { pt, en } = texto as Texto;
          expect(pt.trim(), `${onde}: pt vazio`).not.toBe('');
          expect(en.trim(), `${onde}: en vazio`).not.toBe('');
          expect(lacunas(en), `${onde}: as lacunas do inglês são outras`).toEqual(lacunas(pt));
          expect(`${pt}${en}`, `${onde}: sem travessão`).not.toMatch(/[\u2013\u2014]/);
          expect(Object.keys(texto as object).sort(), `${onde}: só pt e en`).toEqual(['en', 'pt']);
          conferidos += 1;
        }
      }
    }
    expect(conferidos).toBeGreaterThan(100);
  });

  it('as frases de erro que vêm do servidor também têm as duas línguas e nenhum travessão', () => {
    for (const [codigo, texto] of Object.entries(ERROS)) {
      expect(texto.pt.trim(), codigo).not.toBe('');
      expect(texto.en.trim(), codigo).not.toBe('');
      expect(`${texto.pt}${texto.en}`, codigo).not.toMatch(/[\u2013\u2014]/);
    }
  });
});

const TEM_LETRA = /\p{L}/u;
/** Atributos que viram texto para a pessoa (na tela ou no leitor de tela). */
const ATRIBUTOS_DE_TEXTO = new Set(['aria-label', 'aria-description', 'title', 'placeholder', 'alt', 'label']);
/** Props dos componentes do site que também são texto para a pessoa. */
const PROPS_DE_TEXTO = new Set(['rotulo', 'titulo', 'ajuda', 'texto', 'legenda', 'descricao', 'nota', 'rodape', 'confirmar', 'nome', 'recado', 'cabecaDoValor']);

/** Todo texto escrito direto numa tela: o que está entre as marcas e o que vai em atributos lidos pela pessoa. */
function textosSoltos(arquivo: string): string[] {
  const fonte = ts.createSourceFile(arquivo, readFileSync(arquivo, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const achados: string[] = [];
  const anotar = (no: ts.Node, texto: string) => {
    const { line } = fonte.getLineAndCharacterOfPosition(no.getStart());
    achados.push(`${relative(TELAS, arquivo)}:${line + 1} "${texto.trim()}"`);
  };
  const literal = (no: ts.Node | undefined): string | null => (no && (ts.isStringLiteral(no) || ts.isNoSubstitutionTemplateLiteral(no)) ? no.text : null);
  const visitar = (no: ts.Node): void => {
    if (ts.isJsxText(no) && TEM_LETRA.test(no.text)) anotar(no, no.text);
    if (ts.isJsxExpression(no) && (ts.isJsxElement(no.parent) || ts.isJsxFragment(no.parent))) {
      const texto = literal(no.expression);
      if (texto !== null && TEM_LETRA.test(texto)) anotar(no, texto);
    }
    if (ts.isJsxAttribute(no)) {
      const nome = no.name.getText();
      const valor = no.initializer && ts.isJsxExpression(no.initializer) ? literal(no.initializer.expression) : literal(no.initializer);
      if (valor !== null && TEM_LETRA.test(valor) && (ATRIBUTOS_DE_TEXTO.has(nome) || PROPS_DE_TEXTO.has(nome))) anotar(no, `${nome}="${valor}"`);
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return achados;
}

/**
 * A regra do analista: só rótulos diretos. Nada de conversa com quem lê, nada de frase de efeito, exclamação ou pergunta.
 * As palavras são procuradas inteiras ("usuário" não é "sua", "business" não é "us").
 */
const PALAVRAS: Record<Lingua, readonly string[]> = {
  en: ['we', "we're", "we've", "we'll", 'our', 'ours', 'us', 'you', "you're", "you've", "you'll", 'your', 'yours', "let's"],
  pt: ['nós', 'nosso', 'nossa', 'nossos', 'nossas', 'a gente', 'você', 'vocês', 'seu', 'sua', 'seus', 'suas', 'teu', 'tua'],
};
const SINAIS = /[!?]/;
/** Travessão, ou traço médio solto entre espaços. O traço médio entre dois números (placar) continua valendo. */
const TRAVESSAO = /\u2014| \u2013 /;

/** Textos que podem fugir da regra, com o porquê. A lista tem que continuar curta, e cada item tem que ser preciso. */
const EXCECOES: Readonly<Record<string, string>> = {
  'vods.copiado': 'o aviso de imagem copiada foi pedido com a exclamação ("Copied!" / "Copiado!")',
};

export function foraDaRegra(texto: string, lingua: Lingua): string[] {
  const normal = texto.replaceAll('\u2019', "'").toLowerCase();
  const achadas = PALAVRAS[lingua].filter((p) => new RegExp(`(?<![\\p{L}'])${p}(?![\\p{L}'])`, 'u').test(normal));
  return [...achadas, ...(SINAIS.test(texto) ? ['exclamação ou pergunta'] : []), ...(TRAVESSAO.test(texto) ? ['travessão'] : [])];
}

/** Todo texto que a pessoa pode ler: o das telas, o das mensagens do servidor e o dos avisos da leitura. */
async function todosOsTextos(): Promise<[string, Texto][]> {
  const lista: [string, Texto][] = [];
  for (const arquivo of arquivos(TEXTOS, '.ts').filter((a) => !a.endsWith('tipos.ts'))) {
    const modulo = (await import(arquivo)) as Record<string, Record<string, Texto>>;
    for (const textos of Object.values(modulo)) for (const [chave, texto] of Object.entries(textos)) lista.push([`${relative(TEXTOS, arquivo).replace('.ts', '')}.${chave}`, texto]);
  }
  for (const [codigo, texto] of Object.entries(ERROS)) lista.push([`erros.${codigo}`, texto]);
  for (const [codigo, texto] of Object.entries(EVENTOS)) lista.push([`eventos.${codigo}`, texto]);
  // cada aviso com 1 e com 2 linhas, para passar pelo singular e pelo plural
  for (const linhas of [1, 2]) {
    const coletor = new Coletor();
    for (const codigo of CODIGOS_DE_AVISO) for (let i = 0; i < linhas; i++) coletor.anotar(null, codigo, 'X');
    for (const aviso of coletor.prontos()) lista.push([`avisos.${aviso.codigo}`, aviso.texto]);
  }
  return lista;
}

describe('a regra de texto', () => {
  it('nenhum texto, em inglês ou português, conversa com quem lê, exclama, pergunta ou usa travessão', async () => {
    const textos = await todosOsTextos();
    expect(textos.length).toBeGreaterThan(200);
    const erradas = textos.flatMap(([onde, texto]) => (onde in EXCECOES ? [] : (['en', 'pt'] as const).flatMap((l) => foraDaRegra(texto[l], l).map((p) => `${onde} (${l}): "${p}" em "${texto[l]}"`))));
    expect(erradas).toEqual([]);
    // exceção que não é mais precisa sai da lista
    const sobrando = Object.keys(EXCECOES).filter((onde) => !textos.some(([o, t]) => o === onde && (foraDaRegra(t.en, 'en').length > 0 || foraDaRegra(t.pt, 'pt').length > 0)));
    expect(sobrando).toEqual([]);
  });

  it('o detector pega o que a regra proíbe e deixa passar o resto', () => {
    expect(foraDaRegra('How we are doing', 'en')).toEqual(['we']);
    expect(foraDaRegra('Our maps, best first', 'en')).toEqual(['our']);
    expect(foraDaRegra('You win 60% of your first fights!', 'en')).toEqual(['you', 'your', 'exclamação ou pergunta']);
    expect(foraDaRegra('Nossos mapas', 'pt')).toEqual(['nossos']);
    expect(foraDaRegra('Como você está?', 'pt')).toEqual(['você', 'exclamação ou pergunta']);
    expect(foraDaRegra('Sua conta', 'pt')).toEqual(['sua']);
    expect(foraDaRegra('Usuário ou senha errados.', 'pt')).toEqual([]);
    expect(foraDaRegra('Bombsite status: used', 'en')).toEqual([]);
    expect(foraDaRegra('Winrate \u2014 last 10', 'en')).toEqual(['travessão']);
    expect(foraDaRegra('Attack 4\u20132', 'en')).toEqual([]);
  });
});

/** As marcas que são título ou nome de coluna, e as props dos componentes que viram título. */
const MARCAS_DE_TITULO = new Set(['h1', 'h2', 'h3', 'h4', 'th', 'dt', 'caption', 'legend']);
const PROPS_DE_TITULO = new Set(['titulo', 'cabecaDoValor']);
/** Os botões do site: o que está escrito neles segue a mesma regra. */
const BOTOES = new Set(['Botao']);
/** Uma palavra que começa com minúscula (as lacunas, como "{n}", não contam). */
const semMaiuscula = (texto: string) => /(^|[\s(/])\p{Ll}/u.test(texto.replace(/\{\w+\}/g, '')) && !texto.endsWith('.');

/** Os textos (de textos/) usados como título ou coluna numa tela: [onde, área do arquivo de textos, chave]. */
function titulosDaTela(arquivo: string): [string, string, string, string][] {
  const fonte = ts.createSourceFile(arquivo, readFileSync(arquivo, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const apelidos = new Map<string, [string, string]>(); // nome usado na tela -> [arquivo de textos, nome lá]
  for (const no of fonte.statements) {
    if (!ts.isImportDeclaration(no) || !ts.isStringLiteral(no.moduleSpecifier)) continue;
    const area = /(?:^|\/)textos\/(\w+)$/.exec(no.moduleSpecifier.text)?.[1];
    const nomes = no.importClause?.namedBindings;
    if (area && nomes && ts.isNamedImports(nomes)) for (const e of nomes.elements) apelidos.set(e.name.text, [area, (e.propertyName ?? e.name).text]);
  }
  const achados: [string, string, string, string][] = [];
  const colher = (no: ts.Node): void => {
    // um elemento dentro do título com a classe de leitura ou de nota não é o título
    if (ts.isJsxElement(no) && ['small', 'p', 'button', 'a'].includes(no.openingElement.tagName.getText())) return;
    if (ts.isConditionalExpression(no)) return [no.whenTrue, no.whenFalse].forEach(colher);
    if (ts.isPropertyAccessExpression(no) && ts.isIdentifier(no.expression)) {
      const de = apelidos.get(no.expression.text);
      const { line } = fonte.getLineAndCharacterOfPosition(no.getStart());
      if (de) achados.push([`${relative(TELAS, arquivo)}:${line + 1}`, ...de, no.name.text]);
    }
    ts.forEachChild(no, colher);
  };
  const visitar = (no: ts.Node): void => {
    if (ts.isJsxElement(no) && (MARCAS_DE_TITULO.has(no.openingElement.tagName.getText()) || BOTOES.has(no.openingElement.tagName.getText()))) no.children.forEach(colher);
    else if (ts.isJsxAttribute(no) && PROPS_DE_TITULO.has(no.name.getText()) && no.initializer) colher(no.initializer);
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return achados;
}

describe('os títulos', () => {
  it('têm maiúscula em cada palavra, nas duas línguas', async () => {
    const titulos = arquivos(TELAS, '.tsx').flatMap(titulosDaTela);
    expect(titulos.length).toBeGreaterThan(80);
    const errados: string[] = [];
    for (const [onde, area, nome, chave] of titulos) {
      const texto = ((await import(join(TEXTOS, `${area}.ts`))) as Record<string, Record<string, Texto>>)[nome]?.[chave];
      if (!texto) throw new Error(`${onde}: não achei ${nome}.${chave}`);
      for (const l of [texto.en, texto.pt]) if (semMaiuscula(l)) errados.push(`${onde} "${l}"`);
    }
    expect([...new Set(errados)]).toEqual([]);
  });

  it('os nomes das telas e dos quadrados na tela Visibility também', async () => {
    const { nomesDaVisao } = await import('../telas/src/textos/visao');
    expect(Object.values(nomesDaVisao).flatMap(({ en, pt }) => [en, pt]).filter(semMaiuscula)).toEqual([]);
  });

  it('todo quadrado que já saiu do site continua com nome para o registro de atividade, na tela em que ficava', async () => {
    const { nomesDaVisao, quadradosQueSairam, telasQueSairam } = await import('../telas/src/textos/visao');
    const { ehItem, telaDo } = await import('../shared/visao');
    const sairam = Object.keys(quadradosQueSairam);
    expect(sairam).toEqual(expect.arrayContaining(['mapas.jogadores', 'geral.jogadores', 'inicio.vods', 'goals.outros']));
    expect(sairam.filter(ehItem)).toEqual([]);
    expect(sairam.filter((q) => !nomesDaVisao[telaDo(q as Parameters<typeof telaDo>[0])])).toEqual([]);
    // e a tela que saiu inteira (os quadrados dela aparecem com o nome da tela)
    expect(telasQueSairam).toHaveProperty('partidas');
    expect(Object.keys(telasQueSairam).filter(ehItem)).toEqual([]);
    expect([...Object.values(quadradosQueSairam), ...Object.values(telasQueSairam)].flatMap(({ en, pt }) => [en, pt]).filter(semMaiuscula)).toEqual([]);
  });

  it('o detector pega título com minúscula e deixa passar o resto', () => {
    expect(['Map winrate', 'Winrate por mapa', 'Opens (atk)', '{nome} no mapa'].filter(semMaiuscula)).toHaveLength(4);
    expect(['Map Winrate', '1º Duelo', '100T Bans', 'Last {n} Scrims', '1vX', 'W / D / L', 'Data failed to load.'].filter(semMaiuscula)).toEqual([]);
  });
});

describe('as telas', () => {
  it('não têm texto escrito direto no código (tudo vem de textos/)', () => {
    const telas = arquivos(TELAS, '.tsx');
    expect(telas.length).toBeGreaterThan(20);
    expect(telas.flatMap(textosSoltos)).toEqual([]);
  });

  it('o detector acha texto solto quando ele existe', () => {
    const exemplo = join(import.meta.dirname, 'apoio', 'tela-com-texto-solto.tsx.txt');
    expect(textosSoltos(exemplo).map((a) => a.replace(/^.*:(\d+) /, '$1 '))).toEqual(['3 "Texto esquecido"', '4 "aria-label="Fechar""', '4 "Outro"', '5 "titulo="Solto""']);
  });
});
