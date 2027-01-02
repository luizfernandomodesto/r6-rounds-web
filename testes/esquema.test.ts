/**
 * Os passos do banco em um site que já existe: o do dono escolhe o administrador mais antigo, o dos tipos de conta não
 * mexe no que já está lá. Roda no SQLite do Node, sem o servidor.
 */
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { acertarChaves } from '../servidor/chaves';
import { PAPEL, PASSOS } from '../servidor/esquema';
import { estaAVista, type Item } from '../shared/visao';

const PASSO_DO_DONO = 2;
const PASSO_DOS_TIPOS = 4;
const PASSO_DOS_VODS = 6;
const PASSO_DA_SETINHA = 7;
const PASSO_DOS_MAPAS_IGUAIS = 8;
const PASSO_SEM_JOGADORES_EM_MAPS = 9;
const PASSO_DOS_GOALS = 10;
const PASSO_DA_AGENDA = 11;
const PASSO_DO_RANKING = 12;
const PASSO_DO_OPK_NO_RANKING = 13;
const PASSO_DO_QUE_TRABALHAR = 14;
const PASSO_DO_GOAL_PRIVADO = 15;
const PASSO_SEM_DUELOS = 16;
const PASSO_DAS_LOGOS = 18;
const PASSO_DOS_NOMES = 19;
const PASSO_DAS_PARTIDAS = 20;
const PASSO_DAS_LOGOS_OFICIAIS = 21;
const PASSO_DOS_STATS = 22;
const PASSO_DOS_STATS_DE_ANTES = 23;
const PASSO_SEM_A_CHAVE_DAS_PARTIDAS = 24;

function bancoAntesDoDono(): DatabaseSync {
  const b = new DatabaseSync(':memory:');
  for (const passo of PASSOS.slice(0, PASSO_DO_DONO)) b.exec(passo);
  return b;
}

const incluir = (b: DatabaseSync, id: string, estado: string, papel: string, criado: number): void => {
  b.prepare('INSERT INTO usuarios (id, nome, login, senha, estado, papel, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)').run(id, id, id, 'x', estado, papel, criado);
};

const donos = (b: DatabaseSync): unknown[] => b.prepare('SELECT id FROM usuarios WHERE dono = 1').all().map((l) => ({ ...l }));

describe('o passo do dono', () => {
  it('em um site que já existe, o dono é o administrador mais antigo', () => {
    const b = bancoAntesDoDono();
    incluir(b, 'jogador', 'aceito', 'usuario', 1);
    incluir(b, 'bloqueada', 'bloqueado', 'admin', 2);
    incluir(b, 'segunda', 'aceito', 'admin', 4);
    incluir(b, 'primeira', 'aceito', 'admin', 3);
    b.exec(PASSOS[PASSO_DO_DONO]!);
    expect(donos(b)).toEqual([{ id: 'primeira' }]);
  });

  it('em um banco vazio não há dono, e o banco não deixa marcar um segundo nem um que não é administrador', () => {
    const b = bancoAntesDoDono();
    b.exec(PASSOS[PASSO_DO_DONO]!);
    expect(donos(b)).toEqual([]);
    incluir(b, 'a', 'aceito', 'admin', 1);
    incluir(b, 'b', 'aceito', 'admin', 2);
    incluir(b, 'c', 'aceito', 'usuario', 3);
    b.exec("UPDATE usuarios SET dono = 1 WHERE id = 'a'");
    expect(() => b.exec("UPDATE usuarios SET dono = 1 WHERE id = 'b'")).toThrow();
    b.exec("UPDATE usuarios SET dono = 0 WHERE id = 'a'");
    expect(() => b.exec("UPDATE usuarios SET dono = 1 WHERE id = 'c'")).toThrow();
  });
});

