import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RespostaEu, RespostaLinkDeSenha, RespostaRegistro, RespostaUsuarios } from '../shared/contrato';
import { type Aparelho, CODIGO, DIA, HORA, MINUTO, SENHA, type Servidor, subir } from './servidor';

describe('o primeiro administrador', () => {
  it('só nasce com o código certo, uma vez só, mesmo com dois pedidos ao mesmo tempo', async () => {
    const s = await subir();
    try {
      const a = s.aparelho();
      expect((await a.get('/api/situacao')).corpo).toEqual({ instalado: false, configurado: true });
      // antes dele ninguém se cadastra
      expect((await a.post('/api/cadastro', { papel: 'player', nome: 'Fulano', login: 'fulano', senha: SENHA })).corpo.erro).toBe('nao_instalado');
      expect((await a.post('/api/instalar', { codigo: 'codigo-errado-000', nome: 'X Y', login: 'intruso', senha: SENHA })).corpo.erro).toBe('codigo_errado');

      const dados = (i: number) => ({ codigo: CODIGO, nome: `Chefe ${i}`, login: `chefe${i}`, senha: SENHA });
      const respostas = await Promise.all([1, 2, 3, 4].map((i) => s.aparelho(`192.0.2.${i}`).post('/api/instalar', dados(i))));
      expect(respostas.map((r) => r.status).sort()).toEqual([201, 409, 409, 409]);
      expect(respostas.filter((r) => r.status === 409).every((r) => r.corpo.erro === 'ja_instalado' && !r.cabecalhos.has('Set-Cookie'))).toBe(true);
      expect(await s.sql("SELECT COUNT(*) AS n FROM usuarios WHERE papel = 'admin'")).toEqual([{ n: 1 }]);
      expect((await a.get('/api/situacao')).corpo).toEqual({ instalado: true, configurado: true });
    } finally {
      await s.parar();
    }
  });

  it('o código não pode ser adivinhado: trava depois de 5 tentativas', async () => {
    const s = await subir();
    try {
      const a = s.aparelho();
      const tentar = (codigo: string) => a.post('/api/instalar', { codigo, nome: 'Fulano', login: 'fulano', senha: SENHA });
      for (let i = 0; i < 5; i++) expect((await tentar(`chute-numero-${i}`)).corpo.erro).toBe('codigo_errado');
      const travado = await tentar(CODIGO);
      expect(travado.status).toBe(429);
      expect(Number(travado.cabecalhos.get('Retry-After'))).toBeGreaterThan(3000);
      await s.andar(HORA + 1);
      expect((await tentar(CODIGO)).status).toBe(201);
    } finally {
      await s.parar();
    }
  });

  it('sem as variáveis secretas o site não atende, e diz por quê', async () => {
    const s = await subir({ SEGREDO: 'curto' });
    try {
      const a = s.aparelho();
      expect((await a.get('/api/situacao')).corpo).toEqual({ instalado: false, configurado: false });
      const r = await a.post('/api/instalar', { codigo: CODIGO, nome: 'Fulano', login: 'fulano', senha: SENHA });
      expect([r.status, r.corpo.erro]).toEqual([503, 'sem_configuracao']);
    } finally {
      await s.parar();
    }
  });
});

it('criar o administrador e entrar devolvem a mesma pessoa do GET /api/eu: a tela abre direto com essa resposta', async () => {
  const s = await subir();
  try {
    const a = s.aparelho();
    const criou = await a.post<RespostaEu>('/api/instalar', { codigo: CODIGO, nome: 'Dona Chefe', login: 'chefe', senha: SENHA });
    const eu = (await a.get<RespostaEu>('/api/eu')).corpo;
    expect([criou.status, criou.corpo]).toEqual([201, eu]);
    expect(eu.pessoa).toMatchObject({ nome: 'Dona Chefe', login: 'chefe', papel: 'admin', dono: true });
    const outro = s.aparelho();
    expect((await outro.post<RespostaEu>('/api/entrar', { login: 'chefe', senha: SENHA })).corpo).toEqual(eu);
  } finally {
    await s.parar();
  }
});

