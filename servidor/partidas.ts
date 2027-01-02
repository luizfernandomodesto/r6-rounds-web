import { gunzipSync } from 'node:zlib';
import type { Papel } from '../shared/contrato';
import {
  abrirPartida, atrasadaDepoisDe, COMO_COMBINAR, type ConfigDasPartidas, CONFIG_INICIAL, conferirPartida, type ContagemDaFonte, doFormatoAntigo, ehCaminhoDeLogo, type EnvioDasPartidas,
  type EstadoParaOColetor, estaNoFiltro, type FalhaDoColetor, FALHAS_DO_COLETOR, fonteEncolheu, FORMATO_DAS_PARTIDAS, FORMATO_DO_HASH, FORMATO_DO_ID, type GravacaoDasPartidas, type LigaDoCampeonato, LIMITES_DA_CONFIG,
  type MarcaDaPagina, MAXIMO_DA_LOGO_OFICIAL, MAXIMO_DE_LIGAS, MAXIMO_DE_LOGOS_POR_ENVIO, MAXIMO_DE_NOMES_NO_FILTRO, MAXIMO_DE_PARTIDAS_POR_ENVIO, MAXIMO_DE_TIMES_POR_ENVIO, MAXIMO_DE_TORTAS, MAXIMO_DO_TEXTO_DA_PARTIDA,
  type Partida, QUADRO_DA_LOGO_OFICIAL, type RespostaAdminPartidas, type RespostaDaPartida, type RespostaDoEnvioDasPartidas, type RespostaLogosOficiais, type RespostaPartidas, semPerder,
  type SituacaoDaSincronizacao, temFiltro,
} from '../shared/partidas';
import { estaAVista } from '../shared/visao';
import type { Banco } from './banco';
import { deTexto, emBase64, sha256 } from './cripto';
import { ajustesDaChave, exigirAssinatura } from './dados';
import { conferirImagem } from './imagem';
import { type Contexto, lerCampos, pais, Recusa } from './pedido';
import { exigirAdministrador, quemOlha } from './sessoes';
import { escondidosDe } from './visao';

/**
 * As partidas oficiais. Quem lê a fonte é o coletor (ferramentas/partidas), que roda no GitHub e manda para cá assinado. O filtro (que
 * campeonatos, que times) fica só neste banco: o repositório e os registros do GitHub são públicos.
 */

/** Cada partida tem uns 4 KB. */
const MAXIMO_COMPRIMIDO = 1024 * 1024;
const MAXIMO_ABERTO = 4 * 1024 * 1024;
/** Quantas gravações dá para desfazer, uma depois da outra. */
const GRAVACOES_GUARDADAS = 10;
/** Todas as logos juntas: quem abre a tela baixa as dos times que aparecem nela. As de hoje somam menos de 500 KB. */
const MAXIMO_DAS_LOGOS = 2 * 1024 * 1024;

interface LinhaDaPartida extends Record<string, string | number | null> {
  id: string;
  dia: string;
  corpo: string;
  hash: string;
  indice: string;
  marca: string | null;
  lida_em: number;
}

// ---------------------------------------------------------------- o que fica nos ajustes

/** O que a última rodada que deu certo contou. */
interface Rodada {
  /** A última que leu tudo; null = até agora só houve parciais. */
  quando: number | null;
  /** null = a gravação que a contou foi desfeita. */
  fonte: ContagemDaFonte | null;
  sumidas: number;
  /** O filtro mudou depois dela, ou ela foi desfeita: o que ela contou não vale para o que o site tem agora. */
  outroFiltro?: boolean;
  faltam: number;
  semPartida: string[];
  invalidas: number;
  tortas?: string[];
}
type Regua = Pick<Rodada, 'fonte' | 'sumidas'>;
interface Ajustes {
  partidas_config: ConfigDasPartidas;
  partidas_rodada: Rodada;
  /** `parcial`: o que já tinha sido lido entrou; sem isso, a rodada não gravou nada. */
  partidas_falha: NonNullable<SituacaoDaSincronizacao['falha']> & { parcial?: true };
  partidas_ligas: LigaDoCampeonato[];
  partidas_pausa: NonNullable<SituacaoDaSincronizacao['pausa']>;
  /** As lidas antes desta hora têm que ser lidas de novo. */
  partidas_reler: number;
  partidas_base: number;
  /** O último envio aceito, e o que o site respondeu: se a resposta se perdeu, o coletor manda o mesmo outra vez. */
  partidas_envio: { sha: string; base: number; resposta: RespostaDoEnvioDasPartidas };
}
function ler<N extends keyof Ajustes>(b: Banco, nome: N): Ajustes[N] | null {
  const guardado = b.lerAjuste(nome);
  return guardado === null ? null : (JSON.parse(guardado) as Ajustes[N]);
}
const gravar = <N extends keyof Ajustes>(b: Banco, nome: N, valor: Ajustes[N] | null): void => b.gravarAjuste(nome, valor === null ? null : JSON.stringify(valor));