describe('o passo dos tipos de conta', () => {
  it('em um site que já existe, ninguém perde nada: o administrador continua, e os outros começam como player', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DOS_TIPOS)) b.exec(passo);
    incluir(b, 'chefe', 'aceito', 'admin', 1);
    incluir(b, 'ana', 'aceito', 'usuario', 2);
    b.exec("UPDATE usuarios SET dono = 1 WHERE id = 'chefe'; UPDATE usuarios SET jogador = 'Pipoca' WHERE id = 'ana'");
    const antes = b.prepare('SELECT * FROM usuarios ORDER BY id').all();
    b.exec(PASSOS[PASSO_DOS_TIPOS]!);
    expect(b.prepare('SELECT * FROM usuarios ORDER BY id').all()).toEqual(antes.map((u) => ({ ...u, funcao: 'player' })));
    expect(b.prepare(`SELECT u.id, ${PAPEL} FROM usuarios u ORDER BY u.id`).all().map((u) => ({ ...u }))).toEqual([
      { id: 'ana', papel: 'player' },
      { id: 'chefe', papel: 'admin' },
    ]);
    expect(() => b.exec("UPDATE usuarios SET funcao = 'admin' WHERE id = 'ana'")).toThrow();
  });
});

/** O que fica escondido depois de um passo do banco, a partir do que estava antes dele. */
const escondidosDepois = (qual: number) => (escondidos: readonly (readonly [papel: string, item: string])[]): string[] => {
  const b = new DatabaseSync(':memory:');
  for (const passo of PASSOS.slice(0, qual)) b.exec(passo);
  for (const [papel, item] of escondidos) b.prepare('INSERT INTO escondidos (papel, item) VALUES (?, ?)').run(papel, item);
  b.exec(PASSOS[qual]!);
  return b.prepare('SELECT papel, item FROM escondidos ORDER BY papel, item').all().map((l) => `${String(l.papel)} ${String(l.item)}`);
};

describe('o passo da busca de VODs', () => {
  const depois = escondidosDepois(PASSO_DOS_VODS);

  it('quem não via a lista na Home continua sem ver; quem via continua vendo', () => {
    expect(depois([['player', 'inicio.vods'], ['staff', 'mapas']])).toEqual(['player vods', 'staff mapas']);
    expect(depois([['staff', 'inicio']])).toEqual(['staff inicio', 'staff vods']);
    expect(depois([['player', 'inicio'], ['player', 'inicio.vods']])).toEqual(['player inicio', 'player vods']);
    expect(depois([['player', 'inicio.mapas']])).toEqual(['player inicio.mapas']);
    expect(depois([])).toEqual([]);
  });
});

describe('o passo da setinha das strats', () => {
  const depois = escondidosDepois(PASSO_DA_SETINHA);

  it('quem não via a lista, onde elas abriam, continua sem abrir; quem via passa a abrir também nas melhores e piores', () => {
    expect(depois([['player', 'strats.lista'], ['staff', 'strats.rounds']])).toEqual(['player strats.abrir', 'player strats.lista', 'staff strats.rounds']);
    expect(depois([['staff', 'strats.destaques']])).toEqual(['staff strats.destaques']);
    expect(depois([])).toEqual([]);
  });
});

