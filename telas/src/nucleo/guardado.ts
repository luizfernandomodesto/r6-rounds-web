/**
 * As duas preferências que ficam no navegador: língua e tema. Nada da planilha é guardado aqui (quem for removido
 * não pode continuar com os dados no aparelho).
 */
export function lerGuardado(chave: string): string | null {
  try {
    return window.localStorage.getItem(chave);
  } catch {
    return null; // navegação privada ou armazenamento desligado
  }
}

export function guardar(chave: string, valor: string): void {
  try {
    window.localStorage.setItem(chave, valor);
  } catch {
    // sem armazenamento: a escolha vale até fechar a página
  }
}