describe('contas', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
  });
  afterAll(() => s.parar());

  it('quem se cadastra espera, não vê nada, e entra depois de aceito', async () => {
    const a = s.aparelho('192.0.2.10');
    const r = await a.post('/api/cadastro', { papel: 'player', nome: '  Maria   Silva ', login: ' Maria@time.exemplo ', senha: SENHA });
    expect([r.status, r.corpo]).toEqual([202, { ok: true, estado: 'esperando' }]);
    expect(a.cookies.size).toBe(0);
    expect((await a.get('/api/dados')).corpo).toEqual({ erro: 'sem_sessao' });
    const espera = await a.post('/api/entrar', { login: 'maria@time.exemplo', senha: SENHA });
    expect([espera.status, espera.corpo.erro, a.cookies.size]).toEqual([403, 'esperando', 0]);

    expect((await chefe.get<RespostaEu>('/api/eu')).corpo.admin).toEqual({ esperando: 1, remessaSegurada: false });
    const { corpo } = await chefe.get<RespostaUsuarios>('/api/admin/usuarios');
    const maria = corpo.usuarios.find((u) => u.login === 'maria@time.exemplo')!;
    expect(maria).toMatchObject({ nome: 'Maria Silva', estado: 'esperando', papel: 'player', sessoesAbertas: 0 });
    expect(JSON.stringify(corpo)).not.toMatch(/senha|s1\$/);
    expect((await chefe.post(`/api/admin/usuarios/${maria.id}/aceitar`)).status).toBe(200);
    // aceitar de novo (outro administrador clicou antes) avisa em vez de fingir
    expect((await chefe.post(`/api/admin/usuarios/${maria.id}/aceitar`)).corpo.erro).toBe('estado_errado');

    const entrou = await a.post<RespostaEu>('/api/entrar', { login: 'MARIA@time.exemplo', senha: SENHA });
    expect(entrou.corpo).toEqual({ pessoa: { id: maria.id, nome: 'Maria Silva', login: 'maria@time.exemplo', papel: 'player', jogador: null }, escondidos: ['partidas'] });
    expect((await a.get('/api/eu')).status).toBe(200);
    expect((await a.get('/api/dados')).corpo.erro).toBe('sem_dados');
  });

  it('o cookie é fechado e no banco só fica o hash dele', async () => {
    const a = await s.pessoa(chefe, 'cookie');
    const r = await a.post('/api/entrar', { login: 'cookie', senha: SENHA });
    const [sessao] = r.cabecalhos.getSetCookie().filter((c) => c.startsWith('__Host-sessao='));
    expect(sessao).toMatch(/^__Host-sessao=[\w-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=1209600$/);
    const tudo = JSON.stringify([await s.sql('SELECT * FROM sessoes'), await s.sql('SELECT * FROM usuarios'), await s.sql('SELECT * FROM registro')]);
    expect(tudo).not.toContain(a.cookies.get('__Host-sessao'));
    expect(tudo).not.toContain(SENHA);
    expect(tudo).not.toContain('192.0.2'); // nem o endereço de quem entrou
  });

  it('o cadastro não revela se o usuário já existe', async () => {
    const novo = await s.aparelho('192.0.2.20').post('/api/cadastro', { papel: 'player', nome: 'Outro Nome', login: 'joana', senha: SENHA });
    const repetido = await s.aparelho('192.0.2.21').post('/api/cadastro', { papel: 'player', nome: 'Outro Nome', login: 'joana', senha: SENHA + 'x' });
    expect([repetido.status, repetido.corpo]).toEqual([novo.status, novo.corpo]);
    // e o segundo não mexeu na conta do primeiro
    expect((await s.aparelho('192.0.2.22').post('/api/entrar', { login: 'joana', senha: SENHA })).corpo.erro).toBe('esperando');
    // entrar com usuário que não existe e com senha errada também dão a mesma resposta
    const errada = await s.aparelho('192.0.2.23').post('/api/entrar', { login: 'joana', senha: 'errada demais 1' });
    const ninguem = await s.aparelho('192.0.2.23').post('/api/entrar', { login: 'ninguem', senha: 'errada demais 1' });
    expect([errada.status, errada.corpo]).toEqual([401, { erro: 'login_ou_senha' }]);
    expect([ninguem.status, ninguem.corpo]).toEqual([errada.status, errada.corpo]);
  });

  it('uma página aberta antes da escolha da função ainda consegue pedir acesso: entra na fila como player', async () => {
    const r = await s.aparelho('192.0.2.35').post('/api/cadastro', { nome: 'Pagina Antiga', login: 'antiga', senha: SENHA });
    expect([r.status, r.corpo]).toEqual([202, { ok: true, estado: 'esperando' }]);
    const { usuarios } = (await chefe.get<RespostaUsuarios>('/api/admin/usuarios')).corpo;
    expect(usuarios.find((u) => u.login === 'antiga')).toMatchObject({ papel: 'player', estado: 'esperando' });
  });

  it('recusa senha fraca e campo torto', async () => {
    const tentar = async (mais: object) => {
      const r = await s.aparelho('192.0.2.30').post('/api/cadastro', { papel: 'player', nome: 'Roberto Lima', login: 'roberto', senha: SENHA, ...mais });
      return r.corpo.erro + (r.corpo.campo ? `:${r.corpo.campo}` : '');
    };
    expect(await tentar({ senha: 'curta1' })).toBe('senha_curta:senha');
    expect(await tentar({ senha: 'x9'.repeat(65) })).toBe('senha_longa:senha');
    expect(await tentar({ senha: 'password123' })).toBe('senha_comum:senha');
    expect(await tentar({ senha: '1234567890' })).toBe('senha_comum:senha');
    expect(await tentar({ senha: 'Roberto2031' })).toBe('senha_parecida:senha');
    for (const papel of ['admin', 'usuario', 'dono', '', 'Staff']) expect([papel, await tentar({ papel })]).toEqual([papel, 'campo_invalido:papel']);
    expect(await tentar({ login: 'a b' })).toBe('campo_invalido:login');
    expect(await tentar({ login: 'ro' })).toBe('campo_invalido:login');
    expect(await tentar({ login: '<script>' })).toBe('campo_invalido:login');
    expect(await tentar({ nome: ' \u200b ' })).toBe('campo_invalido:nome');
    expect(await tentar({ nome: 7 })).toBe('campo_invalido:nome');
    expect(await tentar({ senha: undefined })).toBe('campo_invalido:senha');
    expect(await s.sql("SELECT 1 FROM usuarios WHERE login = 'roberto'")).toEqual([]);
  });

  it('limita os cadastros por lugar', async () => {
    const a = s.aparelho('192.0.2.40');
    const cadastrar = (i: number) => a.post('/api/cadastro', { papel: 'player', nome: 'Robo Chato', login: `robo${i}`, senha: SENHA });
    for (let i = 0; i < 15; i++) expect((await cadastrar(i)).status).toBe(202);
    expect((await cadastrar(16)).corpo.erro).toBe('muitas_tentativas');
    // no IPv6, trocar o fim do endereço não adianta: é a mesma casa
    const v6 = (i: number) => s.aparelho(`2001:db8:1:2::${i}`).post('/api/cadastro', { papel: 'player', nome: 'Robo Chato', login: `casa${i}`, senha: SENHA });
    for (let i = 1; i <= 15; i++) expect((await v6(i)).status).toBe(202);
    expect((await v6(16)).status).toBe(429);
  });
});