const configDe = (b: Banco): ConfigDasPartidas => ({ ...CONFIG_INICIAL, ...ler(b, 'partidas_config') });
const ultimaGravacao = (b: Banco): GravacaoDasPartidas | null =>
  b.um<GravacaoDasPartidas & Record<string, number>>('SELECT id, quando, novas, atualizadas FROM gravacoes_de_partidas ORDER BY id DESC LIMIT 1');
/** Anda a cada gravação e a cada vez que uma é desfeita: um envio que começou antes disso é velho. */
const baseDe = (b: Banco): number => ler(b, 'partidas_base') ?? 0;
const andarBase = (b: Banco): void => gravar(b, 'partidas_base', baseDe(b) + 1);

// ---------------------------------------------------------------- o coletor

/** O que o coletor precisa para saber o que ler. Não muda nada aqui: o ensaio (--dry-run) também passa por ele. */
export async function estadoParaOColetor(b: Banco, c: Contexto): Promise<Response> {
  await exigirAssinatura(b, c, 1024, 'partidas');
  const rodada = ler(b, 'partidas_rodada');
  const resposta: EstadoParaOColetor = {
    pausada: ler(b, 'partidas_pausa') !== null,
    config: configDe(b),
    base: baseDe(b),
    relerAntesDe: ler(b, 'partidas_reler') ?? 0,
    hora: b.agora(),
    sucessoEm: rodada?.quando ?? null,
    fonte: rodada?.fonte ?? null,
    sumidas: rodada?.sumidas ?? 0,
    tortas: rodada?.tortas ?? [],
    times: b.todos<{ nome: string; logo: string }>('SELECT nome, logo FROM times_das_partidas'),
    logos: b
      .todos<{ caminho: string; marca: string | null; vistaEm: number; tem: number }>('SELECT caminho, marca, vista_em AS vistaEm, conteudo IS NOT NULL AS tem FROM logos_das_partidas')
      .map((l) => ({ ...l, marca: l.marca === null ? null : (JSON.parse(l.marca) as MarcaDaPagina), tem: l.tem === 1 })),
    partidas: b.todos<LinhaDaPartida>('SELECT * FROM partidas').map((l) => {
      const { mapas, veto, numeros, jogadores } = abrirPartida(l.corpo);
      return {
        id: l.id, hash: l.hash, indice: l.indice, lidaEm: l.lida_em,
        tem: { mapas: mapas.length > 0, veto: veto.length > 0, numeros: numeros.length > 0, jogadores: jogadores.length > 0 },
        ...(doFormatoAntigo(l.corpo) && { antiga: true as const }),
        ...(l.marca !== null && { marca: JSON.parse(l.marca) as MarcaDaPagina }),
      };
    }),
  };
  return c.json(resposta);
}

/** O que uma rodada leu. Ou entra tudo, ou nada muda; repetir o mesmo envio não grava nada de novo. */
export async function gravarPartidas(b: Banco, c: Contexto): Promise<Response> {
  const { corpo } = await exigirAssinatura(b, c, MAXIMO_COMPRIMIDO, 'partidas');
  const envio = conferirEnvio(corpo);
  const sha = sha256(corpo).toString('hex');
  return c.json(
    b.transacao(() => {
      const ultimo = ler(b, 'partidas_envio');
      if (ultimo?.sha === sha && ultimo.base === baseDe(b)) return ultimo.resposta;
      const resposta = guardar(b, envio);
      gravar(b, 'partidas_envio', { sha, base: baseDe(b), resposta });
      return resposta;
    }),
  );
}

