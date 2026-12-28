import { PAPEIS_DO_PEDIDO, type PapelDoPedido } from '../../../shared/contrato';

/**
 * Como o administrador está vendo o site: null = como ele mesmo. Vai em todo pedido ao servidor, que responde como responderia a
 * uma conta daquele tipo. Fica só nesta aba do navegador e só até fechá-la: ninguém volta dias depois e estranha o que falta.
 */
const CHAVE = 'ver-como';

function lembrado(): PapelDoPedido | null {
  try {
    const guardado = window.sessionStorage.getItem(CHAVE);
    return PAPEIS_DO_PEDIDO.find((p) => p === guardado) ?? null;
  } catch {
    return null; // navegação privada ou armazenamento desligado
  }
}

let atual = lembrado();

export const vendoComo = (): PapelDoPedido | null => atual;

export function lembrarComo(papel: PapelDoPedido | null): void {
  atual = papel;
  try {
    if (papel) window.sessionStorage.setItem(CHAVE, papel);
    else window.sessionStorage.removeItem(CHAVE);
  } catch {
    // sem armazenamento: vale até recarregar a página
  }
}