describe('sessões', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
  });
  afterAll(() => s.parar());

  it('quem é removido ou bloqueado cai no pedido seguinte, em todos os aparelhos', async () => {
    const [celular, outro] = [await s.pessoa(chefe, 'saindo'), await s.pessoa(chefe, 'travado')];
    const computador = s.aparelho('192.0.2.50');
    await computador.post('/api/entrar', { login: 'saindo', senha: SENHA });
    for (const a of [celular, computador, outro]) expect((await a.get('/api/eu')).status).toBe(200);

    expect((await chefe.post(`/api/admin/usuarios/${celular.id}/remover`)).status).toBe(200);
    for (const a of [celular, computador]) {
      expect((await a.get('/api/eu')).corpo).toEqual({ erro: 'sem_sessao' });
      expect((await a.get('/api/dados')).corpo).toEqual({ erro: 'sem_sessao' });
      expect((await a.post('/api/minha-senha', { atual: SENHA, nova: SENHA + '!' })).corpo).toEqual({ erro: 'sem_sessao' });
    }
    expect((await celular.post('/api/entrar', { login: 'saindo', senha: SENHA })).corpo.erro).toBe('login_ou_senha');
    expect(await s.sql('SELECT 1 FROM sessoes WHERE usuario_id = ?', celular.id)).toEqual([]);

    await chefe.post(`/api/admin/usuarios/${outro.id}/bloquear`);
    expect((await outro.get('/api/eu')).status).toBe(401);
    expect((await outro.post('/api/entrar', { login: 'travado', senha: SENHA })).corpo.erro).toBe('bloqueado');
    await chefe.post(`/api/admin/usuarios/${outro.id}/desbloquear`);
    expect((await outro.get('/api/eu')).status).toBe(401); // a sessão velha não ressuscita
    expect((await outro.post('/api/entrar', { login: 'travado', senha: SENHA })).status).toBe(200);
  });

  it('removido enquanto a senha está sendo conferida: não entra', async () => {
    const a = await s.pessoa(chefe, 'corrida');
    const [entrou] = await Promise.all([
      a.post('/api/entrar', { login: 'corrida', senha: SENHA }),
      chefe.post(`/api/admin/usuarios/${a.id}/remover`),
    ]);
    // qualquer que seja a ordem, ninguém fica dentro
    expect([200, 401]).toContain(entrou.status);
    expect((await a.get('/api/eu')).status).toBe(401);
  });

  it('sai deste aparelho ou de todos', async () => {
    const a = await s.pessoa(chefe, 'anda');
    const b = s.aparelho('192.0.2.60');
    await b.post('/api/entrar', { login: 'anda', senha: SENHA });
    const copia = a.cookies.get('__Host-sessao')!;
    // o navegador também esquece o que guardou: sem isso, o "voltar" ainda mostraria o anexo de um goal
    const sair = async (x: typeof b, caminho: string) => {
      const r = await x.post(caminho);
      return [r.status, r.cabecalhos.get('Clear-Site-Data')];
    };
    expect(await sair(a, '/api/sair')).toEqual([200, '"cache"']);
    a.cookies.set('__Host-sessao', copia); // guardar o cookie antigo não adianta
    expect((await a.get('/api/eu')).status).toBe(401);
    expect((await b.get('/api/eu')).status).toBe(200);
    await a.post('/api/entrar', { login: 'anda', senha: SENHA });
    expect(await sair(b, '/api/sair-de-todos')).toEqual([200, '"cache"']);
    expect([(await a.get('/api/eu')).status, (await b.get('/api/eu')).status]).toEqual([401, 401]);
  });

  it('trocar a senha pede a atual e derruba os outros aparelhos', async () => {
    const a = await s.pessoa(chefe, 'troca');
    const b = s.aparelho('192.0.2.61');
    await b.post('/api/entrar', { login: 'troca', senha: SENHA });
    const nova = 'elefante verde 77 ondas';
    expect((await a.post('/api/minha-senha', { atual: 'nao e essa 123', nova })).corpo).toEqual({ erro: 'senha_atual_errada', campo: 'atual' });
    expect((await a.post('/api/minha-senha', { atual: SENHA, nova: 'curta' })).corpo.erro).toBe('senha_curta');
    expect((await a.post('/api/minha-senha', { atual: SENHA, nova })).status).toBe(200);
    expect([(await a.get('/api/eu')).status, (await b.get('/api/eu')).status]).toEqual([200, 401]);
    expect((await b.post('/api/entrar', { login: 'troca', senha: SENHA })).status).toBe(401);
    expect((await b.post('/api/entrar', { login: 'troca', senha: nova })).status).toBe(200);
  });

  it('cookie inventado ou torto não entra', async () => {
    for (const valor of ['x', 'a'.repeat(43), 'a'.repeat(5000), "' OR 1=1 --", '%00', '']) {
      const a = s.aparelho();
      a.cookies.set('__Host-sessao', valor);
      expect((await a.get('/api/eu')).status).toBe(401);
    }
  });

  it('a sessão usada se renova, a parada vence em 14 dias, e nenhuma passa de 60', async () => {
    const a = await s.pessoa(chefe, 'tempo');
    const parado = s.aparelho('192.0.2.62');
    await parado.post('/api/entrar', { login: 'tempo', senha: SENHA });
    expect((await a.get('/api/eu')).cabecalhos.getSetCookie()).toEqual([]); // não grava a cada clique
    for (let dia = 10; dia <= 50; dia += 10) {
      await s.andar(10 * DIA);
      const r = await a.get('/api/eu');
      expect([dia, r.status]).toEqual([dia, 200]);
      expect(r.cabecalhos.getSetCookie()[0]).toMatch(dia === 50 ? /Max-Age=8\d{5}$/ : /Max-Age=1209600$/);
    }
    expect((await parado.get('/api/eu')).status).toBe(401);
    await s.andar(9.9 * DIA);
    expect((await a.get('/api/eu')).status).toBe(200);
    await s.andar(0.2 * DIA);
    expect((await a.get('/api/eu')).status).toBe(401);
    // a faxina de um dia joga fora o que venceu
    await s.faxina();
    expect(await s.sql('SELECT COUNT(*) AS n FROM sessoes')).toEqual([{ n: 0 }]);
    expect(await s.sql('SELECT COUNT(*) AS n FROM tentativas')).toEqual([{ n: 0 }]);
  });
});