function guardar(b: Banco, envio: EnvioDasPartidas): RespostaDoEnvioDasPartidas {
  // o administrador pausou, ou desfez, enquanto o coletor lia: o que ele traz já não vale
  if (ler(b, 'partidas_pausa')) throw new Recusa('estado_errado');
  if (envio.base !== baseDe(b)) throw new Recusa('velha');
  const anterior = ler(b, 'partidas_rodada');
  if (anterior?.fonte && !envio.aceitarQueda && fonteEncolheu(anterior.fonte, envio.fonte)) throw new Recusa('muito_menor');

  const agora = b.agora();
  if (envio.hora > agora) throw new Recusa('formato');
  const novas: EnvioDasPartidas['lidas'] = [];
  const mudadas: { lida: EnvioDasPartidas['lidas'][number]; antes: LinhaDaPartida }[] = [];
  let inalteradas = 0;
  for (const veio of envio.lidas) {
    const antes = b.um<LinhaDaPartida>('SELECT * FROM partidas WHERE id = ?', veio.partida.id);
    // o que o site já tem não some porque a página veio pela metade
    const partida = antes ? semPerder(abrirPartida(antes.corpo), veio.partida, veio.comErro) : veio.partida;
    // (ficou algo de antes: o hash do índice também, para a página ser aberta de novo até vir inteira)
    const lida = { ...veio, partida, indice: antes && JSON.stringify(partida) !== JSON.stringify(veio.partida) ? antes.indice : veio.indice };
    if (!antes) novas.push(lida);
    else if (antes.corpo !== JSON.stringify(lida.partida)) mudadas.push({ lida, antes });
    else {
      inalteradas += 1;
      b.rodar('UPDATE partidas SET indice = ?, marca = ?, lida_em = ? WHERE id = ?', lida.indice, lida.marca && JSON.stringify(lida.marca), envio.hora, antes.id);
    }
  }
  for (const { id, indice } of envio.conferidas) {
    if (!b.um('SELECT 1 AS sim FROM partidas WHERE id = ?', id)) throw new Recusa('formato');
    inalteradas += 1;
    b.rodar('UPDATE partidas SET indice = ?, lida_em = ? WHERE id = ?', indice, envio.hora, id);
  }
  if (novas.length + mudadas.length > 0) {
    const { id: gravacao } = b.um<{ id: number }>('INSERT INTO gravacoes_de_partidas (quando, novas, atualizadas, regua) VALUES (?, ?, ?, ?) RETURNING id', agora, novas.length, mudadas.length, JSON.stringify({ fonte: anterior?.fonte ?? null, sumidas: anterior?.sumidas ?? 0 } satisfies Regua))!;
    for (const { partida } of novas) b.rodar('INSERT INTO partidas_de_antes (gravacao, id) VALUES (?, ?)', gravacao, partida.id);
    for (const { antes: a } of mudadas) {
      b.rodar('INSERT INTO partidas_de_antes (gravacao, id, dia, corpo, hash, indice, marca, lida_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', gravacao, a.id, a.dia, a.corpo, a.hash, a.indice, a.marca, a.lida_em);
    }
    for (const { partida, indice, marca } of [...novas, ...mudadas.map((m) => m.lida)]) {
      const texto = JSON.stringify(partida);
      b.rodar('INSERT OR REPLACE INTO partidas (id, dia, corpo, hash, indice, marca, lida_em) VALUES (?, ?, ?, ?, ?, ?, ?)', partida.id, partida.dia, texto, hashDe(texto), indice, marca && JSON.stringify(marca), envio.hora);
    }
    andarBase(b);
    b.rodar('DELETE FROM gravacoes_de_partidas WHERE id NOT IN (SELECT id FROM gravacoes_de_partidas ORDER BY id DESC LIMIT ?)', GRAVACOES_GUARDADAS);
  }
  gravar(b, 'partidas_rodada', {
    quando: envio.parcial ? (anterior?.quando ?? null) : agora, fonte: envio.fonte, sumidas: envio.sumidas, faltam: envio.faltam, semPartida: envio.semPartida, invalidas: envio.invalidas, tortas: envio.tortas,
  });
  for (const { nome, logo } of envio.times) apontarLogo(b, nome, logo);
  const ligas = new Map([...(ler(b, 'partidas_ligas') ?? []), ...envio.ligas].map((l) => [l.campeonato, l]));
  gravar(b, 'partidas_ligas', [...ligas.values()].slice(-2 * MAXIMO_DE_LIGAS));
  // (só o pedido que esta rodada conhecia: outro, feito enquanto ela lia, continua valendo)
  if (envio.faltam === 0 && ler(b, 'partidas_reler') === envio.relerAntesDe) gravar(b, 'partidas_reler', null);
  if (envio.parcial) porFalha(b, { ...envio.parcial, quando: agora, parcial: true });
  else {
    if (ler(b, 'partidas_falha')) b.anotar('partidas_voltaram');
    gravar(b, 'partidas_falha', null);
  }
  return { novas: novas.length, atualizadas: mudadas.length, inalteradas };
}

