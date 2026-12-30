import type { NomeDaTabela } from './contrato';

/** Um título sem acento, espaço, quebra de linha nem maiúscula: "OPK OR \nOPD" vira "opkoropd". */
export function chaveDoTitulo(titulo: string): string {
  return titulo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/** Uma coluna que a tabela tem que ter: o nome para mostrar e os títulos que servem (o de hoje e os antigos). */
interface Coluna {
  nome: string;
  serve: (chave: string) => boolean;
}
const c = (nome: string, ...outros: string[]): Coluna => {
  const chaves = [nome, ...outros].map(chaveDoTitulo);
  return { nome, serve: (chave) => chaves.includes(chave) };
};
/** Os nossos bans levam o nome do time no título ("<time> BANS"): vale qualquer um que não seja o do adversário. */
const nossosBans = (nome: string, forma: RegExp): Coluna => ({
  nome,
  serve: (chave) => forma.test(chave) && !chave.includes('enemy'),
});

/** Sem estas, os números sairiam errados: a remessa é recusada. */
export const OBRIGATORIAS: Record<NomeDaTabela, readonly Coluna[]> = {
  mapas: [c('DAY', 'Dia', 'Date'), c('TEAM', 'Time', 'Team Name'), c('MAP', 'Mapa'), c('ATK'), c('DEF'), nossosBans('(time) BANS', /.bans$/), c('ENEMY BANS')],
  rounds: [
    c('Team Name', 'Team'),
    c('Round Number', 'Round'),
    c('Map', 'Mapa'),
    c('Bomb'),
    c('Side', 'Lado'),
    c('Strat', 'Estrategia'),
    c('W OR L', 'W/L'),
    c('Date', 'Data'),
    c('OPK OR OPD'),
    c('Player', 'Nome'),
  ],
  eventos: [c('Date'), c('Team'), c('Map'), c('Round'), c('Player'), c('Event')],
};

/** O que faz de uma linha uma linha da tabela: com um destes em branco, é sujeira ou uma linha pronta para depois. São nomes de OBRIGATORIAS. */
const CHAVES: Record<NomeDaTabela, readonly string[]> = {
  mapas: ['DAY', 'TEAM', 'MAP'],
  rounds: ['Date', 'Map'],
  eventos: ['Date', 'Player', 'Event'],
};

/** Em que posição está cada coluna de CHAVES. */
export function colunasChave(tabela: NomeDaTabela, titulos: readonly string[]): number[] {
  const chaves = titulos.map(chaveDoTitulo);
  return OBRIGATORIAS[tabela]
    .filter((coluna) => CHAVES[tabela].includes(coluna.nome))
    .map((coluna) => chaves.findIndex(coluna.serve))
    .filter((i) => i >= 0);
}

/** Se faltar, o site avisa o administrador e segue. */
export const OPCIONAIS: Record<NomeDaTabela, readonly Coluna[]> = {
  mapas: [c('Tier'), c('RESULT'), c('VOD LINK')],
  rounds: [c('Round URL'), c('Tier'), nossosBans('Ban 1 (time)', /^ban1./), c('Ban 1 Enemy')],
  eventos: [c('Side'), c('W/L'), c('Bomb'), c('Clock'), c('Post-plant'), c('Link')],
};

/** As colunas de cada jogador na aba dos rounds: "<nome> Kills" e "<nome> Died". Os nomes saem dos próprios títulos. */
export const ehColunaDeKills = (titulo: string): boolean => /.kills$/.test(chaveDoTitulo(titulo));
export const ehColunaDeMortes = (titulo: string): boolean => /.(died|deaths)$/.test(chaveDoTitulo(titulo));

export function faltando(titulos: readonly string[], esperadas: readonly Coluna[]): string[] {
  const chaves = titulos.map(chaveDoTitulo);
  return esperadas.filter((coluna) => !chaves.some(coluna.serve)).map((coluna) => coluna.nome);
}

/** Só devolve o endereço se for seguro para virar link na tela; senão, null. */
export function linkSeguro(texto: string): string | null {
  if (!/^https:\/\/[^\s"<>\\]+$/.test(texto)) return null;
  try {
    const url = new URL(texto);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
