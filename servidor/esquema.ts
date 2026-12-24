/**
 * As tabelas do banco. Cada item é um passo: o site aplica sozinho os que faltam quando acorda, na ordem, tudo ou nada.
 * Passo que já foi para o ar nunca se edita; mudança é passo novo no fim.
 */
export const PASSOS: readonly string[] = [
  `
  CREATE TABLE usuarios (
    id            TEXT PRIMARY KEY,
    nome          TEXT NOT NULL,
    login         TEXT NOT NULL UNIQUE,
    senha         TEXT NOT NULL,
    estado        TEXT NOT NULL CHECK (estado IN ('esperando', 'aceito', 'bloqueado', 'recusado')),
    papel         TEXT NOT NULL CHECK (papel IN ('usuario', 'admin')),
    criado_em     INTEGER NOT NULL,
    decidido_em   INTEGER,
    decidido_por  TEXT,
    ultimo_acesso INTEGER
  );

  -- o cookie guarda o id sorteado; aqui só fica o hash dele
  CREATE TABLE sessoes (
    hash        TEXT PRIMARY KEY,
    usuario_id  TEXT NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    criada_em   INTEGER NOT NULL,
    usada_em    INTEGER NOT NULL,
    expira_em   INTEGER NOT NULL,
    limite_em   INTEGER NOT NULL
  );
  CREATE INDEX sessoes_do_usuario ON sessoes (usuario_id);

  CREATE TABLE links_de_senha (
    hash        TEXT PRIMARY KEY,
    usuario_id  TEXT NOT NULL UNIQUE REFERENCES usuarios (id) ON DELETE CASCADE,
    expira_em   INTEGER NOT NULL
  );

  -- quantas vezes algo foi tentado (chave = o quê e quem, com o IP embaralhado)
  CREATE TABLE tentativas (
    chave   TEXT PRIMARY KEY,
    vezes   INTEGER NOT NULL,
    ate     INTEGER NOT NULL
  );

  CREATE TABLE registro (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    quando  INTEGER NOT NULL,
    tipo    TEXT NOT NULL,
    quem    TEXT,
    alvo    TEXT,
    pais    TEXT,
    detalhe TEXT
  );

  -- os códigos de instalação já usados (só o hash)
  CREATE TABLE codigos_usados (hash TEXT PRIMARY KEY, usado_em INTEGER NOT NULL);

  -- os números dos envios da planilha já recebidos: o mesmo envio não entra duas vezes
  CREATE TABLE numeros_usados (numero TEXT PRIMARY KEY, ate INTEGER NOT NULL);

  CREATE TABLE remessas (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    estado         TEXT NOT NULL CHECK (estado IN ('atual', 'anterior', 'segurada', 'descartada')),
    versao         TEXT NOT NULL,
    enviada_em     INTEGER NOT NULL,
    recebida_em    INTEGER NOT NULL,
    tamanho        INTEGER NOT NULL,
    tamanho_aberto INTEGER NOT NULL,
    contagem       TEXT NOT NULL,
    avisos         TEXT NOT NULL
  );
  CREATE UNIQUE INDEX uma_so ON remessas (estado) WHERE estado <> 'anterior';

  CREATE TABLE pedacos (
    remessa_id INTEGER NOT NULL REFERENCES remessas (id) ON DELETE CASCADE,
    ordem      INTEGER NOT NULL,
    conteudo   BLOB NOT NULL,
    PRIMARY KEY (remessa_id, ordem)
  ) WITHOUT ROWID;

  -- pares soltos: o sal da senha da planilha, a hora da última conferência, a última recusa
  CREATE TABLE ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  `,
];
