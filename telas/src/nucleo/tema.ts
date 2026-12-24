import { guardar, lerGuardado } from './guardado';

export type Tema = 'claro' | 'escuro';
const CHAVE = 'tema';

/** O claro é o padrão do site; o escuro só entra quando a pessoa escolhe em "Minha conta". */
export const qualTema = (guardado: string | null): Tema => (guardado === 'escuro' ? 'escuro' : 'claro');

export const temaAtual = (): Tema => qualTema(lerGuardado(CHAVE));

export function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
}

export function trocarTema(tema: Tema): void {
  guardar(CHAVE, tema);
  aplicarTema(tema);
}