describe('o passo dos quadrados iguais nas duas telas de Maps', () => {
  const depois = escondidosDepois(PASSO_DOS_MAPAS_IGUAIS);

  it('o que uma conta não via numa delas nasce escondido na outra; o resto fica como estava', () => {
    expect(depois([])).toEqual([]);
    expect(depois([['player', 'mapas.bans'], ['staff', 'geral.tempo']])).toEqual(['player geral.bans', 'player mapas.bans', 'staff geral.tempo', 'staff mapas.tempo']);
    expect(depois([['player', 'mapas.bombs']])).toEqual(['player geral.bombs', 'player mapas.bombs']);
    // o que já existia nas duas não muda
    expect(depois([['player', 'mapas.jogadores'], ['staff', 'geral.duelos'], ['staff', 'jogadores']])).toEqual(['player mapas.jogadores', 'staff geral.duelos', 'staff jogadores']);
  });

  it('sem a tela de um mapa, o que só ela tinha também não aparece na que junta; e o contrário', () => {
    expect(depois([['player', 'mapas']])).toEqual(['player geral.bans', 'player geral.bombs', 'player geral.bombsJogadores', 'player geral.operadores', 'player geral.perdidos', 'player mapas']);
    expect(depois([['staff', 'geral'], ['staff', 'geral.tempo']])).toEqual(['staff geral', 'staff geral.tempo', 'staff mapas.tempo']);
    expect(depois([['player', 'mapas'], ['player', 'mapas.bans']])).toContain('player geral.bans');
  });

  it('a tela desligada quadrado por quadrado continua desligada', () => {
    const daGeral = ['duelos', 'jogadores', 'numeros', 'ranking', 'tempo', 'winrate'].map((x) => `geral.${x}`);
    const deUm = ['bans', 'bombs', 'duelos', 'jogadores', 'numeros', 'operadores', 'perdidos', 'winrate'].map((x) => `mapas.${x}`);
    const novosDaGeral = ['bans', 'bombs', 'bombsJogadores', 'operadores', 'perdidos'].map((x) => `geral.${x}`);
    const linhas = (papel: string, itens: string[]) => itens.map((x) => `${papel} ${x}`).sort();
    const em = (papel: string, itens: string[]) => itens.map((x): [string, string] => [papel, x]);

    expect(depois(em('player', daGeral))).toEqual(linhas('player', [...daGeral, ...novosDaGeral, 'mapas.tempo']));
    expect(depois(em('staff', deUm))).toEqual(linhas('staff', [...deUm, ...novosDaGeral.filter((x) => x !== 'geral.bombsJogadores'), 'mapas.tempo']));
    // faltando um só, a tela estava aberta: só vale a cópia de cada quadrado
    for (const fica of daGeral) {
      const resto = daGeral.filter((x) => x !== fica);
      expect(depois(em('player', resto))).toEqual(linhas('player', [...resto, ...(fica === 'geral.tempo' ? [] : ['mapas.tempo'])]));
    }
    expect(depois(em('player', deUm.slice(1)))).not.toContain('player mapas.tempo');
  });
});

describe('o passo que tira os jogadores de Maps', () => {
  const depois = escondidosDepois(PASSO_SEM_JOGADORES_EM_MAPS);

  it('some só o que era do quadrado que saiu, nos dois cargos', () => {
    expect(depois([['player', 'mapas.jogadores'], ['player', 'geral.jogadores'], ['staff', 'geral.jogadores'], ['player', 'jogadores'], ['player', 'mapas.bombsJogadores'], ['staff', 'geral.bans']])).toEqual([
      'player jogadores',
      'player mapas.bombsJogadores',
      'staff geral.bans',
    ]);
    expect(depois([])).toEqual([]);
  });
});

describe('o passo dos goals', () => {
  it('em um site que já existe só cria o que é novo, e um anexo está num goal só ou de saída, nunca nos dois', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DOS_GOALS)) b.exec(passo);
    incluir(b, 'chefe', 'aceito', 'admin', 1);
    b.exec("INSERT INTO escondidos (papel, item) VALUES ('player', 'mapas')");
    const antes = ['usuarios', 'escondidos'].map((t) => b.prepare(`SELECT * FROM ${t}`).all());
    b.exec(PASSOS[PASSO_DOS_GOALS]!);
    expect(['usuarios', 'escondidos'].map((t) => b.prepare(`SELECT * FROM ${t}`).all())).toEqual(antes);

    b.exec("INSERT INTO goals (id, lado, texto, progresso, criado_em, criado_por) VALUES ('g', 'atk', 'x', 'novo', 1, 'x')");
    const anexar = (id: string, goal: string | null, saindo = 0) =>
      b.prepare("INSERT INTO anexos (id, dono, goal_id, nome, tamanho, criado_em, saindo) VALUES (?, 'x', ?, 'x', 1, 1, ?)").run(id, goal, saindo);
    anexar('a', 'g');
    anexar('b', null, 1);
    anexar('c', null);
    expect(() => anexar('d', 'g')).toThrow();
    expect(() => anexar('e', 'nenhum')).toThrow();
    expect(() => b.exec("UPDATE anexos SET saindo = 1 WHERE id = 'a'")).toThrow();
    // o goal não some deixando o arquivo para trás
    expect(() => b.exec("DELETE FROM goals WHERE id = 'g'")).toThrow();
    b.exec("UPDATE anexos SET goal_id = NULL, saindo = 1 WHERE goal_id = 'g'; DELETE FROM goals WHERE id = 'g'");
  });
});

