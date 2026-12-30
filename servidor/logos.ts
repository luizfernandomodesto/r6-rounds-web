import type { Papel, Remessa, TabelaCrua } from '../shared/contrato';
import { chaveDoTitulo } from '../shared/colunas';
import { chaveDoTime, chavesDaLogo, type LogoEnviada, MAXIMO_DA_LOGO, MAXIMO_DO_NOME_DO_TIME, type ModoDaLogo, MODOS_DA_LOGO, type RespostaLogos, type RespostaTimeNovo, type RespostaTimes, type TimeNaLista } from '../shared/times';
import type { Banco } from './banco';
import { emBase64, sha256, sortear } from './cripto';
import { remessaNoAr } from './dados';
import { conferirImagem } from './imagem';
import { type Contexto, lerCampos, lerCorpo, pais, Recusa } from './pedido';
import { exigirAdministrador, quemOlha } from './sessoes';
import { corteDe } from './visao';

/**
 * As logos dos times que o administrador envia em People. As imagens vão dentro da própria lista, e não num endereço cada uma: a porta é
 * uma só, o navegador não guarda cópia nenhuma (quem saiu não vê) e não há um pedido por imagem.
 *
 * O nome do adversário pode estar escondido de um tipo de conta (visao.ts). Então a lista de cada um só tem os times que aparecem nos
 * dados que ele recebe: a existência de uma logo não conta contra quem o time treinou, nem quem foi adicionado antes de um treino.
 */

/** Todas juntas. Todo mundo baixa a lista ao abrir o site: o teto é também o que o celular aguenta. */
const MAXIMO_SOMADO = 1536 * 1024;
const MAXIMO_DE_TIMES = 100;

// ---------------------------------------------------------------- os times da planilha

type Contagem = Record<string, number>;
/** Os nomes de cada aba, do jeito que estão escritos, e quantas linhas tem cada um. */
interface NomesDaPlanilha {
  versao: string;
  mapas: Contagem;
  rounds: Contagem;
  eventos: Contagem;
}
const SEM_PLANILHA: NomesDaPlanilha = { versao: '', mapas: {}, rounds: {}, eventos: {} };
/** Os mesmos títulos que a leitura da planilha aceita (shared/painel/src/leitura.ts). */
const E_O_TIME = /^(team|teamname|adversario|opponent|nomedotime)$/;

function contarNomes(tabela: TabelaCrua): Contagem {
  const [titulos = [], ...linhas] = tabela.linhas;
  const coluna = titulos.findIndex((x) => E_O_TIME.test(chaveDoTitulo(x)));
  const nomes = new Map<string, number>();
  for (const linha of linhas) {
    const nome = (linha[coluna] ?? '').replace(/\s+/g, ' ').trim();
    if (chaveDoTime(nome) !== '') nomes.set(nome, (nomes.get(nome) ?? 0) + 1);
  }
  return Object.fromEntries(nomes);
}

/** Lidos uma vez a cada versão da planilha e guardados: abrir a remessa inteira a cada pedido pesaria. */
function nomesDaPlanilha(b: Banco): NomesDaPlanilha {
  const noAr = remessaNoAr(b);
  if (!noAr) return SEM_PLANILHA;
  const guardados = JSON.parse(b.lerAjuste('times_da_planilha') ?? 'null') as NomesDaPlanilha | null;
  if (guardados?.versao === noAr.versao) return guardados;
  const { mapas, rounds, eventos }: Remessa['tabelas'] = noAr.abrir().tabelas;
  const lidos = { versao: noAr.versao, mapas: contarNomes(mapas), rounds: contarNomes(rounds), eventos: contarNomes(eventos) };
  b.gravarAjuste('times_da_planilha', JSON.stringify(lidos));
  return lidos;
}

/**
 * As chaves dos times que esta conta encontra nos dados dela, e a do principal de um time de base: é a logo dele que aparece quando o de
 * base não tem uma (chavesDaLogo), e o nome já diz de quem é. null = todos, para o administrador.
 */
function timesAVista(b: Banco, papel: Papel): ReadonlySet<string> | null {
  if (papel === 'admin') return null;
  const corte = corteDe(b, papel);
  const { mapas, rounds, eventos } = nomesDaPlanilha(b);
  const vao = [
    ...(!corte || corte.partes.has('scrims') ? [mapas] : []),
    ...(!corte || corte.partes.has('rounds') ? [rounds] : []),
    ...(!corte || corte.partes.has('eventos') ? [eventos] : []),
  ];
  return new Set(vao.flatMap((nomes) => Object.keys(nomes)).flatMap(chavesDaLogo));
}

