import { type AvisoDaRemessa, FORMATO_DA_REMESSA, type NomeDaTabela, type RespostaDeErro, TABELAS } from '../shared/contrato';
import { ehColunaDeKills, ehColunaDeMortes, chaveDoTitulo, faltando, linkSeguro, OBRIGATORIAS, OPCIONAIS } from '../shared/colunas';

const MAXIMO = { linhas: 200_000, colunas: 200, letras: 5_000, primeiraLinha: 100_000 };

/** Quantas linhas e quantas células preenchidas (sem contar a dos títulos). */
export type Contagem = Record<NomeDaTabela, { linhas: number; celulas: number }>;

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
      contagem[nome] = { linhas: 0, celulas: 0 };
      avisos.push({ codigo: 'tabela_vazia', tabela: nome });
      continue;
    }
    const colunas = faltando(titulos, OBRIGATORIAS[nome]);
    if (nome === 'rounds') {
      if (!titulos.some(ehColunaDeKills)) colunas.push('(jogador) Kills');
      if (!titulos.some(ehColunaDeMortes)) colunas.push('(jogador) Died');
    }
    if (colunas.length) return { certa: false, recusa: { erro: 'coluna_faltando', tabela: nome, colunas } };

    contagem[nome] = contar(linhas);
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

function contar(linhas: string[][]): { linhas: number; celulas: number } {
  let cheias = 0;
  let celulas = 0;
  for (let i = 1; i < linhas.length; i++) {
    let nesta = 0;
    for (const celula of linhas[i]!) if (celula !== '' && celula !== 'FALSE' && celula !== 'FALSO') nesta++;
    if (nesta) cheias++;
    celulas += nesta;
  }
  return { linhas: cheias, celulas };
}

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

/** Compara com a que está no ar: alguém apagou a aba, ou um filtro escondeu metade? */
export function encolheu(antes: Contagem, agora: Contagem): AvisoDaRemessa[] {
  return TABELAS.flatMap((tabela): AvisoDaRemessa[] => {
    const a = antes[tabela];
    const n = agora[tabela];
    if (a.linhas < LINHAS_PARA_DESCONFIAR) return [];
    if (n.linhas < a.linhas * SOBROU_POUCO) return [{ codigo: 'menos_linhas', tabela, antes: a.linhas, agora: n.linhas }];
    if (n.celulas < a.celulas * SOBROU_POUCO) return [{ codigo: 'menos_celulas', tabela, antes: a.celulas, agora: n.celulas }];
    return [];
  });
}
