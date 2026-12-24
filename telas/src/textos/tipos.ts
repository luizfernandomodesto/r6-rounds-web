import type { Lingua } from '../../../shared/mensagens';

export type { Lingua };

/** Um texto do site, nas duas línguas. Trechos entre chaves ("{nome}") são trocados na hora de mostrar. */
export type Texto = Readonly<Record<Lingua, string>>;

export type Valores = Readonly<Record<string, string | number>>;

/** Troca "{nome}" pelo valor. O que não tiver valor fica como está, para o erro aparecer na tela e no teste. */
export function preencher(texto: string, valores: Valores = {}): string {
  return texto.replace(/\{(\w+)\}/g, (inteiro, nome: string) => (nome in valores ? String(valores[nome]) : inteiro));
}

/** Os nomes entre chaves de um texto, em ordem alfabética. */
export function lacunas(texto: string): string[] {
  return [...new Set([...texto.matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string))].sort();
}
