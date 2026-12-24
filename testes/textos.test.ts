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
 *     nem de pergunta. Vale para as telas, as mensagens do servidor e os avisos da leitura da planilha.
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
const EXCECOES: Readonly<Record<string, string>> = {};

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
