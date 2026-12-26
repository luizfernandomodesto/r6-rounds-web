interface Tamanho {
  width: number;
  height: number;
}

/** Entre o balão e o que ele explica. */
export const FOLGA = 8;
/** O mínimo até a borda da tela. */
const MARGEM = 8;

/**
 * O canto do balão: em cima do alvo e no meio dele; sem lugar em cima, embaixo. Nunca sai da tela, em nenhum tamanho. `ate`: a borda da
 * direita que ele não passa, para não cobrir o que está ao lado.
 */
export function lugarDaDica(alvo: Pick<DOMRect, 'left' | 'top' | 'bottom' | 'width'>, dica: Tamanho, tela: Tamanho, ate = Infinity): { left: number; top: number } {
  const dentro = (x: number, tamanho: number, total: number) => Math.max(MARGEM, Math.min(x, total - tamanho - MARGEM));
  const emCima = alvo.top - FOLGA - dica.height;
  const embaixo = alvo.bottom + FOLGA;
  // não cabe nem em cima nem embaixo (celular deitado): fica no lado com mais lugar
  const sobe = emCima >= MARGEM || (embaixo + dica.height > tela.height - MARGEM && alvo.top > tela.height - alvo.bottom);
  return { left: dentro(Math.min(alvo.left + alvo.width / 2 - dica.width / 2, ate - dica.width), dica.width, tela.width), top: dentro(sobe ? emCima : embaixo, dica.height, tela.height) };
}

/** O canto de um balão que abre de um botão: embaixo, começando onde o botão começa; sem lugar embaixo, em cima. Nunca sai da tela. */
export function lugarDoBalao(botao: Pick<DOMRect, 'left' | 'top' | 'bottom'>, balao: Tamanho, tela: Tamanho): { left: number; top: number } {
  const dentro = (x: number, tamanho: number, total: number) => Math.max(MARGEM, Math.min(x, total - tamanho - MARGEM));
  const embaixo = botao.bottom + FOLGA;
  const emCima = botao.top - FOLGA - balao.height;
  const sobe = embaixo + balao.height > tela.height - MARGEM && emCima >= MARGEM;
  return { left: dentro(botao.left, balao.width, tela.width), top: dentro(sobe ? emCima : embaixo, balao.height, tela.height) };
}

/** Põe o balão no lugar, já com o tamanho de verdade dele. */
export function encaixarDica(balao: HTMLElement, alvo: DOMRect, lugar: typeof lugarDaDica = lugarDaDica): void {
  // a largura sem a barra de rolagem
  const tela = { width: document.documentElement.clientWidth, height: window.innerHeight };
  const { left, top } = lugar(alvo, balao.getBoundingClientRect(), tela);
  balao.style.left = `${left}px`;
  balao.style.top = `${top}px`;
}