describe('o passo da agenda', () => {
  it('a Home desligada quadrado por quadrado continua desligada', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DA_AGENDA)) b.exec(passo);
    b.exec("INSERT INTO escondidos (papel, item) VALUES ('player', 'inicio.mapas'), ('player', 'inicio.lados'), ('player', 'inicio.tempo'), ('player', 'inicio.opens'), ('staff', 'inicio.mapas'), ('staff', 'inicio.lados'), ('staff', 'inicio.tempo')");
    b.exec(PASSOS[PASSO_DA_AGENDA]!);
    const de = (papel: string) => b.prepare('SELECT item FROM escondidos WHERE papel = ? ORDER BY item').all(papel).map((l) => l['item'] as Item);
    expect(de('player')).toEqual(['inicio.agenda', 'inicio.goals', 'inicio.lados', 'inicio.mapas', 'inicio.opens', 'inicio.tempo']);
    for (const q of de('player')) expect(estaAVista(new Set(de('player')), q)).toBe(false);
    expect(de('staff')).toHaveLength(3);
  });

  it('em um site que já existe só cria a tabela, de uma linha só', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DA_AGENDA)) b.exec(passo);
    incluir(b, 'chefe', 'aceito', 'admin', 1);
    b.exec("INSERT INTO escondidos (papel, item) VALUES ('player', 'inicio.opens')");
    const tabelas = () => b.prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((t) => ({ ...t }));
    const [antes, escondidos] = [tabelas(), b.prepare('SELECT * FROM escondidos').all()];
    b.exec(PASSOS[PASSO_DA_AGENDA]!);
    expect(tabelas().filter((t) => t.name !== 'agenda')).toEqual(antes);
    // os dois quadrados novos da Home nascem à vista
    expect(b.prepare('SELECT * FROM escondidos').all()).toEqual(escondidos);
    const guardar = (id: number) => b.prepare("INSERT INTO agenda (id, corpo, de, ate, recebida_em, enviada_em, versao) VALUES (?, '[]', '2031-01-04', '2031-01-20', 1, 1, 'x')").run(id);
    guardar(1);
    for (const id of [1, 2]) expect(() => guardar(id)).toThrow();
  });
});

describe('o passo do ranking na tela de um mapa', () => {
  const depois = escondidosDepois(PASSO_DO_RANKING);
  const deUm = ['bans', 'bombs', 'duelos', 'numeros', 'operadores', 'perdidos', 'tempo', 'winrate'].map((x) => `mapas.${x}`);

  it('quem não via o ranking na tela que junta os mapas continua sem ver; quem via passa a ver nas duas', () => {
    expect(depois([['player', 'geral.ranking'], ['staff', 'geral.tempo']])).toEqual(['player geral.ranking', 'player mapas.ranking', 'staff geral.tempo']);
    expect(depois([['staff', 'geral']])).toEqual(['staff geral', 'staff mapas.ranking']);
    expect(depois([['player', 'mapas']])).toEqual(['player mapas']);
    expect(depois([])).toEqual([]);
  });

  it('a tela de um mapa desligada quadrado por quadrado continua desligada; faltando um, ela estava aberta', () => {
    const linhas = depois(deUm.map((x): [string, string] => ['player', x]));
    expect(linhas).toEqual([...deUm, 'mapas.ranking'].map((x) => `player ${x}`).sort());
    expect(estaAVista(new Set(linhas.map((l) => l.slice('player '.length) as Item)), 'mapas')).toBe(false);
    for (const fica of deUm) expect(depois(deUm.filter((x) => x !== fica).map((x): [string, string] => ['player', x]))).not.toContain('player mapas.ranking');
  });
});

