import { type AvisoDaRemessa, FORMATO_DA_REMESSA, type NomeDaTabela, type Remessa, type RespostaDeErro, TABELAS } from '../shared/contrato';
import { ehColunaDeKills, ehColunaDeMortes, chaveDoTitulo, colunasChave, faltando, linkSeguro, OBRIGATORIAS, OPCIONAIS } from '../shared/colunas';

const MAXIMO = { linhas: 200_000, colunas: 200, letras: 5_000, primeiraLinha: 100_000 };

/** Quantas linhas de verdade (sem contar a dos títulos) e quantas células preenchidas nelas. */
interface Tamanho {
  linhas: number;
  celulas: number;
}
/** `diferentes`: o mesmo, com cada linha repetida igualzinha contada uma vez só. */
export type Contagem = Record<NomeDaTabela, Tamanho & { diferentes: Tamanho }>;

export type Conferida =
  | { certa: true; contagem: Contagem; avisos: AvisoDaRemessa[] }
  | { certa: false; recusa: RespostaDeErro };

const ERRO_DE_FORMULA = /^#(REF|N\/A|VALUE|VALOR|NAME|NOME|DIV\/0|ERROR|ERRO|NULL|NUM|SPILL)[!?]?/;

const soTem = (objeto: object, chaves: readonly string[]): boolean => {
  const nomes = Object.keys(objeto);
  return nomes.length === chaves.length && chaves.every((c) => Object.hasOwn(objeto, c));
};
const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Confere o que a planilha mandou antes de guardar. O que passa daqui é guardado e entregue do jeito que veio, então aqui
 * não se conserta nada: ou serve, ou é recusado com o motivo.
 */
export function conferirRemessa(dado: unknown): Conferida {
  const torta: Conferida = { certa: false, recusa: { erro: 'formato' } };
  if (!ehObjeto(dado) || !soTem(dado, ['formato', 'tabelas']) || dado.formato !== FORMATO_DA_REMESSA) return torta;
  const { tabelas } = dado;
  if (!ehObjeto(tabelas) || !soTem(tabelas, TABELAS)) return torta;

  const contagem = {} as Contagem;
  const avisos: AvisoDaRemessa[] = [];
  for (const nome of TABELAS) {
    const tabela = tabelas[nome];
    if (!ehObjeto(tabela) || !soTem(tabela, ['primeiraLinha', 'linhas'])) return torta;
    const { primeiraLinha, linhas } = tabela;
    if (!Number.isInteger(primeiraLinha) || (primeiraLinha as number) < 1 || (primeiraLinha as number) > MAXIMO.primeiraLinha) return torta;
    if (!ehTabela(linhas)) return torta;

    const titulos = linhas[0] ?? [];
    if (titulos.length === 0 && nome === 'eventos') {
      // a aba dos horários é a mais nova: a planilha pode não ter
      contagem[nome] = contar(nome, []);
      avisos.push({ codigo: 'tabela_vazia', tabela: nome });
      continue;
    }
    const colunas = faltando(titulos, OBRIGATORIAS[nome]);
    if (nome === 'rounds') {
      if (!titulos.some(ehColunaDeKills)) colunas.push('(jogador) Kills');
      if (!titulos.some(ehColunaDeMortes)) colunas.push('(jogador) Died');
    }
    if (colunas.length) return { certa: false, recusa: { erro: 'coluna_faltando', tabela: nome, colunas } };

    contagem[nome] = contar(nome, linhas);
    if (contagem[nome].linhas === 0) {
      if (nome !== 'eventos') return { certa: false, recusa: { erro: 'vazia', tabela: nome } };
      avisos.push({ codigo: 'tabela_vazia', tabela: nome });
    }
    avisos.push(...olhar(nome, titulos, linhas));
  }
  return { certa: true, contagem, avisos };
}

function ehTabela(linhas: unknown): linhas is string[][] {
  if (!Array.isArray(linhas) || linhas.length > MAXIMO.linhas) return false;
  const largura = Array.isArray(linhas[0]) ? linhas[0].length : 0;
  if (largura > MAXIMO.colunas) return false;
  return linhas.every(
    (linha) => Array.isArray(linha) && linha.length <= largura && linha.every((celula) => typeof celula === 'string' && celula.length <= MAXIMO.letras),
  );
}