// ---------------------------------------------------------------- o que as pessoas leem

type Guardada = { chave: string; modo: ModoDaLogo; id: string };

/** As que esta conta vê, sem as imagens. */
function guardadas(b: Banco, papel: Papel): Guardada[] {
  const todas = b.todos<Guardada>('SELECT chave, modo, id FROM logos ORDER BY chave, modo');
  if (todas.length === 0) return [];
  const aVista = timesAVista(b, papel);
  return aVista ? todas.filter((l) => aVista.has(l.chave)) : todas;
}

/** Só depende das que a conta vê: a versão mudar não conta que uma escondida mudou. */
const versaoDe = (logos: readonly Guardada[]): string => (logos.length ? sha256(logos.map((l) => `${l.chave} ${l.modo} ${l.id}`).join('\n')).toString('base64url').slice(0, 22) : '');

export const versaoDasLogos = (b: Banco, papel: Papel): string => versaoDe(guardadas(b, papel));

export function lerLogos(b: Banco, c: Contexto): Response {
  const visiveis = guardadas(b, quemOlha(b, c, { renovar: false }).pessoa.papel);
  const logos = new Map<string, LogoEnviada>();
  for (const { chave, modo } of visiveis) {
    const { tipo, conteudo } = b.um<{ tipo: string; conteudo: ArrayBuffer }>('SELECT tipo, conteudo FROM logos WHERE chave = ? AND modo = ?', chave, modo)!;
    logos.set(chave, { ...logos.get(chave), [modo]: `data:${tipo};base64,${emBase64(new Uint8Array(conteudo))}` });
  }
  const resposta: RespostaLogos = { versao: versaoDe(visiveis), logos: Object.fromEntries(logos) };
  return c.json(resposta);
}

// ---------------------------------------------------------------- o que o administrador faz

/** Os times dos dados, os adicionados à mão e os que têm logo guardada, com o nome mais usado. */
function todosOsTimes(b: Banco): Map<string, TimeNaLista> {
  const { mapas, rounds, eventos } = nomesDaPlanilha(b);
  const times = new Map<string, TimeNaLista & { vezes: number }>();
  // a Homepage primeiro: o nome dela é o que mais aparece nas telas
  for (const nomes of [mapas, rounds, eventos]) {
    const daqui = new Map<string, { nome: string; vezes: number }>();
    for (const [nome, vezes] of Object.entries(nomes)) {
      const chave = chaveDoTime(nome);
      if ((daqui.get(chave)?.vezes ?? 0) < vezes) daqui.set(chave, { nome, vezes });
    }
    for (const [chave, t] of daqui) if (!times.has(chave)) times.set(chave, { chave, ...t, nosDados: true, adicionado: false });
  }
  for (const { chave, nome } of b.todos<{ chave: string; nome: string }>('SELECT chave, nome FROM times')) {
    times.set(chave, { ...(times.get(chave) ?? { chave, nome, vezes: 0, nosDados: false }), adicionado: true });
  }
  for (const { chave, nome } of b.todos<{ chave: string; nome: string }>('SELECT chave, nome FROM logos')) {
    if (!times.has(chave)) times.set(chave, { chave, nome, vezes: 0, nosDados: false, adicionado: false });
  }
  return new Map([...times].map(([chave, { vezes: _, ...time }]) => [chave, time]));
}

export const listarTimes = (b: Banco): RespostaTimes => ({ times: [...todosOsTimes(b).values()].sort((x, y) => x.nome.localeCompare(y.nome)) });

function acharTime(b: Banco, chave: string): TimeNaLista {
  const time = todosOsTimes(b).get(chave);
  if (!time) throw new Recusa('nao_existe');
  return time;
}

function modoDe(texto: string): ModoDaLogo {
  const modo = MODOS_DA_LOGO.find((m) => m === texto);
  if (!modo) throw new Recusa('nao_existe');
  return modo;
}

