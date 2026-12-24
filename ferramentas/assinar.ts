import { createHash, createHmac, randomUUID } from 'node:crypto';

export const versaoDe = (texto: string): string => createHash('sha256').update(texto).digest('hex');

/** Os cabeçalhos que o script da planilha manda (o mesmo cálculo está em google/site.gs). */
export function assinar(
  chave: string,
  caminho: string,
  corpo: Uint8Array | string,
  { hora = Date.now(), numero = randomUUID() }: { hora?: number; numero?: string } = {},
): Record<string, string> {
  const texto = ['site-v1', caminho, String(hora), numero, createHash('sha256').update(corpo).digest('hex')].join('\n');
  return {
    'Content-Type': 'application/octet-stream',
    'X-Site-Hora': String(hora),
    'X-Site-Numero': numero,
    'X-Site-Assinatura': createHmac('sha256', chave).update(texto).digest('hex'),
  };
}