const hashDe = (texto: string): string => sha256(texto).toString('hex');

/** O time passa a usar a logo deste caminho. Se ele mudou, a imagem de antes vai junto, até a nova chegar. */
function apontarLogo(b: Banco, nome: string, logo: string): void {
  b.rodar(
    `INSERT OR IGNORE INTO logos_das_partidas (caminho, conteudo, vista_em)
     SELECT ?, l.conteudo, 0 FROM times_das_partidas t JOIN logos_das_partidas l ON l.caminho = t.logo WHERE t.nome = ? AND l.conteudo IS NOT NULL`,
    logo, nome,
  );
  b.rodar('INSERT OR REPLACE INTO times_das_partidas (nome, logo) VALUES (?, ?)', nome, logo);
}

/** O mesmo problema entra no registro uma vez só. */
function porFalha(b: Banco, falha: Ajustes['partidas_falha']): void {
  if (ler(b, 'partidas_falha')?.codigo !== falha.codigo) b.anotar('partidas_falharam', { detalhe: { codigo: falha.codigo } });
  gravar(b, 'partidas_falha', falha);
}

/**
 * As logos que a rodada trouxe, depois das partidas. Só as troca: desfazer uma gravação de partidas não mexe nelas, e a que não veio fica
 * como estava. Um caminho que nenhum time usa mais sai.
 */
export async function gravarLogosDasPartidas(b: Banco, c: Contexto): Promise<Response> {
  const { corpo } = await exigirAssinatura(b, c, 2 * MAXIMO_COMPRIMIDO, 'partidas');
  const envio = conferirEnvioDasLogos(corpo);
  b.transacao(() => {
    if (ler(b, 'partidas_pausa')) throw new Recusa('estado_errado');
    if (envio.hora > b.agora()) throw new Recusa('formato');
    for (const { caminho, marca, bytes } of envio.logos) {
      b.rodar(
        `INSERT INTO logos_das_partidas (caminho, marca, conteudo, vista_em) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT (caminho) DO UPDATE SET marca = ?2, conteudo = COALESCE(?3, conteudo), vista_em = ?4`,
        caminho, marca && JSON.stringify(marca), bytes && bytes.slice().buffer, envio.hora,
      );
    }
    b.rodar('DELETE FROM logos_das_partidas WHERE caminho NOT IN (SELECT logo FROM times_das_partidas)');
    if (b.um<{ n: number }>('SELECT COALESCE(SUM(length(conteudo)), 0) AS n FROM logos_das_partidas')!.n > MAXIMO_DAS_LOGOS) throw new Recusa('logos_cheias');
  });
  return c.json({ ok: true });
}

/** A rodada parou sem gravar nada, e o coletor diz por quê. */
export async function anotarFalha(b: Banco, c: Contexto): Promise<Response> {
  const { corpo } = await exigirAssinatura(b, c, 1024, 'partidas');
  const { codigo: qual, http } = motivo(abrirJson(corpo));
  // (uma mais velha que a última que deu certo não existe: o coletor roda um de cada vez)
  b.transacao(() => porFalha(b, { codigo: qual, http, quando: b.agora() }));
  return c.json({ ok: true });
}

// ---------------------------------------------------------------- conferir o que chega

function abrirJson(corpo: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(corpo));
  } catch {
    throw new Recusa('formato');
  }
}
function objeto(x: unknown): Record<string, unknown> {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Recusa('formato');
  return x as Record<string, unknown>;
}
function lista(x: unknown, maximo: number): unknown[] {
  if (!Array.isArray(x) || x.length > maximo) throw new Recusa('formato');
  return x;
}
const ehHora = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;
const ehInteiro = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 10_000_000;
function inteiro(x: unknown): number {
  if (!ehInteiro(x)) throw new Recusa('formato');
  return x;
}
function hash(x: unknown): string {
  if (typeof x !== 'string' || !FORMATO_DO_HASH.test(x)) throw new Recusa('formato');
  return x;
}
function marca(x: unknown): MarcaDaPagina | null {
  if (x === null) return null;
  const { etag, modificada } = objeto(x);
  if (![etag, modificada].every((v) => v === undefined || (typeof v === 'string' && v.length <= 200))) throw new Recusa('formato');
  return { ...(etag !== undefined && { etag: etag as string }), ...(modificada !== undefined && { modificada: modificada as string }) };
}

