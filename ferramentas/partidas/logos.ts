/**
 * As logos dos times, que moram na própria fonte. Cada uma é aberta, diminuída e escrita de novo como um WebP pequeno: o que vai para o
 * site nunca é o arquivo original, e nunca é um SVG (um documento, que pode trazer programa). Uma que não der fica para depois, e o time
 * aparece com as iniciais: logo nenhuma para a rodada.
 */
import sharp, { type Metadata, type Sharp } from 'sharp';
import { type EnvioDasLogos, type EstadoParaOColetor, type LogoDoTimeOficial, MAXIMO_DA_LOGO_OFICIAL, QUADRO_DA_LOGO_OFICIAL } from '../../shared/partidas.ts';
import { Parada } from './falha.ts';
import type { Fonte } from './fonte.ts';

/** 5000 × 5000. A maior de hoje tem 9 milhões. Vale também para o SVG, que é desenhado aqui. */
const MAXIMO_DE_PONTOS = 25_000_000;
const TIPOS = new Set(['png', 'jpeg', 'webp', 'gif', 'heif', 'svg']);
const HORA = 60 * 60 * 1000;
/** A que já está no site é conferida uma vez por semana ("mudou?"); a que não deu, no dia seguinte. */
const DE_NOVO = { tem: 7 * 24 * HORA, naoTem: 20 * HORA } as const;

/** O WebP pequeno, ou null se não é uma imagem que dê para usar. */
export async function prepararLogo(bytes: Uint8Array): Promise<Uint8Array | null> {
  const { largura, altura } = QUADRO_DA_LOGO_OFICIAL;
  // um SVG comprimido abriria muito maior do que o limite do download, e sem passar pelo pedeCoisas
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) return null;
  try {
    const abrir = (mais: object = {}): Sharp => sharp(bytes, { limitInputPixels: MAXIMO_DE_PONTOS, failOn: 'error', ...mais });
    const dela: Metadata = await abrir().metadata();
    if (!TIPOS.has(dela.format ?? '') || !dela.width || !dela.height || dela.width * dela.height > MAXIMO_DE_PONTOS) return null;
    const svg = dela.format === 'svg';
    if (svg && pedeCoisas(bytes)) return null;
    // um SVG não tem tamanho: é desenhado já perto do que vai ser mostrado, e não maior
    const densidade = svg ? Math.min(2400, Math.max(1, Math.ceil(72 * Math.min(largura / dela.width, altura / dela.height)))) : null;
    const pronta = await abrir(densidade === null ? {} : { density: densidade })
      .rotate()
      .resize({ width: largura, height: altura, fit: 'inside', withoutEnlargement: !svg })
      .webp({ quality: 86 })
      .timeout({ seconds: 20 })
      .toBuffer();
    return pronta.length <= MAXIMO_DA_LOGO_OFICIAL ? new Uint8Array(pronta) : null;
  } catch {
    return null;
  }
}

/**
 * Um SVG que traz entidades, programa ou qualquer coisa que não seja desenho dele mesmo. Quem desenha já não busca nada de fora, mas nem
 * chega a tentar; e uma imagem embutida passaria por cima do limite de pontos.
 */
function pedeCoisas(bytes: Uint8Array): boolean {
  const texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return /<!ENTITY|<script|<foreignObject|@import/i.test(texto) || /\bhref\s*=\s*["'](?!\s*#)/i.test(texto) || /url\((?!\s*["']?\s*#)/i.test(texto);
}

export interface LogosDaRodada {
  lidas: EnvioDasLogos['logos'];
  novas: number;
  iguais: number;
  /** Não vieram, ou não deu para usar. */
  falharam: number;
}

/** `vistas`: as que as páginas desta rodada mostram. Busca só as que faltam, as que mudaram de lugar e as que já faz tempo que não se confere. */
export async function buscarLogos(fonte: Fonte, estado: Pick<EstadoParaOColetor, 'logos' | 'times' | 'hora'>, vistas: readonly LogoDoTimeOficial[], { continua, anotar }: { continua: () => boolean; anotar: (linha: string) => void }): Promise<LogosDaRodada> {
  const guardadas = new Map(estado.logos.map((l) => [l.caminho, l]));
  // (a de agora vale mais que a do site: o time pode ter trocado de logo)
  const caminhos = [...new Set(new Map([...estado.times, ...vistas].map((t) => [t.nome, t.logo])).values())].filter((caminho) => {
    const g = guardadas.get(caminho);
    return !g || estado.hora - g.vistaEm > (g.tem ? DE_NOVO.tem : DE_NOVO.naoTem);
  });
  const r: LogosDaRodada = { lidas: [], novas: 0, iguais: 0, falharam: 0 };
  for (const [i, caminho] of caminhos.entries()) {
    if (!continua()) break;
    const nome = `logo ${i + 1} de ${caminhos.length}`;
    const antes = guardadas.get(caminho);
    try {
      const { bytes, marca } = await fonte.pedirImagem(caminho, nome, antes?.tem ? antes.marca : null);
      const pronta = bytes && (await prepararLogo(bytes));
      if (bytes && !pronta) anotar(`${nome}: não é uma imagem que dê para usar`);
      if (!bytes) r.iguais += 1;
      else if (pronta) r.novas += 1;
      else r.falharam += 1;
      r.lidas.push({ caminho, marca: bytes && !pronta ? (antes?.marca ?? null) : marca, imagem: pronta && Buffer.from(pronta).toString('base64') });
    } catch (erro) {
      if (!(erro instanceof Parada)) throw erro;
      anotar(`${nome}: ${erro.message}`);
      r.falharam += 1;
      r.lidas.push({ caminho, marca: antes?.marca ?? null, imagem: null });
      // a fonte recusou, ou caiu: as outras ficam para a próxima rodada
      if (erro.codigo === 'negado' || erro.codigo === 'rede' || erro.espera || (erro.http ?? 0) >= 500) break;
    }
  }
  return r;
}