describe('o passo do OPK no ranking dos mapas', () => {
  const depois = escondidosDepois(PASSO_DO_OPK_NO_RANKING);

  it('quem não via o OPK por mapa na Home continua sem ver; quem não o via numa das telas de Maps, só nela', () => {
    expect(depois([['player', 'inicio.opens']])).toEqual(['player geral.rankingOpk', 'player inicio.opens', 'player mapas.rankingOpk']);
    expect(depois([['player', 'inicio']])).toEqual(['player geral.rankingOpk', 'player inicio', 'player mapas.rankingOpk']);
    expect(depois([['staff', 'geral.numeros']])).toEqual(['staff geral.numeros', 'staff geral.rankingOpk']);
    expect(depois([['staff', 'mapas.numeros'], ['player', 'mapas.numeros'], ['player', 'inicio.opens']])).toEqual([
      'player geral.rankingOpk',
      'player inicio.opens',
      'player mapas.numeros',
      'player mapas.rankingOpk',
      'staff mapas.numeros',
      'staff mapas.rankingOpk',
    ]);
  });

  it('quem via passa a ver', () => {
    expect(depois([])).toEqual([]);
    expect(depois([['player', 'geral.ranking'], ['staff', 'jogadores']])).toEqual(['player geral.ranking', 'staff jogadores']);
  });
});

describe('o passo das strats e dos mapas a trabalhar', () => {
  const depois = escondidosDepois(PASSO_DO_QUE_TRABALHAR);
  const daHome = ['agenda', 'goals', 'lados', 'mapas', 'opens', 'tempo'].map((x) => `inicio.${x}`);

  it('quem não via a lista de strats ou os bombs continua sem ver; quem via passa a ver', () => {
    expect(depois([])).toEqual([]);
    expect(depois([['player', 'strats.lista'], ['staff', 'strats.destaques']])).toEqual(['player inicio.strats', 'player strats.lista', 'staff strats.destaques']);
    expect(depois([['player', 'mapas.bombs']])).toEqual(['player inicio.fracos', 'player mapas.bombs']);
    // com a aba inteira ou o winrate dos lados escondido eles somem sozinhos, e voltam junto
    expect(depois([['player', 'strats'], ['player', 'mapas'], ['staff', 'inicio.lados']])).toEqual(['player mapas', 'player strats', 'staff inicio.lados']);
    expect(estaAVista(new Set<Item>(['strats']), 'inicio.strats')).toBe(false);
    for (const x of ['mapas', 'inicio.lados'] as const) expect(estaAVista(new Set<Item>([x]), 'inicio.fracos'), x).toBe(false);
  });

  it('a Home desligada quadrado por quadrado continua desligada; faltando um, ela estava aberta', () => {
    const linhas = depois(daHome.map((x): [string, string] => ['player', x]));
    expect(linhas).toEqual([...daHome, 'inicio.fracos', 'inicio.strats'].map((x) => `player ${x}`).sort());
    expect(estaAVista(new Set(linhas.map((l) => l.slice('player '.length) as Item)), 'inicio')).toBe(false);
    // a aba Goals escondida leva o quadro dela junto, e o interruptor dele fica preso: o administrador não tinha como desligar os seis
    const semGoals = daHome.map((x): [string, string] => ['player', x === 'inicio.goals' ? 'goals' : x]);
    expect(depois(semGoals)).toContain('player inicio.strats');
    expect(depois([...semGoals, ['player', 'inicio.goals']])).toContain('player inicio.fracos');
    expect(depois([...semGoals.slice(1), ['player', 'inicio.goals']])).not.toContain('player inicio.strats');
    for (const fica of daHome) expect(depois(daHome.filter((x) => x !== fica).map((x): [string, string] => ['player', x]))).not.toContain('player inicio.strats');
  });
});