describe('quem tenta adivinhar a senha', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
  });
  afterAll(() => s.parar());
  const errar = (a: Aparelho, login: string) => a.post('/api/entrar', { login, senha: 'chute qualquer 1' });

  it('trava depois de 5 erros do mesmo lugar, até com a senha certa; o tempo destrava', async () => {
    await s.pessoa(chefe, 'alvo');
    const ladrao = s.aparelho('192.0.2.70');
    for (let i = 0; i < 5; i++) expect((await errar(ladrao, 'alvo')).status).toBe(401);
    const r = await ladrao.post('/api/entrar', { login: 'alvo', senha: SENHA });
    expect([r.status, r.corpo.erro]).toEqual([429, 'muitas_tentativas']);
    expect(r.corpo.espera).toBeGreaterThan(60);
    // usuário que não existe trava igualzinho
    for (let i = 0; i < 5; i++) expect((await errar(ladrao, 'fantasma')).status).toBe(401);
    expect((await errar(ladrao, 'fantasma')).status).toBe(429);
    await s.andar(16 * MINUTO);
    expect((await ladrao.post('/api/entrar', { login: 'alvo', senha: SENHA })).status).toBe(200);
  });

  it('mil pedidos ao mesmo tempo não passam na frente da contagem', async () => {
    await s.pessoa(chefe, 'rajada');
    const ladrao = s.aparelho('192.0.2.71');
    const respostas = await Promise.all(Array.from({ length: 40 }, () => errar(ladrao, 'rajada')));
    expect(respostas.filter((r) => r.status === 401)).toHaveLength(5);
    expect(respostas.filter((r) => r.status === 429)).toHaveLength(35);
  });

  it('muitos usuários do mesmo lugar também travam', async () => {
    const ladrao = s.aparelho('192.0.2.72');
    for (let i = 0; i < 30; i++) expect((await errar(ladrao, `pessoa${i}`)).status).toBe(401);
    expect((await errar(ladrao, 'pessoa31')).status).toBe(429);
  });

  it('de muitos lugares contra uma pessoa: trava, mas não tranca a dona no aparelho dela', async () => {
    const dona = await s.pessoa(chefe, 'famosa');
    for (let i = 0; i < 40; i++) expect((await errar(s.aparelho(`100.64.${i}.1`), 'famosa')).status).toBe(401);
    expect((await errar(s.aparelho('100.64.99.1'), 'famosa')).status).toBe(429);
    await dona.post('/api/sair');
    expect((await dona.post('/api/entrar', { login: 'famosa', senha: SENHA })).status).toBe(200);
    // o cookie do aparelho não serve para outra pessoa nem pode ser inventado
    const esperto = s.aparelho('100.64.98.1');
    esperto.cookies.set('__Host-aparelho', dona.cookies.get('__Host-aparelho')!.replace(/^./, (l) => (l === 'A' ? 'B' : 'A')));
    expect((await errar(esperto, 'famosa')).status).toBe(429);
  });

  it('fica no registro, sem o que foi digitado', async () => {
    const { corpo } = await chefe.get<RespostaRegistro>('/api/admin/registro');
    expect(corpo.eventos.find((e) => e.tipo === 'entrada_errada')).toMatchObject({ alvo: 'Fulana famosa', pais: 'BR', quem: null });
    expect(corpo.eventos.some((e) => e.tipo === 'entrada_travada')).toBe(true);
    expect(JSON.stringify(corpo)).not.toMatch(/chute|fantasma|192\.0\.2|100\.64/);
    // em páginas de 100
    expect(corpo.proximo).toBeNull();
    await s.sql("INSERT INTO registro (quando, tipo) WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 120) SELECT i, 'entrou' FROM n");
    const primeira = (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
    expect(primeira.eventos).toHaveLength(100);
    const resto = (await chefe.get<RespostaRegistro>(`/api/admin/registro?antes=${primeira.proximo}`)).corpo;
    expect(resto.eventos[0]!.id).toBe(primeira.proximo! - 1);
    expect(resto.eventos).toHaveLength(20 + corpo.eventos.length);
    expect((await chefe.get('/api/admin/registro?antes=1%20OR%201')).status).toBe(400);
  });
});