function motivo(x: unknown): { codigo: FalhaDoColetor; http: number | null } {
  const { codigo, http } = objeto(x);
  const qual = FALHAS_DO_COLETOR.find((f) => f === codigo);
  if (!qual || !(http === null || (ehInteiro(http) && http <= 599))) throw new Recusa('formato');
  return { codigo: qual, http };
}
const ehNome = (x: unknown): x is string => typeof x === 'string' && x.trim() !== '' && x.length <= MAXIMO_DO_TEXTO_DA_PARTIDA;
function liga(x: unknown): LigaDoCampeonato {
  const { campeonato, liga: nome, temporada } = objeto(x);
  if (!ehNome(campeonato) || !ehNome(nome) || !(temporada === null || (ehInteiro(temporada) && temporada <= 2100))) throw new Recusa('formato');
  return { campeonato, liga: nome, temporada };
}
function descomprimir(corpo: Uint8Array): Record<string, unknown> {
  let aberto: Uint8Array;
  try {
    aberto = gunzipSync(corpo, { maxOutputLength: MAXIMO_ABERTO });
  } catch (erro) {
    throw new Recusa((erro as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE' ? 'grande_demais' : 'formato');
  }
  return objeto(abrirJson(aberto));
}

/** A imagem é conferida toda de novo: só entra um WebP parado, dentro do quadro. */
function conferirEnvioDasLogos(corpo: Uint8Array): { hora: number; logos: { caminho: string; marca: MarcaDaPagina | null; bytes: Uint8Array | null }[] } {
  const e = descomprimir(corpo);
  if (e.formato !== FORMATO_DAS_PARTIDAS || !ehHora(e.hora)) throw new Recusa('formato');
  const logos = lista(e.logos, MAXIMO_DE_LOGOS_POR_ENVIO).map((x) => {
    const { caminho, marca: dela, imagem } = objeto(x);
    if (!ehCaminhoDeLogo(caminho) || !(imagem === null || (typeof imagem === 'string' && imagem.length <= 2 * MAXIMO_DA_LOGO_OFICIAL))) throw new Recusa('formato');
    const bytes = imagem === null ? null : deTexto(imagem);
    if (bytes === null) return { caminho, marca: marca(dela), bytes };
    const conferida = bytes.length <= MAXIMO_DA_LOGO_OFICIAL ? conferirImagem(bytes, QUADRO_DA_LOGO_OFICIAL) : null;
    if (conferida?.tipo !== 'image/webp') throw new Recusa('imagem_invalida');
    return { caminho, marca: marca(dela), bytes: conferida.bytes };
  });
  return { hora: e.hora, logos };
}

function conferirEnvio(corpo: Uint8Array): EnvioDasPartidas {
  const e = descomprimir(corpo);
  if (e.formato !== FORMATO_DAS_PARTIDAS || typeof e.aceitarQueda !== 'boolean' || !ehHora(e.hora) || !ehHora(e.relerAntesDe)) throw new Recusa('formato');
  const lidas = lista(e.lidas, MAXIMO_DE_PARTIDAS_POR_ENVIO).map((x) => {
    const l = objeto(x);
    const partida = conferirPartida(l.partida);
    if (!partida || typeof l.comErro !== 'boolean') throw new Recusa('formato');
    return { partida, indice: hash(l.indice), marca: marca(l.marca), comErro: l.comErro };
  });
  const conferidas = lista(e.conferidas, MAXIMO_DE_PARTIDAS_POR_ENVIO).map((x) => {
    const { id, indice } = objeto(x);
    if (typeof id !== 'string' || !FORMATO_DO_ID.test(id)) throw new Recusa('formato');
    return { id, indice: hash(indice) };
  });
  const ids = [...lidas.map((l) => l.partida.id), ...conferidas.map((x) => x.id)];
  if (new Set(ids).size !== ids.length) throw new Recusa('formato');
  const f = objeto(e.fonte);
  const fonte = { partidas: inteiro(f.partidas), mapas: inteiro(f.mapas), bans: inteiro(f.bans) };
  if (fonte.partidas === 0) throw new Recusa('vazia');
  const semPartida = lista(e.semPartida, 2 * MAXIMO_DE_NOMES_NO_FILTRO);
  if (!semPartida.every((n) => typeof n === 'string' && n.length <= MAXIMO_DO_TEXTO_DA_PARTIDA)) throw new Recusa('formato');
  const times = lista(e.times, MAXIMO_DE_TIMES_POR_ENVIO).map((x) => {
    const { nome, logo } = objeto(x);
    if (!ehNome(nome) || !ehCaminhoDeLogo(logo)) throw new Recusa('formato');
    return { nome, logo };
  });
  const tortas = lista(e.tortas, MAXIMO_DE_TORTAS);
  if (!tortas.every((id) => typeof id === 'string' && FORMATO_DO_ID.test(id))) throw new Recusa('formato');
  return {
    formato: FORMATO_DAS_PARTIDAS, base: inteiro(e.base), hora: e.hora, relerAntesDe: e.relerAntesDe, lidas, conferidas, fonte, sumidas: inteiro(e.sumidas), noFiltro: inteiro(e.noFiltro), faltam: inteiro(e.faltam),
    semPartida: semPartida as string[], invalidas: inteiro(e.invalidas), tortas: tortas as string[], ligas: lista(e.ligas, MAXIMO_DE_LIGAS).map(liga), times,
    parcial: e.parcial === null ? null : motivo(e.parcial), aceitarQueda: e.aceitarQueda,
  };
}

// ---------------------------------------------------------------- o que as pessoas leem

const ve = (b: Banco, papel: Papel) => {
  const escondidos = new Set(escondidosDe(b, papel));
  return { lista: estaAVista(escondidos, 'partidas.lista'), veto: estaAVista(escondidos, 'partidas.veto'), jogadores: estaAVista(escondidos, 'partidas.jogadores') };
};

/**
 * As guardadas que estão no filtro de agora, da mais nova para a mais velha: tirar um campeonato dele tira as partidas da tela na hora,
 * e pôr de volta traz sem ler de novo. Sem filtro nenhum, nenhuma.
 */
function noFiltro(b: Banco): Partida[] {
  const config = configDe(b);
  const todas = b.todos<{ corpo: string }>('SELECT corpo FROM partidas ORDER BY dia DESC').map((l) => abrirPartida(l.corpo));
  return todas.filter((p) => estaNoFiltro(config, p)).sort((x, y) => y.dia.localeCompare(x.dia) || y.ordem - x.ordem);
}

const timesDe = (partidas: readonly Partida[]): string[] => [...new Set(partidas.flatMap((p) => [p.time1, p.time2]))];

export function lerPartidas(b: Banco, c: Contexto): Response {
  const { papel } = quemOlha(b, c).pessoa;
  if (!ve(b, papel).lista) throw new Recusa('nao_existe');
  const partidas = noFiltro(b);
  const campeonatos = new Set(partidas.map((p) => p.campeonato));
  const resposta: RespostaPartidas = {
    partidas: partidas.map(({ veto: _, numeros: __, jogadores: ___, ...p }) => p),
    ligas: (ler(b, 'partidas_ligas') ?? []).filter((l) => campeonatos.has(l.campeonato)),
  };
  if (papel === 'admin') resposta.situacao = situacaoDe(b);
  return c.json(resposta);
}

/** As logos dos times da lista, todas de uma vez e dentro da resposta: a porta é a mesma da lista, e o navegador não guarda cópia. */
export function lerLogosDasPartidas(b: Banco, c: Contexto): Response {
  if (!ve(b, quemOlha(b, c, { renovar: false }).pessoa.papel).lista) throw new Recusa('nao_existe');
  const naLista = new Set(timesDe(noFiltro(b)));
  const logos = b
    .todos<{ nome: string; conteudo: ArrayBuffer }>('SELECT t.nome, l.conteudo FROM times_das_partidas t JOIN logos_das_partidas l ON l.caminho = t.logo WHERE l.conteudo IS NOT NULL')
    .filter((l) => naLista.has(l.nome));
  const resposta: RespostaLogosOficiais = { logos: Object.fromEntries(logos.map((l) => [l.nome, `data:image/webp;base64,${emBase64(new Uint8Array(l.conteudo))}`])) };
  return c.json(resposta);
}

export function lerPartida(b: Banco, c: Contexto, id: string): Response {
  const aVista = ve(b, quemOlha(b, c).pessoa.papel);
  // a que saiu do filtro não aparece na lista, e também não se abre pelo endereço
  const linha = aVista.lista ? b.um<{ corpo: string }>('SELECT corpo FROM partidas WHERE id = ?', id) : null;
  const partida = linha && abrirPartida(linha.corpo);
  if (!partida || !estaNoFiltro(configDe(b), partida)) throw new Recusa('nao_existe');
  const resposta: RespostaDaPartida = {
    partida: { ...partida, veto: aVista.veto ? partida.veto : null, numeros: aVista.jogadores ? partida.numeros : null, jogadores: aVista.jogadores ? partida.jogadores : null },
  };
  return c.json(resposta);
}

// ---------------------------------------------------------------- o administrador

function situacaoDe(b: Banco): SituacaoDaSincronizacao {
  const [rodada, falha, pausa, config] = [ler(b, 'partidas_rodada'), ler(b, 'partidas_falha'), ler(b, 'partidas_pausa'), configDe(b)];
  const fase = (): SituacaoDaSincronizacao['fase'] => {
    if (pausa) return 'pausada'; // primeiro: foi de propósito, e nada do que vem depois é um problema enquanto ela durar
    if (b.lerAjuste(ajustesDaChave('partidas').sal) === null) return 'sem_chave';
    if (!temFiltro(config)) return 'sem_filtro';
    if (falha) return falha.parcial ? 'parcial' : 'falhou';
    if (!rodada || rodada.quando === null) return 'nunca';
    if (b.agora() - rodada.quando > atrasadaDepoisDe(config.intervalo)) return 'atrasada';
    if (rodada.outroFiltro) return 'filtro_novo';
    return rodada.faltam > 0 ? 'carregando' : 'em_dia';
  };
  return {
    fase: fase(), sucessoEm: rodada?.quando ?? null, falha: falha && { codigo: falha.codigo, http: falha.http, quando: falha.quando }, pausa, faltam: rodada?.outroFiltro ? 0 : (rodada?.faltam ?? 0),
  };
}

export function painelDasPartidas(b: Banco): RespostaAdminPartidas {
  const rodada = ler(b, 'partidas_rodada');
  const criadaEm = b.lerAjuste(ajustesDaChave('partidas').em);
  return {
    situacao: situacaoDe(b),
    config: configDe(b),
    guardadas: noFiltro(b).length,
    semPartida: rodada?.outroFiltro ? [] : (rodada?.semPartida ?? []),
    invalidas: rodada?.outroFiltro ? 0 : (rodada?.invalidas ?? 0),
    ultima: ultimaGravacao(b),
    relendo: ler(b, 'partidas_reler') !== null,
    chave: { existe: criadaEm !== null, criadaEm: criadaEm === null ? null : Number(criadaEm) },
  };
}

/** Uma lista escrita num campo só, um nome por linha. "-" = nenhum. */
function nomesDoCampo(campo: 'campeonatos' | 'times', texto: string): string[] {
  const nomes = [...new Set((texto === '-' ? '' : texto).split('\n').map((n) => n.replace(/\s+/g, ' ').trim()).filter(Boolean))];
  // (um nome só com sinais não é o de ninguém)
  if (nomes.length > MAXIMO_DE_NOMES_NO_FILTRO || nomes.some((n) => n.length > MAXIMO_DO_TEXTO_DA_PARTIDA || !/[\p{L}\p{N}]/u.test(n))) throw new Recusa('campo_invalido', { campo });
  return nomes;
}

/** O que a rodada parcial deixou pela metade já não diz nada sobre o que o site tem agora. */
function esquecerParcial(b: Banco): void {
  if (ler(b, 'partidas_falha')?.parcial) gravar(b, 'partidas_falha', null);
}

export async function mudarConfigDasPartidas(b: Banco, c: Contexto): Promise<Response> {
  const campos = await lerCampos(c, { tudo: 3, campeonatos: 1500, times: 1500, combinar: 10, dias: 4, pausa: 5, teto: 3, intervalo: 3 });
  const combinar = COMO_COMBINAR.find((x) => x === campos.combinar);
  if (!combinar) throw new Recusa('campo_invalido', { campo: 'combinar' });
  const numero = (campo: keyof typeof LIMITES_DA_CONFIG): number => {
    const n = /^\d+$/.test(campos[campo]) ? Number(campos[campo]) : NaN;
    const [minimo, maximo] = LIMITES_DA_CONFIG[campo];
    if (!(n >= minimo && n <= maximo)) throw new Recusa('campo_invalido', { campo });
    return n;
  };
  if (campos.tudo !== 'sim' && campos.tudo !== 'nao') throw new Recusa('campo_invalido', { campo: 'tudo' });
  const config: ConfigDasPartidas = {
    tudo: campos.tudo === 'sim',
    campeonatos: nomesDoCampo('campeonatos', campos.campeonatos), times: nomesDoCampo('times', campos.times), combinar,
    dias: campos.dias === '-' ? null : numero('dias'), pausa: numero('pausa'), teto: numero('teto'), intervalo: numero('intervalo'),
  };
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const antes = configDe(b);
    if (JSON.stringify(antes) === JSON.stringify(config)) return;
    gravar(b, 'partidas_config', config);
    // (com todas, as listas não valem: mexer nelas não muda o filtro)
    const filtro = ({ tudo, campeonatos, times, combinar, dias }: ConfigDasPartidas): string => JSON.stringify(tudo ? [dias] : [campeonatos, times, combinar, dias]);
    if (filtro(antes) !== filtro(config)) {
      // a rodada que estiver lendo agora é do filtro velho, e o que a última contou também
      andarBase(b);
      const rodada = ler(b, 'partidas_rodada');
      if (rodada) gravar(b, 'partidas_rodada', { ...rodada, outroFiltro: true });
      esquecerParcial(b);
    }
    // (os nomes do filtro não vão para o registro: ele só diz que mudou)
    b.anotar('mudou_filtro_partidas', { quem: quem.nome, pais: pais(c) });
  });
  return c.json(painelDasPartidas(b));
}

