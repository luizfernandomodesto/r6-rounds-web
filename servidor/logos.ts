import type { Papel, Remessa, TabelaCrua } from '../shared/contrato';
import { chaveDoTime, chavesDaLogo, colunaDoTime, type LogoEnviada, MAXIMO_DA_LOGO, MAXIMO_DO_NOME_DO_TIME, type ModoDaLogo, MODOS_DA_LOGO, NOMES_DOS_TIMES, type RespostaLogos, type RespostaTimeNovo, type RespostaTimes, type TimeNaLista } from '../shared/times';
import type { Banco } from './banco';
import { emBase64, sha256, sortear } from './cripto';
import { remessaNoAr } from './dados';
import { conferirImagem } from './imagem';
import { timesDasPartidas } from './partidas';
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
function contarNomes(tabela: TabelaCrua): Contagem {
  const [titulos = [], ...linhas] = tabela.linhas;
  const coluna = colunaDoTime(titulos);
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

/** Os nomes de time que esta conta encontra nos dados dela, como estão na planilha e nas partidas oficiais. null = todos, para o administrador. */
function nomesAVista(b: Banco, papel: Papel): string[] | null {
  if (papel === 'admin') return null;
  const corte = corteDe(b, papel);
  const { mapas, rounds, eventos } = nomesDaPlanilha(b);
  const vao = [
    ...(!corte || corte.partes.has('scrims') ? [mapas] : []),
    ...(!corte || corte.partes.has('rounds') ? [rounds] : []),
    ...(!corte || corte.partes.has('eventos') ? [eventos] : []),
  ];
  return [...vao.flatMap((nomes) => Object.keys(nomes)), ...timesDasPartidas(b, papel)];
}

// ---------------------------------------------------------------- o que as pessoas leem

type Guardada = { chave: string; modo: ModoDaLogo; id: string };

type NomeTrocado = { chave: string; nome: string; exibido: string };

interface Guardado {
  logos: Guardada[];
  nomes: NomeTrocado[];
}

/**
 * O que esta conta vê, sem as imagens. A logo do time principal vai também para quem só tem o de base nos dados: é a dele que aparece
 * quando o de base não tem uma (chavesDaLogo). O nome trocado do principal, não: ele não aparece em lugar nenhum daquela conta.
 */
function guardados(b: Banco, papel: Papel): Guardado {
  const logos = b.todos<Guardada>('SELECT chave, modo, id FROM logos ORDER BY chave, modo');
  const nomes = b.todos<NomeTrocado>('SELECT chave, nome, exibido FROM nomes_dos_times ORDER BY chave');
  if (logos.length + nomes.length === 0) return { logos, nomes };
  const aVista = nomesAVista(b, papel);
  if (!aVista) return { logos, nomes };
  const [comLogo, exatos] = [new Set(aVista.flatMap(chavesDaLogo)), new Set(aVista.map(chaveDoTime))];
  return { logos: logos.filter((l) => comLogo.has(l.chave)), nomes: nomes.filter((n) => exatos.has(n.chave)) };
}

/** Só depende do que a conta vê: a versão mudar não conta que algo escondido mudou. */
function versaoDe({ logos, nomes }: Guardado): string {
  const linhas = [...logos.map((l) => `${l.chave} ${l.modo} ${l.id}`), ...nomes.map((n) => `${n.chave} nome ${n.exibido}`)];
  return linhas.length ? sha256(linhas.join('\n')).toString('base64url').slice(0, 22) : '';
}

export const versaoDasLogos = (b: Banco, papel: Papel): string => versaoDe(guardados(b, papel));

export function lerLogos(b: Banco, c: Contexto): Response {
  const visiveis = guardados(b, quemOlha(b, c, { renovar: false }).pessoa.papel);
  const logos = new Map<string, LogoEnviada>();
  for (const { chave, modo } of visiveis.logos) {
    const { tipo, conteudo } = b.um<{ tipo: string; conteudo: ArrayBuffer }>('SELECT tipo, conteudo FROM logos WHERE chave = ? AND modo = ?', chave, modo)!;
    logos.set(chave, { ...logos.get(chave), [modo]: `data:${tipo};base64,${emBase64(new Uint8Array(conteudo))}` });
  }
  const resposta: RespostaLogos = {
    versao: versaoDe(visiveis),
    logos: Object.fromEntries(logos),
    ...(visiveis.nomes.length > 0 && { nomes: Object.fromEntries(visiveis.nomes.map((n) => [n.chave, n.exibido])) }),
  };
  return c.json(resposta);
}

// ---------------------------------------------------------------- o que o administrador faz

/** Os times dos dados, os adicionados à mão e os que têm logo ou nome guardado, com o nome mais usado. */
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
  for (const { chave, nome } of b.todos<{ chave: string; nome: string }>('SELECT chave, nome FROM logos UNION SELECT chave, nome FROM nomes_dos_times')) {
    if (!times.has(chave)) times.set(chave, { chave, nome, vezes: 0, nosDados: false, adicionado: false });
  }
  return new Map([...times].map(([chave, { vezes: _, ...time }]) => [chave, time]));
}