describe('link de senha nova', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
  });
  afterAll(() => s.parar());
  const gerar = async (id: string) => {
    const r = await chefe.post<RespostaLinkDeSenha>(`/api/admin/usuarios/${id}/link-de-senha`);
    expect(r.status).toBe(201);
    return r.corpo.caminho.replace('/nova-senha#', '');
  };
  const nova = 'pinguim laranja 88 rios';

  it('vale uma vez, derruba as sessões, e a senha fraca não gasta o link', async () => {
    const a = await s.pessoa(chefe, 'esqueceu');
    const codigo = await gerar(a.id);
    const fora = s.aparelho('192.0.2.80');
    expect((await fora.post('/api/senha-nova/conferir', { codigo })).corpo).toMatchObject({ login: 'esqueceu' });
    expect((await fora.post('/api/senha-nova', { codigo, senha: 'curta' })).corpo.erro).toBe('senha_curta');
    const duas = await Promise.all([1, 2].map((i) => s.aparelho(`192.0.2.8${i}`).post('/api/senha-nova', { codigo, senha: `${nova} ${i}` })));
    expect(duas.map((r) => r.status).sort()).toEqual([200, 410]);
    expect((await a.get('/api/eu')).status).toBe(401);
    const certa = `${nova} ${duas[0]!.status === 200 ? 1 : 2}`;
    expect((await fora.post('/api/entrar', { login: 'esqueceu', senha: certa })).status).toBe(200);
    expect(JSON.stringify(await s.sql('SELECT * FROM links_de_senha'))).not.toContain(codigo);
  });

  it('vence em um dia, morre quando sai outro, e não serve para quem foi bloqueado', async () => {
    const a = await s.pessoa(chefe, 'prazos');
    const velho = await gerar(a.id);
    const novo = await gerar(a.id);
    const usar = (codigo: string) => s.aparelho('192.0.2.83').post('/api/senha-nova', { codigo, senha: nova });
    expect((await usar(velho)).corpo.erro).toBe('link_invalido');
    await s.andar(DIA + 1);
    expect((await usar(novo)).corpo.erro).toBe('link_invalido');
    await chefe.post('/api/entrar', { login: 'chefe', senha: SENHA });
    const outro = await gerar(a.id);
    await chefe.post(`/api/admin/usuarios/${a.id}/bloquear`);
    expect((await usar(outro)).corpo.erro).toBe('link_invalido');
    expect((await chefe.post(`/api/admin/usuarios/${a.id}/link-de-senha`)).corpo.erro).toBe('estado_errado');
  });

  it('se o dono esquecer a senha, um código novo na hospedagem devolve a conta', async () => {
    // (o código é trocado na hospedagem; aqui, esquecendo que o atual foi usado)
    await s.sql('DELETE FROM codigos_usados');
    const a = s.aparelho('192.0.2.90');
    expect((await a.post('/api/instalar', { codigo: CODIGO, nome: 'Dona Chefe', login: 'chefe', senha: nova })).status).toBe(201);
    expect((await a.get('/api/admin/usuarios')).status).toBe(200);
    expect((await chefe.get('/api/eu')).status).toBe(401); // as sessões antigas dela caíram
    expect(await s.sql("SELECT COUNT(*) AS n FROM usuarios WHERE login = 'chefe'")).toEqual([{ n: 1 }]);
    expect(await s.sql('SELECT login FROM usuarios WHERE dono = 1')).toEqual([{ login: 'chefe' }]);

    // quem usa o código passa a ser o dono, mesmo com outro usuário; o anterior segue administrador, sem a proteção
    await s.sql('DELETE FROM codigos_usados');
    const b = s.aparelho('192.0.2.91');
    expect((await b.post('/api/instalar', { codigo: CODIGO, nome: 'Outra Conta', login: 'chefe2', senha: nova })).status).toBe(201);
    expect(await s.sql('SELECT login FROM usuarios WHERE dono = 1')).toEqual([{ login: 'chefe2' }]);
    expect(await s.sql("SELECT papel, estado FROM usuarios WHERE login = 'chefe'")).toEqual([{ papel: 'admin', estado: 'aceito' }]);
  });
});