export function mudarPausaDasPartidas(b: Banco, c: Contexto, pausar: boolean): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    if ((ler(b, 'partidas_pausa') !== null) === pausar) return;
    gravar(b, 'partidas_pausa', pausar ? { quem: quem.nome, quando: b.agora(), desfez: false } : null);
    b.anotar(pausar ? 'pausou_partidas' : 'retomou_partidas', { quem: quem.nome, pais: pais(c) });
  });
  return c.json(painelDasPartidas(b));
}

/** Na próxima rodada (e nas seguintes, pelo teto), todas são lidas de novo. Nada sai da tela enquanto isso. */
export function relerPartidas(b: Banco, c: Contexto): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    gravar(b, 'partidas_reler', b.agora());
    b.anotar('releu_partidas', { quem: quem.nome, pais: pais(c) });
  });
  return c.json(painelDasPartidas(b));
}

/**
 * Volta ao que era antes da última gravação, e pausa: sem isso, a próxima rodada leria o mesmo e gravaria de novo. O id evita desfazer
 * uma gravação que chegou depois de a tela ser aberta.
 */
export function desfazerPartidas(b: Banco, c: Contexto, id: number): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    if (ultimaGravacao(b)?.id !== id) throw new Recusa('estado_errado');
    b.rodar('DELETE FROM partidas WHERE id IN (SELECT id FROM partidas_de_antes WHERE gravacao = ?)', id);
    b.rodar('INSERT INTO partidas SELECT id, dia, corpo, hash, indice, marca, lida_em FROM partidas_de_antes WHERE gravacao = ? AND corpo IS NOT NULL', id);
    // a régua da queda também volta: a contagem desfeita podia estar errada
    const regua = JSON.parse(b.um<{ regua: string }>('SELECT regua FROM gravacoes_de_partidas WHERE id = ?', id)!.regua) as Regua;
    const rodada = ler(b, 'partidas_rodada');
    // e o que ela disse que faltava já não é verdade: com as partidas de volta ao que eram, só a próxima rodada sabe
    if (rodada) gravar(b, 'partidas_rodada', { ...rodada, ...regua, outroFiltro: true });
    esquecerParcial(b);
    b.rodar('DELETE FROM gravacoes_de_partidas WHERE id = ?', id);
    andarBase(b);
    gravar(b, 'partidas_pausa', { quem: quem.nome, quando: b.agora(), desfez: true });
    b.anotar('desfez_partidas', { quem: quem.nome, pais: pais(c) });
  });
  return c.json(painelDasPartidas(b));
}