describe('o passo do goal privado', () => {
  it('"os goals dos outros jogadores" sai da visão, e o resto do que estava escondido continua', () => {
    const depois = escondidosDepois(PASSO_DO_GOAL_PRIVADO);
    expect(depois([['player', 'goals.outros'], ['staff', 'goals.outros'], ['player', 'goals.time'], ['staff', 'goals.jogadores']])).toEqual(['player goals.time', 'staff goals.jogadores']);
  });

  it('os goals que já existiam ficam à vista de todos e sem dono; o do time nunca é privado', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DO_GOAL_PRIVADO)) b.exec(passo);
    const por = (id: string, jogador: string) => b.exec(`INSERT INTO goals (id, jogador, lado, texto, progresso, criado_em, criado_por) VALUES ('${id}', ${jogador}, 'atk', 'x', 'novo', 1, 'x')`);
    por('time', 'NULL');
    por('dele', "'Pipoca'");
    b.exec(PASSOS[PASSO_DO_GOAL_PRIVADO]!);
    expect(b.prepare('SELECT id, privado, dono FROM goals ORDER BY id').all().map((l) => ({ ...l }))).toEqual([{ id: 'dele', privado: 0, dono: null }, { id: 'time', privado: 0, dono: null }]);
    b.exec("UPDATE goals SET privado = 1 WHERE id = 'dele'");
    expect(() => b.exec("UPDATE goals SET privado = 1 WHERE id = 'time'")).toThrow();
    expect(() => b.exec("UPDATE goals SET jogador = NULL WHERE id = 'dele'")).toThrow();
  });
});

describe('o passo que tira a tela Duels', () => {
  it('o que ela tinha sai da visão; os quadros de duelos das outras telas continuam como estavam', () => {
    const depois = escondidosDepois(PASSO_SEM_DUELOS);
    const ficam: [string, string][] = [['player', 'geral.duelos'], ['player', 'jogadores.duelosDoTime'], ['staff', 'jogadores.mapaDeDuelos'], ['staff', 'mapas.duelos']];
    expect(depois([['player', 'duelos'], ['player', 'duelos.lista'], ['staff', 'duelos.numeros'], ...ficam])).toEqual(ficam.map((x) => x.join(' ')));
  });
});

describe('o passo das logos', () => {
  it('só cria tabelas: nada do que já existe muda, e a versão anterior do site continua servindo', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DAS_LOGOS)) b.exec(passo);
    b.exec("INSERT INTO registro (quando, tipo, quem) VALUES (1, 'entrou', 'x')");
    const oQueHa = () => b.prepare("SELECT name, sql FROM sqlite_master WHERE name NOT IN ('logos', 'times', 'registro_a_parte') AND tbl_name NOT IN ('logos', 'times') ORDER BY name").all();
    const antes = oQueHa();
    b.exec(PASSOS[PASSO_DAS_LOGOS]!);
    expect(oQueHa()).toEqual(antes);
    expect(b.prepare('SELECT tipo FROM registro').all().map((l) => ({ ...l }))).toEqual([{ tipo: 'entrou' }]);
    // as colunas das duas tabelas do registro são as mesmas, na mesma ordem: uma linha passa inteira de uma para a outra
    const colunas = (tabela: string) => b.prepare(`SELECT name FROM pragma_table_info('${tabela}')`).all().map((l) => l['name']);
    expect(colunas('registro_a_parte')).toEqual(colunas('registro'));
  });
});

describe('a chave do time que muda com um apelido novo', () => {
  it('ao ligar, a logo guardada vai para a chave de agora; se já há outra lá, as duas ficam', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS) b.exec(passo);
    const por = (chave: string, nome: string) => b.prepare("INSERT INTO logos VALUES (?, 'claro', ?, 'x', 'image/png', x'00')").run(chave, nome);
    por('nomedeantes', 'Araras FC');
    por('ospandas', 'Os Pandas');
    por('pandas', 'Os Pandas');
    const banco = {
      todos: (sql: string) => b.prepare(sql).all(),
      rodar: (sql: string, ...v: string[]) => void b.prepare(sql).run(...v),
    };
    acertarChaves(banco);
    expect(b.prepare('SELECT chave FROM logos ORDER BY chave').all().map((l) => l['chave'])).toEqual(['ararasfc', 'ospandas', 'pandas']);
  });
});

