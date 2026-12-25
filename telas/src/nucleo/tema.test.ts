import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { acertarTema, COR_DA_BARRA, pintar, qualTema, temaNaTela, trocarTema } from './tema';

const ler = (arquivo: string) => readFileSync(new URL(`../../${arquivo}`, import.meta.url), 'utf8');

/** Só o que o tema mexe na página: os atributos do <html> e as duas metas. */
function pagina(guardado: string | null, semArmazenamento = false) {
  const atributos = new Map<string, string>();
  const elemento = (mapa: Map<string, string>) => ({
    getAttribute: (n: string) => mapa.get(n) ?? null,
    setAttribute: (n: string, v: string) => void mapa.set(n, v),
    removeAttribute: (n: string) => void mapa.delete(n),
    offsetWidth: 0,
  });
  const metas: Record<string, Map<string, string>> = {
    'color-scheme': new Map([['content', 'light']]),
    'theme-color': new Map([['content', COR_DA_BARRA.claro]]),
  };
  const caixa = new Map(guardado === null ? [] : [['tema', guardado]]);
  const armazenamento = {
    getItem: (n: string) => {
      if (semArmazenamento) throw new Error('desligado');
      return caixa.get(n) ?? null;
    },
    setItem: (n: string, v: string) => {
      if (semArmazenamento) throw new Error('desligado');
      caixa.set(n, v);
    },
  };
  const document = {
    documentElement: elemento(atributos),
    querySelector: (s: string) => elemento(metas[/"(.+)"/.exec(s)![1]!]!),
  };
  const estado = () => ({ html: Object.fromEntries(atributos), esquema: metas['color-scheme']!.get('content'), barra: metas['theme-color']!.get('content') });
  return { document, armazenamento, caixa, estado };
}
const antesDaPintura = (p: ReturnType<typeof pagina>) => void runInNewContext(ler('public/tema.js'), { document: p.document, localStorage: p.armazenamento });
const ligar = (p: ReturnType<typeof pagina>) => {
  vi.stubGlobal('document', p.document);
  vi.stubGlobal('window', { localStorage: p.armazenamento });
};
afterEach(() => vi.unstubAllGlobals());

const CLARO = { html: {}, esquema: 'light', barra: COR_DA_BARRA.claro };
const ESCURO = { html: { 'data-tema': 'escuro' }, esquema: 'dark', barra: COR_DA_BARRA.escuro };

describe('claro e escuro', () => {
  it.each([null, '', 'claro', 'dark', 'ESCURO'])('guardado %j: claro, o padrão de todo mundo', (guardado) => {
    expect(qualTema(guardado)).toBe('claro');
    const p = pagina(guardado);
    antesDaPintura(p);
    expect(p.estado()).toEqual(CLARO);
  });

  it('antes da primeira pintura, public/tema.js deixa a página igual à do botão', () => {
    const p = pagina('escuro');
    antesDaPintura(p);
    expect(p.estado()).toEqual(ESCURO);
    const q = pagina(null);
    ligar(q);
    pintar('escuro');
    expect(q.estado()).toEqual(ESCURO);
    pintar('claro');
    expect(q.estado()).toEqual(CLARO);
  });

  it('um toque troca e guarda no aparelho; outro volta', () => {
    const p = pagina(null);
    ligar(p);
    trocarTema();
    expect([temaNaTela(), p.caixa.get('tema')]).toEqual(['escuro', 'escuro']);
    trocarTema();
    expect([temaNaTela(), p.caixa.get('tema')]).toEqual(['claro', 'claro']);
  });

  it('sem armazenamento abre no claro, e a troca vale até fechar', () => {
    const p = pagina('escuro', true);
    antesDaPintura(p);
    expect(p.estado()).toEqual(CLARO);
    ligar(p);
    trocarTema();
    expect(p.estado()).toEqual(ESCURO);
  });

  it('se o tema.js não chega, o site acerta o tema antes de desenhar; quando ele chega, não muda nada', () => {
    const semArquivo = pagina('escuro');
    ligar(semArquivo);
    acertarTema();
    expect(semArquivo.estado()).toEqual(ESCURO);
    for (const [guardado, esperado] of [['escuro', ESCURO], [null, CLARO]] as const) {
      const p = pagina(guardado);
      antesDaPintura(p);
      ligar(p);
      acertarTema();
      expect(p.estado()).toEqual(esperado);
    }
    // vem antes do desenho das telas
    const principal = ler('src/principal.tsx');
    expect(principal.indexOf('\nacertarTema();')).toBeGreaterThan(0);
    expect(principal.indexOf('\nacertarTema();')).toBeLessThan(principal.indexOf('createRoot(raiz)'));
  });

  it('a troca é na hora: a marca que `pintar` põe para as passagens de cor de tudo, e sai em seguida', () => {
    const css = ler('src/estilo/escuro.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const [, seletor, regra] = /^\s*(\[data-trocando-tema\][^{]*)\{([^}]*)\}/.exec(css)!;
    expect(seletor!.split(',').map((x) => x.trim())).toEqual(['[data-trocando-tema] *', '[data-trocando-tema] *::before', '[data-trocando-tema] *::after']);
    expect(regra!.trim()).toBe('transition: none !important;');
    const p = pagina(null);
    ligar(p);
    const postos: string[] = [];
    const por = p.document.documentElement.setAttribute;
    p.document.documentElement.setAttribute = (n, v) => {
      postos.push(n);
      por(n, v);
    };
    pintar('escuro');
    expect(postos).toEqual(['data-trocando-tema', 'data-tema']);
    expect(p.estado()).toEqual(ESCURO);
  });

  it('no HTML, o arquivo do tema é de fora e vem depois das metas, sem esperar nada', () => {
    const html = ler('index.html');
    const script = html.indexOf('<script src="/tema.js"></script>');
    expect(script).toBeGreaterThan(html.indexOf('name="theme-color" content="#F4F6FB"'));
    expect(script).toBeGreaterThan(html.indexOf('name="color-scheme" content="light"'));
    expect(script).toBeLessThan(html.indexOf('</head>'));
  });
});