/** A imagem vem pronta do navegador (aparada, no tamanho das outras) e é conferida toda de novo aqui. */
export async function guardarLogo(b: Banco, c: Contexto, chave: string, qual: string): Promise<Response> {
  const corpo = await lerCorpo(c.req.raw, MAXIMO_DA_LOGO);
  const modo = modoDe(qual);
  if (!/^application\/octet-stream(;|$)/i.test(c.req.header('Content-Type') ?? '')) throw new Recusa('pedido_invalido');
  const imagem = conferirImagem(corpo);
  if (!imagem) throw new Recusa('imagem_invalida');
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const { nome } = acharTime(b, chave);
    const { bytes: ocupado } = b.um<{ bytes: number }>('SELECT COALESCE(SUM(length(conteudo)), 0) AS bytes FROM logos WHERE NOT (chave = ? AND modo = ?)', chave, modo)!;
    if (ocupado + imagem.bytes.length > MAXIMO_SOMADO) throw new Recusa('logos_cheias');
    b.rodar(
      `INSERT INTO logos (chave, modo, nome, id, tipo, conteudo) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (chave, modo) DO UPDATE SET nome = ?3, id = ?4, tipo = ?5, conteudo = ?6`,
      chave, modo, nome, sortear(12), imagem.tipo, imagem.bytes.slice().buffer,
    );
    b.anotar('trocou_logo', { quem: quem.nome, alvo: nome, pais: pais(c), detalhe: { modo } });
  });
  return c.json({ ok: true });
}

/** Volta à outra enviada, à que vem com o site ou ao escudo. Se outra pessoa já tirou, não há o que fazer. */
export function tirarLogo(b: Banco, c: Contexto, chave: string, qual: string): Response {
  const modo = modoDe(qual);
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const saiu = b.um<{ nome: string }>('DELETE FROM logos WHERE chave = ? AND modo = ? RETURNING nome', chave, modo);
    if (saiu) b.anotar('tirou_logo', { quem: quem.nome, alvo: saiu.nome, pais: pais(c), detalhe: { modo } });
  });
  return c.json({ ok: true });
}

/** O time mudou de nome na planilha: a logo do nome antigo passa para o novo, que ainda não tem uma enviada. */
export async function moverLogo(b: Banco, c: Contexto, chave: string): Promise<Response> {
  const { para } = await lerCampos(c, { para: 2 * MAXIMO_DO_NOME_DO_TIME });
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const [de, novo] = [acharTime(b, chave), acharTime(b, para)];
    const tem = (qual: string): boolean => b.um('SELECT 1 AS sim FROM logos WHERE chave = ?', qual) !== null;
    if (de.nosDados || !tem(chave) || tem(para)) throw new Recusa('pedido_invalido');
    b.rodar('UPDATE logos SET chave = ?, nome = ? WHERE chave = ?', para, novo.nome, chave);
    b.rodar('DELETE FROM times WHERE chave = ?', chave);
    b.anotar('mudou_logo_de_time', { quem: quem.nome, alvo: novo.nome, pais: pais(c), detalhe: { de: de.nome } });
  });
  return c.json({ ok: true });
}

/** Um time que a planilha ainda não tem. O que já está na lista, com este nome ou com outro jeito de escrever, continua como está. */
export async function adicionarTime(b: Banco, c: Contexto): Promise<Response> {
  const escrito = (await lerCampos(c, { nome: 4 * MAXIMO_DO_NOME_DO_TIME })).nome;
  const nome = escrito.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();
  const chave = chaveDoTime(nome);
  if (chave === '' || nome.length > MAXIMO_DO_NOME_DO_TIME) throw new Recusa('campo_invalido', { campo: 'nome' });
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    if (todosOsTimes(b).has(chave)) return;
    if (b.um<{ n: number }>('SELECT COUNT(*) AS n FROM times')!.n >= MAXIMO_DE_TIMES) throw new Recusa('logos_cheias');
    b.rodar('INSERT INTO times (chave, nome) VALUES (?, ?)', chave, nome);
    b.anotar('adicionou_time', { quem: quem.nome, alvo: nome, pais: pais(c) });
  });
  const resposta: RespostaTimeNovo = { chave };
  return c.json(resposta, 201);
}

/** Tira da lista um time que não está na planilha, com as logos dele. O que está nela não sai: volta sozinho. */
export function apagarTime(b: Banco, c: Contexto, chave: string): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const { nome, nosDados } = acharTime(b, chave);
    if (nosDados) throw new Recusa('pedido_invalido');
    b.rodar('DELETE FROM logos WHERE chave = ?', chave);
    b.rodar('DELETE FROM times WHERE chave = ?', chave);
    b.anotar('apagou_time', { quem: quem.nome, alvo: nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}