describe('o passo dos nomes de time', () => {
  it('só cria uma tabela: tudo o que já existe, e o que está escrito nela, fica igual', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DOS_NOMES)) b.exec(passo);
    incluir(b, 'chefe', 'aceito', 'admin', 1);
    b.exec("INSERT INTO logos VALUES ('packer', 'claro', 'Packer', 'i', 'image/png', x'00'); INSERT INTO times VALUES ('novo', 'Novo'); INSERT INTO registro_a_parte (id, quando, tipo) VALUES (1, 2, 'trocou_logo'); INSERT INTO ajustes VALUES ('a', 'b')");
    const esquema = () => b.prepare('SELECT type, name, sql FROM sqlite_master ORDER BY name').all();
    const conteudo = (tabelas: readonly string[]) => tabelas.map((t) => [t, b.prepare(`SELECT * FROM "${t}"`).all()]);
    const antes = esquema();
    const tabelas = antes.filter((x) => x['type'] === 'table').map((x) => String(x['name']));
    const dentro = conteudo(tabelas);
    expect(tabelas.length).toBeGreaterThan(10);
    b.exec(PASSOS[PASSO_DOS_NOMES]!);
    expect(esquema().filter((x) => x['tbl_name'] !== 'nomes_dos_times' && !String(x['name']).includes('nomes_dos_times'))).toEqual(antes);
    expect(conteudo(tabelas)).toEqual(dentro);
    expect(b.prepare('SELECT * FROM nomes_dos_times').all()).toEqual([]);
    expect(PASSOS[PASSO_DOS_NOMES]!.match(/\b(ALTER|DROP|DELETE|UPDATE|INSERT|REPLACE)\b/g)).toBeNull();
  });

  it('com um apelido novo em times.ts, o nome dado vai junto para a chave nova', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS) b.exec(passo);
    b.exec("INSERT INTO nomes_dos_times VALUES ('forfun', 'For Fun', 'FF Team')");
    acertarChaves({ todos: (sql) => b.prepare(sql).all(), rodar: (sql, ...v) => void b.prepare(sql).run(...v) });
    expect(b.prepare('SELECT chave, exibido FROM nomes_dos_times').all().map((l) => ({ ...l }))).toEqual([{ chave: 'packer', exibido: 'FF Team' }]);
  });

  it('o passo das partidas oficiais só acrescenta, e as esconde de quem não é administrador', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DAS_PARTIDAS)) b.exec(passo);
    incluir(b, 'chefe', 'aceito', 'admin', 1);
    b.exec("INSERT INTO escondidos (papel, item) VALUES ('player', 'mapas')");
    const esquema = () => b.prepare("SELECT type, name, sql FROM sqlite_master WHERE tbl_name NOT LIKE '%partidas%' ORDER BY name").all();
    const antes = esquema();
    b.exec(PASSOS[PASSO_DAS_PARTIDAS]!);
    expect(esquema()).toEqual(antes);
    expect(b.prepare('SELECT papel, item FROM escondidos ORDER BY papel, item').all().map((l) => ({ ...l }))).toEqual([
      { papel: 'player', item: 'mapas' },
      { papel: 'player', item: 'partidas' },
      { papel: 'staff', item: 'partidas' },
    ]);
    expect(b.prepare('SELECT COUNT(*) AS n FROM partidas').get()).toMatchObject({ n: 0 });
    expect(PASSOS[PASSO_DAS_PARTIDAS]!.match(/\b(ALTER|DROP|UPDATE|REPLACE)\b/g)).toBeNull();
  });

  it('o passo das logos oficiais só cria duas tabelas vazias: as partidas guardadas ficam como estão', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DAS_LOGOS_OFICIAIS)) b.exec(passo);
    b.exec("INSERT INTO partidas VALUES ('p', '2031-01-01', '{}', 'h', 'i', NULL, 1); INSERT INTO gravacoes_de_partidas VALUES (1, 2, 1, 0, NULL); INSERT INTO partidas_de_antes (gravacao, id) VALUES (1, 'p')");
    const novas = ['times_das_partidas', 'logos_das_partidas'];
    const esquema = () => b.prepare('SELECT name, tbl_name, sql FROM sqlite_master ORDER BY name').all().filter((x) => !novas.includes(String(x['tbl_name'])));
    const conteudo = () => ['partidas', 'gravacoes_de_partidas', 'partidas_de_antes', 'escondidos'].map((t) => b.prepare(`SELECT * FROM ${t}`).all());
    const [antes, dentro] = [esquema(), conteudo()];
    b.exec(PASSOS[PASSO_DAS_LOGOS_OFICIAIS]!);
    expect([esquema(), conteudo()]).toEqual([antes, dentro]);
    for (const t of novas) expect(b.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get()).toMatchObject({ n: 0 });
    expect(PASSOS[PASSO_DAS_LOGOS_OFICIAIS]!.match(/\b(ALTER|DROP|DELETE|UPDATE|INSERT|REPLACE)\b/g)).toBeNull();
  });

  it('o passo dos stats só cria uma tabela vazia', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DOS_STATS)) b.exec(passo);
    b.exec(PASSOS[PASSO_DOS_STATS]!);
    expect(b.prepare('SELECT COUNT(*) AS n FROM stats').get()).toMatchObject({ n: 0 });
    expect(PASSOS[PASSO_DOS_STATS]!.match(/\b(ALTER|DROP|DELETE|UPDATE|INSERT|REPLACE)\b/g)).toBeNull();
  });

  it('o passo das versões anteriores dos stats só cria uma tabela vazia, e a que está no ar fica como está', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_DOS_STATS_DE_ANTES)) b.exec(passo);
    b.exec("INSERT INTO stats VALUES (1, 'v', x'00', 1, 2)");
    b.exec(PASSOS[PASSO_DOS_STATS_DE_ANTES]!);
    expect(b.prepare('SELECT COUNT(*) AS n FROM stats_de_antes').get()).toMatchObject({ n: 0 });
    expect(b.prepare('SELECT versao, recebido_em FROM stats').get()).toMatchObject({ versao: 'v', recebido_em: 2 });
    expect(PASSOS[PASSO_DOS_STATS_DE_ANTES]!.match(/\b(ALTER|DROP|DELETE|UPDATE|INSERT|REPLACE)\b/g)).toBeNull();
  });

  it('a tela das partidas oficiais saiu: só a chave do coletor dela é apagada, e as partidas, o filtro e as outras chaves ficam', () => {
    const b = new DatabaseSync(':memory:');
    for (const passo of PASSOS.slice(0, PASSO_SEM_A_CHAVE_DAS_PARTIDAS)) b.exec(passo);
    b.exec("INSERT INTO partidas VALUES ('p', '2031-01-01', '{}', 'h', 'i', NULL, 1)");
    const ajustes = ['chave_envio_sal', 'chave_stats_de', 'chave_stats_em', 'chave_stats_sal', 'partidas_config'];
    for (const chave of [...ajustes, 'chave_partidas_sal', 'chave_partidas_em', 'chave_partidas_de']) b.prepare('INSERT INTO ajustes (chave, valor) VALUES (?, ?)').run(chave, 'x');
    b.exec(PASSOS[PASSO_SEM_A_CHAVE_DAS_PARTIDAS]!);
    expect(b.prepare('SELECT chave FROM ajustes ORDER BY chave').all().map((l) => l['chave'])).toEqual(ajustes);
    expect(b.prepare('SELECT COUNT(*) AS n FROM partidas').get()).toMatchObject({ n: 1 });
    expect(PASSOS).toHaveLength(PASSO_SEM_A_CHAVE_DAS_PARTIDAS + 1);
  });
});
