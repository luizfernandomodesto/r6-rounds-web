import { gunzipSync } from 'node:zlib';
import type { RespostaDoEnvioDosStats, RespostaStats } from '../shared/stats';
import type { Banco } from './banco';
import { sha256 } from './cripto';
import { exigirAssinatura } from './dados';
import { CABECALHOS_DOS_DADOS, type Contexto, Recusa } from './pedido';
import { quemOlha } from './sessoes';

const MAXIMO_COMPRIMIDO = 4 * 1024 * 1024;
const MAXIMO_ABERTO = 20 * 1024 * 1024;

interface LinhaDoStats extends Record<string, string | number | ArrayBuffer> {
  versao: string;
  corpo: ArrayBuffer;
  tamanho: number;
  recebido_em: number;
}

export async function gravarStats(b: Banco, c: Contexto): Promise<Response> {
  const { corpo } = await exigirAssinatura(b, c, MAXIMO_COMPRIMIDO, 'stats');

  let aberto: Buffer;
  try {
    aberto = gunzipSync(corpo, { maxOutputLength: MAXIMO_ABERTO });
  } catch (erro) {
    throw new Recusa((erro as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'grande_demais' : 'formato');
  }

  try {
    JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(aberto));
  } catch {
    throw new Recusa('formato');
  }

  const versao = sha256(aberto).toString('hex');
  const resposta = b.transacao((): RespostaDoEnvioDosStats => {
    const atual = b.um<{ versao: string }>('SELECT versao FROM stats WHERE id = 1');
    if (atual?.versao === versao) return { situacao: 'sem_mudanca', tamanho: aberto.byteLength };

    b.rodar(
      `INSERT INTO stats (id, versao, corpo, tamanho, recebido_em) VALUES (1, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET versao = excluded.versao, corpo = excluded.corpo, tamanho = excluded.tamanho, recebido_em = excluded.recebido_em`,
      versao,
      corpo.slice().buffer,
      aberto.byteLength,
      b.agora(),
    );
    b.anotar('stats_recebidos', { detalhe: { tamanho: aberto.byteLength } });
    return { situacao: 'gravada', tamanho: aberto.byteLength };
  });

  return c.json(resposta);
}

export function lerStats(b: Banco, c: Contexto): Response {
  quemOlha(b, c, { renovar: false });
  const atual = b.um<LinhaDoStats>('SELECT versao, corpo, tamanho, recebido_em FROM stats WHERE id = 1');
  if (!atual) throw new Recusa('sem_dados');

  const cabecalhos = new Headers(CABECALHOS_DOS_DADOS);
  cabecalhos.set('ETag', `"${atual.versao}"`);
  cabecalhos.set('X-Recebida-Em', String(atual.recebido_em));

  const pedidas = (c.req.header('If-None-Match') ?? '').split(',').map((v) => v.trim().replace(/^W\//, ''));
  if (pedidas.includes(`"${atual.versao}"`)) return new Response(null, { status: 304, headers: cabecalhos });

  cabecalhos.set('Content-Type', 'application/json; charset=utf-8');
  cabecalhos.set('Content-Encoding', 'gzip');
  return new Response(new Uint8Array(atual.corpo) as BodyInit, { headers: cabecalhos, encodeBody: 'manual' });
}

export function situacaoDosStats(b: Banco): RespostaStats {
  const atual = b.um<{ versao: string; recebido_em: number }>('SELECT versao, recebido_em FROM stats WHERE id = 1');
  return { versao: atual?.versao ?? null, recebidoEm: atual?.recebido_em ?? null };
}
