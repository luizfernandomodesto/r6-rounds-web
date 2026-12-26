/** As contas da entrega de um arquivo: que parte dele foi pedida e com que nome ele é salvo. */

/** O máximo de cada resposta a um pedido de parte: um vídeo parado no meio não deixa a conexão aberta. */
export const PARTE = 4 * 1024 * 1024;

/**
 * O pedido de uma parte ("bytes=0-99", "bytes=100-", "bytes=-100"), com no máximo PARTE por vez: o navegador pede o resto quando precisa.
 * null = manda o arquivo inteiro (é o que a regra diz para o que não se entende); "fora" = começa depois do fim.
 */
export function lerFaixa(pedido: string, tamanho: number): { de: number; ate: number } | 'fora' | null {
  const [, primeiro = '', ultimo = ''] = /^bytes=(\d{0,15})-(\d{0,15})$/i.exec(pedido.trim()) ?? [];
  if (primeiro === '' && ultimo === '') return null;
  const de = primeiro === '' ? Math.max(0, tamanho - Number(ultimo)) : Number(primeiro);
  const ate = primeiro === '' || ultimo === '' ? tamanho - 1 : Number(ultimo);
  if (primeiro !== '' && ultimo !== '' && ate < de) return null;
  if (de >= tamanho) return 'fora';
  return { de, ate: Math.min(ate, tamanho - 1, de + PARTE - 1) };
}

/** As extensões de cada formato; a primeira é a que vale quando o nome não tem nenhuma delas. */
const EXTENSOES: Readonly<Record<string, readonly string[]>> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/gif': ['gif'],
  'image/webp': ['webp'],
  'application/pdf': ['pdf'],
  'video/webm': ['webm', 'mkv'],
  'video/mp4': ['mp4', 'm4v', 'mov'],
};
/** As fotos que o site refaz em outro formato antes de mandar: o nome chega com a extensão antiga. */
const REFEITAS: readonly string[] = ['heic', 'heif', 'avif', 'bmp', 'tif', 'tiff'];

/** Abre na própria página e, se a pessoa salvar, sai com o nome dela e a extensão do que o arquivo é de verdade. */
export function disposicao(nome: string, formato: string): string {
  const certas = EXTENSOES[formato]!;
  const extensao = /\.(\w+)$/.exec(nome)?.[1]?.toLowerCase() ?? '';
  const outra = [REFEITAS, ...Object.values(EXTENSOES)].some((e) => e.includes(extensao));
  const salvo = certas.includes(extensao) ? nome : `${outra ? nome.slice(0, -extensao.length - 1) : nome}.${certas[0]}`;
  // o nome simples só com letras comuns; o de verdade vai no filename*, com tudo escapado: nada nele quebra o cabeçalho
  const simples = salvo.replace(/[^\w .()-]/g, '_');
  const inteiro = encodeURIComponent(salvo).replace(/['()*]/g, (x) => `%${x.charCodeAt(0).toString(16).toUpperCase()}`);
  return `inline; filename="${simples}"; filename*=UTF-8''${inteiro}`;
}
