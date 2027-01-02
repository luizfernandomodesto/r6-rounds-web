/** O papel de uma conta (na tabela "usuarios u"): administrador, ou o tipo de conta que ela tem. */
export const PAPEL = "CASE u.papel WHEN 'admin' THEN 'admin' ELSE u.funcao END AS papel";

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
  `
  -- o jogador que esta conta é (o nome que está no título das colunas da planilha); NULL = nenhum (comissão)
  ALTER TABLE usuarios ADD COLUMN jogador TEXT;
  `,
  `
  -- O primeiro administrador é o dono do site: ninguém o bloqueia, remove, rebaixa nem desconecta. O banco também recusa,
  -- caso uma rota um dia esqueça. Em site que já existe, é o administrador mais antigo.
  ALTER TABLE usuarios ADD COLUMN dono INTEGER NOT NULL DEFAULT 0 CHECK (dono = 0 OR (papel = 'admin' AND estado = 'aceito'));
  UPDATE usuarios SET dono = 1
   WHERE id = (SELECT id FROM usuarios WHERE papel = 'admin' AND estado = 'aceito' ORDER BY criado_em, rowid LIMIT 1);
  CREATE UNIQUE INDEX um_so_dono ON usuarios (dono) WHERE dono = 1;
  CREATE TRIGGER dono_nao_sai BEFORE DELETE ON usuarios WHEN OLD.dono = 1 BEGIN SELECT RAISE(ABORT, 'dono'); END;
  `,
  `
  -- quem gerou cada link de senha nova: quem perde o lugar de administrador leva os links junto
  ALTER TABLE links_de_senha ADD COLUMN criado_por TEXT;
  `,
  `
  -- o tipo de conta de quem não é administrador, escolhido ao pedir acesso; quem já estava no site começa como player
  ALTER TABLE usuarios ADD COLUMN funcao TEXT NOT NULL DEFAULT 'player' CHECK (funcao IN ('player', 'staff'));
  `,
  `
  -- o que cada tipo de conta NÃO vê (shared/visao.ts): "tela" ou "tela.quadrado". Vazio = vê tudo; o administrador vê sempre
  CREATE TABLE escondidos (
    papel TEXT NOT NULL CHECK (papel IN ('player', 'staff')),
    item  TEXT NOT NULL,
    PRIMARY KEY (papel, item)
  ) WITHOUT ROWID;
  `,
  `
  -- a busca de VODs saiu da Home e virou uma tela: quem não via a lista (o quadrado ou a Home inteira) continua sem ver
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'vods' FROM escondidos WHERE item IN ('inicio', 'inicio.vods');
  DELETE FROM escondidos WHERE item = 'inicio.vods';
  `,
  `
  -- as melhores e as piores strats também abrem: quem não via a lista, onde elas abriam, continua sem abrir
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'strats.abrir' FROM escondidos WHERE item = 'strats.lista';
  `,
  `
  -- as duas telas de Maps ficaram com os mesmos quadrados: o que uma conta já não via numa (o quadrado ou a tela inteira) nasce
  -- escondido também na outra
  WITH novos (novo, antigo) AS (VALUES
    ('geral.bombs', 'mapas.bombs'), ('geral.bombsJogadores', 'mapas.bombsJogadores'), ('geral.perdidos', 'mapas.perdidos'),
    ('geral.bans', 'mapas.bans'), ('geral.operadores', 'mapas.operadores'), ('mapas.tempo', 'geral.tempo'))
  INSERT OR IGNORE INTO escondidos (papel, item)
  SELECT e.papel, n.novo FROM escondidos e JOIN novos n ON e.item IN (n.antigo, substr(n.antigo, 1, instr(n.antigo, '.') - 1));
  -- a tela desligada quadrado por quadrado (todos os que ela tinha) continua desligada: os novos dela também nascem escondidos
  INSERT OR IGNORE INTO escondidos (papel, item)
  SELECT papel, 'mapas.tempo' FROM escondidos
  WHERE item IN ('mapas.winrate', 'mapas.numeros', 'mapas.bombs', 'mapas.jogadores', 'mapas.duelos', 'mapas.perdidos', 'mapas.bans', 'mapas.operadores')
  GROUP BY papel HAVING COUNT(*) = 8;
  INSERT OR IGNORE INTO escondidos (papel, item)
  SELECT g.papel, n.column1 FROM (
    SELECT papel FROM escondidos
    WHERE item IN ('geral.winrate', 'geral.numeros', 'geral.tempo', 'geral.ranking', 'geral.duelos', 'geral.jogadores')
    GROUP BY papel HAVING COUNT(*) = 6
  ) g, (VALUES ('geral.bombs'), ('geral.bombsJogadores'), ('geral.perdidos'), ('geral.bans'), ('geral.operadores')) n;
  `,
  `
  -- o quadrado dos jogadores saiu das duas telas de Maps (os números deles ficam em Players)
  DELETE FROM escondidos WHERE item IN ('mapas.jogadores', 'geral.jogadores');
  `,
  `
  -- os goals (shared/goals.ts), escritos no site. jogador NULL = o time todo; prazo "2026-12-31" ou NULL = sem prazo
  CREATE TABLE goals (
    id         TEXT PRIMARY KEY,
    jogador    TEXT,
    lado       TEXT NOT NULL,
    texto      TEXT NOT NULL,
    prazo      TEXT,
    progresso  TEXT NOT NULL,
    criado_em  INTEGER NOT NULL,
    criado_por TEXT NOT NULL,
    feito_em   INTEGER
  );

  -- O cadastro dos arquivos; os bytes de cada um moram num objeto à parte, com o nome deste id (arquivo.ts).
  -- goal_id NULL = solto: o envio ainda não virou goal. chegou = quantos bytes já vieram; tipo e formato saem dos primeiros.
  -- saindo = 1: já não vale para ninguém; a linha some quando o objeto confirmar que apagou tudo.
  CREATE TABLE anexos (
    id        TEXT PRIMARY KEY,
    dono      TEXT NOT NULL,
    goal_id   TEXT UNIQUE REFERENCES goals (id),
    nome      TEXT NOT NULL,
    tamanho   INTEGER NOT NULL,
    chegou    INTEGER NOT NULL DEFAULT 0,
    tipo      TEXT,
    formato   TEXT,
    criado_em INTEGER NOT NULL,
    saindo    INTEGER NOT NULL DEFAULT 0 CHECK (saindo = 0 OR goal_id IS NULL)
  );
  `,
  `
  -- a agenda do time (shared/agenda.ts), que o script da planilha manda: só a última, numa linha só. corpo = os eventos, em JSON
  CREATE TABLE agenda (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    corpo       TEXT NOT NULL,
    de          TEXT NOT NULL,
    ate         TEXT NOT NULL,
    recebida_em INTEGER NOT NULL,
    enviada_em  INTEGER NOT NULL,
    versao      TEXT NOT NULL
  );
  -- a Home desligada quadrado por quadrado (todos os que ela tinha) continua desligada: os dois novos também nascem escondidos
  INSERT OR IGNORE INTO escondidos (papel, item)
  SELECT h.papel, n.column1 FROM (
    SELECT papel FROM escondidos WHERE item IN ('inicio.mapas', 'inicio.lados', 'inicio.tempo', 'inicio.opens')
    GROUP BY papel HAVING COUNT(*) = 4
  ) h, (VALUES ('inicio.goals'), ('inicio.agenda')) n;
  `,
  `
  -- o ranking dos mapas passou a existir também na tela de um mapa: quem não o via na que junta continua sem ver, e a tela de um mapa
  -- desligada quadrado por quadrado (todos os que ela tinha) continua desligada
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'mapas.ranking' FROM escondidos WHERE item IN ('geral', 'geral.ranking');
  INSERT OR IGNORE INTO escondidos (papel, item)
  SELECT papel, 'mapas.ranking' FROM escondidos
  WHERE item IN ('mapas.winrate', 'mapas.numeros', 'mapas.bombs', 'mapas.tempo', 'mapas.bans', 'mapas.duelos', 'mapas.perdidos', 'mapas.operadores')
  GROUP BY papel HAVING COUNT(*) = 8;
  `,
  `
  -- o ranking dos mapas ganhou as colunas do OPK: quem não via o OPK por mapa na Home (o quadro ou a tela inteira), ou o OPK nos números
  -- da mesma tela, continua sem ver
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'mapas.rankingOpk' FROM escondidos WHERE item IN ('inicio', 'inicio.opens', 'mapas.numeros');
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'geral.rankingOpk' FROM escondidos WHERE item IN ('inicio', 'inicio.opens', 'geral.numeros');
  `,
  `
  -- as strats e os mapas a trabalhar, na Home: quem não vê a lista de strats ou os bombs nasce sem eles, e a Home
  -- desligada quadrado por quadrado (todos os que ela tinha) continua desligada. O quadro dos goals some também com a aba Goals
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'inicio.strats' FROM escondidos WHERE item = 'strats.lista';
  INSERT OR IGNORE INTO escondidos (papel, item) SELECT papel, 'inicio.fracos' FROM escondidos WHERE item = 'mapas.bombs';
  INSERT OR IGNORE INTO escondidos (papel, item)
  SELECT h.papel, n.column1 FROM (
    SELECT papel FROM escondidos WHERE item IN ('inicio.mapas', 'inicio.lados', 'inicio.tempo', 'inicio.opens', 'inicio.agenda', 'inicio.goals', 'goals')
    GROUP BY papel HAVING COUNT(DISTINCT CASE item WHEN 'goals' THEN 'inicio.goals' ELSE item END) = 6
  ) h, (VALUES ('inicio.strats'), ('inicio.fracos')) n;
  `,
  `
  -- goal privado: só Staff, administradores, o próprio jogador e quem criou veem. dono = a conta que criou, que também mexe nele
  -- (NULL = goal de antes disto, quando só Staff e administradores criavam)
  ALTER TABLE goals ADD COLUMN privado INTEGER NOT NULL DEFAULT 0 CHECK (privado = 0 OR jogador IS NOT NULL);
  ALTER TABLE goals ADD COLUMN dono TEXT;
  -- cada goal diz se é privado: esconder os dos outros jogadores todos de uma vez deixou de existir
  DELETE FROM escondidos WHERE item = 'goals.outros';
  `,
  `
  -- a tela Duels saiu de Rounds
  DELETE FROM escondidos WHERE item IN ('duelos', 'duelos.numeros', 'duelos.lista');
  `,
  `
  -- o quadro First Duels saiu da tela de um jogador
  DELETE FROM escondidos WHERE item = 'jogadores.aberturas';
  `,
  `
  -- As logos dos times enviadas em People (logos.ts). chave = o time (shared/times.ts); nome = como estava na planilha. Com uma só, ela
  -- vale para os dois modos. id muda a cada imagem. Só tabelas novas: uma versão do site de antes disto continua funcionando com o banco
  CREATE TABLE logos (
    chave    TEXT NOT NULL,
    modo     TEXT NOT NULL CHECK (modo IN ('claro', 'escuro')),
    nome     TEXT NOT NULL,
    id       TEXT NOT NULL,
    tipo     TEXT NOT NULL CHECK (tipo IN ('image/webp', 'image/png')),
    conteudo BLOB NOT NULL,
    PRIMARY KEY (chave, modo)
  );
  -- os times escritos à mão, que a planilha ainda não tem
  CREATE TABLE times (chave TEXT PRIMARY KEY, nome TEXT NOT NULL);
  -- O registro das logos. Fica à parte porque a tela de antes disto quebra ao ler um tipo de evento que não conhece: se o site voltar
  -- para aquela versão, People continua abrindo. Os ids são da mesma fila da tabela "registro" (Banco.anotar)
  CREATE TABLE registro_a_parte (
    id      INTEGER PRIMARY KEY,
    quando  INTEGER NOT NULL,
    tipo    TEXT NOT NULL,
    quem    TEXT,
    alvo    TEXT,
    pais    TEXT,
    detalhe TEXT
  );
  `,
  `
  -- O nome que o site mostra no lugar do da planilha (logos.ts). chave = o time (shared/times.ts); nome = como ele está na planilha, que
  -- continua sendo o de tudo por dentro. Sem linha aqui, vale o da planilha. Só uma tabela nova: nada do que já existe muda, e uma
  -- versão do site de antes disto continua funcionando com o banco
  CREATE TABLE nomes_dos_times (chave TEXT PRIMARY KEY, nome TEXT NOT NULL, exibido TEXT NOT NULL);
  `,
  // A tela das partidas oficiais saiu do site em 01/2027. Este passo e o seguinte já rodaram no banco e não se mexe neles: as tabelas
  // ficam guardadas, sem uso, e a tela volta com tudo se um dia voltar.
  `
  -- As partidas oficiais (partidas.ts), que não vêm da planilha. corpo = a partida inteira em JSON, já conferida; hash = o dela;
  -- indice = o hash do que o índice da fonte dizia; marca = o que a fonte deu para perguntar "mudou?" (JSON). Só tabelas novas: uma
  -- versão do site de antes disto continua funcionando com o banco
  CREATE TABLE partidas (
    id      TEXT PRIMARY KEY,
    dia     TEXT NOT NULL,
    corpo   TEXT NOT NULL,
    hash    TEXT NOT NULL,
    indice  TEXT NOT NULL,
    marca   TEXT,
    lida_em INTEGER NOT NULL
  );
  -- cada gravação, para poder desfazer a última
  CREATE TABLE gravacoes_de_partidas (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    quando      INTEGER NOT NULL,
    novas       INTEGER NOT NULL,
    atualizadas INTEGER NOT NULL,
    -- o tamanho que a fonte tinha antes dela (JSON)
    regua       TEXT
  );
  -- o que cada gravação trocou. corpo NULL = a partida era nova
  CREATE TABLE partidas_de_antes (
    gravacao INTEGER NOT NULL REFERENCES gravacoes_de_partidas (id) ON DELETE CASCADE,
    id       TEXT NOT NULL,
    dia      TEXT,
    corpo    TEXT,
    hash     TEXT,
    indice   TEXT,
    marca    TEXT,
    lida_em  INTEGER,
    PRIMARY KEY (gravacao, id)
  );
  -- a tela nasce só para administradores: eles a mostram em Visibility quando quiserem
  INSERT OR IGNORE INTO escondidos (papel, item) VALUES ('player', 'partidas'), ('staff', 'partidas');
  `,
  `
  -- As logos das partidas oficiais (partidas.ts): também são as da fonte, e não têm nada a ver com as dos treinos (tabela "logos").
  -- nome = o time como a fonte escreve; logo = o caminho da imagem na fonte. Só tabelas novas
  CREATE TABLE times_das_partidas (nome TEXT PRIMARY KEY, logo TEXT NOT NULL);
  -- conteudo = o WebP pequeno que o coletor fez; NULL = ainda não deu para buscar. marca = o que a fonte deu para perguntar "mudou?" (JSON)
  CREATE TABLE logos_das_partidas (
    caminho  TEXT PRIMARY KEY,
    marca    TEXT,
    conteudo BLOB,
    vista_em INTEGER NOT NULL
  );
  `,
  `
  -- As estatísticas agregadas de r6tv.online (stats.ts). Só a última, comprimida (gzip). O coletor (ferramentas/scraper/) manda
  -- assinado com a chave dele, e a tela lê via /api/stats. Os dados são winrates, picks, bans e performance por mapa/evento/time.
  CREATE TABLE stats (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    versao      TEXT NOT NULL,
    corpo       BLOB NOT NULL,
    tamanho     INTEGER NOT NULL,
    recebido_em INTEGER NOT NULL
  );
  `,
  `
  -- As versões anteriores dos stats (stats.ts), para o administrador voltar a uma delas. contagem = o tamanho dela (JSON);
  -- conferido_em = a última coleta que a trouxe. Só uma tabela nova: a versão do site de antes disto continua funcionando com o banco
  CREATE TABLE stats_de_antes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    versao       TEXT NOT NULL,
    corpo        BLOB NOT NULL,
    tamanho      INTEGER NOT NULL,
    recebido_em  INTEGER NOT NULL,
    conferido_em INTEGER NOT NULL,
    contagem     TEXT NOT NULL
  );
  `,
  `
  -- A tela das partidas oficiais saiu do site: a chave do coletor dela deixa de existir, para não voltar a valer se um dia a tela voltar
  -- (gera-se outra). As partidas e o filtro ficam guardados
  DELETE FROM ajustes WHERE chave IN ('chave_partidas_sal', 'chave_partidas_em', 'chave_partidas_de');
  `,
];