/**
 * Só conta a linha que tem todas as colunas-chave escritas (`colunasChave`): um valor solto embaixo da tabela, colado por engano, não
 * faz ela parecer maior. Mudou o que se conta aqui: subir `REGRA_DA_CONTAGEM`.
 */
function contar(nome: NomeDaTabela, linhas: string[][]): Contagem[NomeDaTabela] {
  const chaves = colunasChave(nome, linhas[0] ?? []);
  const todas: Tamanho = { linhas: 0, celulas: 0 };
  const diferentes: Tamanho = { linhas: 0, celulas: 0 };
  const vistas = new Set<string>();
  if (chaves.length === 0) return { ...todas, diferentes };
  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i]!;
    if (!chaves.every((c) => (linha[c] ?? '').trim() !== '')) continue;
    let celulas = 0;
    for (const celula of linha) if (celula !== '' && celula !== 'FALSE' && celula !== 'FALSO') celulas++;
    todas.linhas++;
    todas.celulas += celulas;
    if (vistas.add(linha.join('\t')).size === diferentes.linhas) continue;
    diferentes.linhas++;
    diferentes.celulas += celulas;
  }
  return { ...todas, diferentes };
}

/** O jeito de contar de hoje. Fica escrito junto de cada contagem guardada: a que foi feita de outro jeito é refeita antes de comparar. */
export const REGRA_DA_CONTAGEM = 2;

export const contarTabelas = (tabelas: Remessa['tabelas']): Contagem => ({
  mapas: contar('mapas', tabelas.mapas.linhas), rounds: contar('rounds', tabelas.rounds.linhas), eventos: contar('eventos', tabelas.eventos.linhas),
});

/** O que está estranho mas não impede de mostrar os números. */
function olhar(tabela: NomeDaTabela, titulos: string[], linhas: string[][]): AvisoDaRemessa[] {
  const avisos: AvisoDaRemessa[] = [];
  const colunas = faltando(titulos, OPCIONAIS[tabela]);
  if (colunas.length) avisos.push({ codigo: 'coluna_opcional_faltando', tabela, colunas });

  const deLink = titulos.map((t) => /url$|link$/.test(chaveDoTitulo(t)));
  let erros = 0;
  let links = 0;
  for (let i = 1; i < linhas.length; i++) {
    linhas[i]!.forEach((celula, j) => {
      if (celula === '') return;
      if (celula.charCodeAt(0) === 35 && ERRO_DE_FORMULA.test(celula)) erros++;
      else if (deLink[j] && !linkSeguro(celula)) links++;
    });
  }
  if (erros) avisos.push({ codigo: 'erro_na_planilha', tabela, quantos: erros });
  if (links) avisos.push({ codigo: 'link_estranho', tabela, quantos: links });
  return avisos;
}

/** Tabela pequena pode variar à vontade; a partir daqui, perder mais de um quinto de uma vez é suspeito. */
const LINHAS_PARA_DESCONFIAR = 20;
const SOBROU_POUCO = 0.8;

/**
 * Compara com a que está no ar: alguém apagou a aba, ou um filtro escondeu metade? Só é perda se também faltam linhas diferentes: a tabela
 * que foi colada duas vezes por engano pode voltar ao tamanho dela.
 */
export function encolheu(antes: Contagem, agora: Contagem): AvisoDaRemessa[] {
  return TABELAS.flatMap((tabela): AvisoDaRemessa[] => {
    const a = antes[tabela];
    const n = agora[tabela];
    const caiu = (o: keyof Tamanho) => n[o] < a[o] * SOBROU_POUCO && n.diferentes[o] < a.diferentes[o] * SOBROU_POUCO;
    if (a.linhas < LINHAS_PARA_DESCONFIAR) return [];
    if (caiu('linhas')) return [{ codigo: 'menos_linhas', tabela, antes: a.linhas, agora: n.linhas }];
    if (caiu('celulas')) return [{ codigo: 'menos_celulas', tabela, antes: a.celulas, agora: n.celulas }];
    return [];
  });
}