export const listarTimes = (b: Banco): RespostaTimes => ({ times: [...todosOsTimes(b).values()].sort((x, y) => x.nome.localeCompare(y.nome)) });

/** As chaves de todos os times que o site conhece. */
export const chavesDosTimes = (b: Banco): ReadonlySet<string> => new Set(todosOsTimes(b).keys());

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

// ---------------------------------------------------------------- o nome que o site mostra

const nomesTrocados = (b: Banco): NomeTrocado[] => b.todos<NomeTrocado>('SELECT chave, nome, exibido FROM nomes_dos_times');
const exibidoDe = (b: Banco, chave: string): string | null => b.um<{ exibido: string }>('SELECT exibido FROM nomes_dos_times WHERE chave = ?', chave)?.exibido ?? null;

const limparNome = (escrito: string): string => escrito.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Um nome escrito pelo administrador: numa linha, com letra ou número, no tamanho. */
async function lerNome(c: Contexto): Promise<string> {
  const nome = limparNome((await lerCampos(c, { nome: 4 * MAXIMO_DO_NOME_DO_TIME })).nome);
  if (chaveDoTime(nome) === '' || nome.length > MAXIMO_DO_NOME_DO_TIME) throw new Recusa('campo_invalido', { campo: 'nome' });
  return nome;
}

/** O outro time que já aparece no site com este nome, dado pelo administrador. `daqui` = as chaves que não contam. */
const quemAparece = (b: Banco, nome: string, daqui: readonly string[]): string | null =>
  nomesTrocados(b).find((n) => !daqui.includes(n.chave) && chaveDoTime(n.exibido) === chaveDoTime(nome))?.nome ?? null;

/**
 * De que outro time este nome é: de um da lista (planilha, adicionado à mão), de um conhecido do site por qualquer apelido
 * (NOMES_DOS_TIMES), do time de base de um deles, ou já dado a outro. A comparação é pela chave: maiúscula, espaço e ponto não enganam.
 * O apelido do próprio time pode ("Packer" joga como "For Fun").
 */
function donoDoNome(b: Banco, nome: string, daqui: readonly string[]): string | null {
  const jaAparece = quemAparece(b, nome, daqui);
  if (jaAparece !== null) return jaAparece;
  const times = todosOsTimes(b);
  for (const chave of chavesDaLogo(nome)) {
    if (daqui.includes(chave)) return null;
    const conhecido = Object.hasOwn(NOMES_DOS_TIMES, chave) ? NOMES_DOS_TIMES[chave]![0]! : null;
    const dono = times.get(chave)?.nome ?? conhecido;
    if (dono !== null) return dono;
  }
  return null;
}

/** Grava o nome de um time ou, se é o mesmo da planilha, apaga o que havia: nunca fica uma linha que não troca nada. */
function porNome(b: Banco, time: TimeNaLista, exibido: string): void {
  if (exibido === time.nome) b.rodar('DELETE FROM nomes_dos_times WHERE chave = ?', time.chave);
  else b.rodar('INSERT INTO nomes_dos_times (chave, nome, exibido) VALUES (?1, ?2, ?3) ON CONFLICT (chave) DO UPDATE SET nome = ?2, exibido = ?3', time.chave, time.nome, exibido);
}

export async function guardarNome(b: Banco, c: Contexto, chave: string): Promise<Response> {
  const exibido = await lerNome(c);
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const time = acharTime(b, chave);
    const antes = exibidoDe(b, chave);
    if (exibido === (antes ?? time.nome)) return;
    // (voltar ao nome da planilha sempre pode: é o dele)
    const dono = exibido === time.nome ? null : donoDoNome(b, exibido, [chave]);
    if (dono !== null) throw new Recusa('nome_de_outro_time', { time: dono });
    porNome(b, time, exibido);
    if (exibido === time.nome) b.anotar('restaurou_nome_de_time', { quem: quem.nome, alvo: time.nome, pais: pais(c) });
    else b.anotar('mudou_nome_de_time', { quem: quem.nome, alvo: time.nome, pais: pais(c), detalhe: { para: exibido } });
  });
  return c.json({ ok: true });
}

/** Volta ao nome da planilha. Se outra pessoa já voltou, não há o que fazer. */
export function tirarNome(b: Banco, c: Contexto, chave: string): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const saiu = b.um<{ nome: string }>('DELETE FROM nomes_dos_times WHERE chave = ? RETURNING nome', chave);
    if (saiu) b.anotar('restaurou_nome_de_time', { quem: quem.nome, alvo: saiu.nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}

// ---------------------------------------------------------------- a lista de times

/**
 * O time mudou de nome na planilha: a logo e o nome exibido do antigo passam para o novo, que ainda não tem logo enviada. Se os dois têm
 * nome exibido, quem pede diz qual fica (`nome`: "trocar" ou "manter" o do novo) e, para trocar, qual viu (`fica`): nenhum some calado.
 */
export async function moverLogo(b: Banco, c: Contexto, chave: string): Promise<Response> {
  const { para, nome: qualNome, fica: visto } = await lerCampos(c, { para: 2 * MAXIMO_DO_NOME_DO_TIME, nome: 10, fica: 4 * MAXIMO_DO_NOME_DO_TIME }, { nome: 'perguntar', fica: '?' });
  if (!['perguntar', 'trocar', 'manter'].includes(qualNome)) throw new Recusa('campo_invalido', { campo: 'nome' });
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const [de, novo] = [acharTime(b, chave), acharTime(b, para)];
    const tem = (qual: string): boolean => b.um('SELECT 1 AS sim FROM logos WHERE chave = ?', qual) !== null;
    const [temLogo, vai, fica] = [tem(chave), exibidoDe(b, chave), exibidoDe(b, para)];
    if (de.nosDados || chave === para || (!temLogo && vai === null) || (temLogo && tem(para))) throw new Recusa('pedido_invalido');
    if (vai !== null && fica !== null && vai !== fica && (qualNome === 'perguntar' || (qualNome === 'trocar' && visto !== fica))) throw new Recusa('ja_tem_nome');
    if (temLogo) {
      b.rodar('UPDATE logos SET chave = ?, nome = ? WHERE chave = ?', para, novo.nome, chave);
      b.anotar('mudou_logo_de_time', { quem: quem.nome, alvo: novo.nome, pais: pais(c), detalhe: { de: de.nome } });
    }
    if (vai !== null) {
      b.rodar('DELETE FROM nomes_dos_times WHERE chave = ?', chave);
      if (vai !== fica && (fica === null || qualNome === 'trocar')) {
        const dono = donoDoNome(b, vai, [chave, para]);
        if (dono !== null) throw new Recusa('nome_de_outro_time', { time: dono });
        porNome(b, novo, vai);
        if (vai !== novo.nome) b.anotar('mudou_nome_de_time', { quem: quem.nome, alvo: novo.nome, pais: pais(c), detalhe: { para: vai } });
        else if (fica !== null) b.anotar('restaurou_nome_de_time', { quem: quem.nome, alvo: novo.nome, pais: pais(c) });
      }
    }
    b.rodar('DELETE FROM times WHERE chave = ?', chave);
  });
  return c.json({ ok: true });
}

/** Um time que a planilha ainda não tem. O que já está na lista, com este nome ou com outro jeito de escrever, continua como está. */
export async function adicionarTime(b: Banco, c: Contexto): Promise<Response> {
  const nome = await lerNome(c);
  const chave = chaveDoTime(nome);
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    if (todosOsTimes(b).has(chave)) return;
    const dono = quemAparece(b, nome, []);
    if (dono !== null) throw new Recusa('nome_de_outro_time', { time: dono });
    if (b.um<{ n: number }>('SELECT COUNT(*) AS n FROM times')!.n >= MAXIMO_DE_TIMES) throw new Recusa('logos_cheias');
    b.rodar('INSERT INTO times (chave, nome) VALUES (?, ?)', chave, nome);
    b.anotar('adicionou_time', { quem: quem.nome, alvo: nome, pais: pais(c) });
  });
  const resposta: RespostaTimeNovo = { chave };
  return c.json(resposta, 201);
}

/** Tira da lista um time que não está na planilha, com as logos e o nome exibido dele. O que está nela não sai: volta sozinho. */
export function apagarTime(b: Banco, c: Contexto, chave: string): Response {
  b.transacao(() => {
    const quem = exigirAdministrador(b, c).pessoa;
    const { nome, nosDados } = acharTime(b, chave);
    if (nosDados) throw new Recusa('pedido_invalido');
    b.rodar('DELETE FROM logos WHERE chave = ?', chave);
    b.rodar('DELETE FROM nomes_dos_times WHERE chave = ?', chave);
    b.rodar('DELETE FROM times WHERE chave = ?', chave);
    b.anotar('apagou_time', { quem: quem.nome, alvo: nome, pais: pais(c) });
  });
  return c.json({ ok: true });
}
