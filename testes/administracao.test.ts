import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RespostaRegistro, RespostaUsuarios } from '../shared/contrato';
import { type Aparelho, SENHA, type Servidor, subir } from './servidor';

describe('o que o administrador pode', () => {
  let s: Servidor;
  let chefe: Aparelho;
  let idDoChefe: string;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
    idDoChefe = await s.idDe(chefe, 'chefe');
  });
  afterAll(() => s.parar());
  const agir = (quem: Aparelho, id: string, acao: string) => quem.post(`/api/admin/usuarios/${id}/${acao}`);

  it('ninguém mais chega perto: nem de fora, nem quem é só usuário', async () => {
    const comum = await s.pessoa(chefe, 'comum');
    const rotas: [string, string][] = [
      ['GET', '/api/admin/usuarios'], ['GET', '/api/admin/registro'], ['GET', '/api/admin/dados'], ['GET', '/api/admin/nada'],
      ['POST', '/api/admin/dados/chave'], ['POST', '/api/admin/dados/1/usar'], ['POST', '/api/admin/dados/1/descartar'], ['POST', '/api/admin/dados/1/voltar'],
      ...['aceitar', 'recusar', 'bloquear', 'desbloquear', 'remover', 'promover', 'rebaixar', 'desconectar', 'link-de-senha'].map(
        (acao): [string, string] => ['POST', `/api/admin/usuarios/${idDoChefe}/${acao}`],
      ),
    ];
    for (const [metodo, caminho] of rotas) {
      const fazer = (a: Aparelho) => (metodo === 'GET' ? a.get(caminho) : a.post(caminho));
      const deFora = await fazer(s.aparelho());
      expect([caminho, deFora.status, deFora.corpo]).toEqual([caminho, 401, { erro: 'sem_sessao' }]);
      const doComum = await fazer(comum);
      expect([caminho, doComum.status, doComum.corpo]).toEqual([caminho, 403, { erro: 'so_administrador' }]);
    }
    expect((await chefe.get('/api/eu')).status).toBe(200);
  });

  it('o último administrador não pode ser removido, bloqueado nem rebaixado, nem por ele mesmo', async () => {
    for (const acao of ['remover', 'bloquear', 'rebaixar']) {
      const r = await agir(chefe, idDoChefe, acao);
      expect([acao, r.status, r.corpo.erro]).toEqual([acao, 409, 'ultimo_administrador']);
    }
    // um administrador bloqueado não conta como administrador
    const vice = await s.pessoa(chefe, 'vice');
    expect((await agir(chefe, vice.id, 'promover')).status).toBe(200);
    expect((await agir(chefe, vice.id, 'promover')).corpo.erro).toBe('estado_errado');
    expect((await vice.get('/api/admin/usuarios')).status).toBe(200); // vale na hora, sem entrar de novo
    await agir(chefe, vice.id, 'bloquear');
    expect((await agir(chefe, idDoChefe, 'rebaixar')).corpo.erro).toBe('ultimo_administrador');
    await agir(chefe, vice.id, 'desbloquear');
    await agir(chefe, vice.id, 'rebaixar');
    await vice.post('/api/entrar', { login: 'vice', senha: SENHA });
    expect((await vice.get('/api/admin/usuarios')).corpo.erro).toBe('so_administrador');
  });

  it('dois administradores se rebaixando (ou se removendo) ao mesmo tempo: sempre sobra um', async () => {
    for (const acao of ['rebaixar', 'remover', 'bloquear']) {
      const s2 = await subir();
      try {
        const a = await s2.instalar();
        const b = await s2.pessoa(a, 'outra');
        await agir(a, b.id, 'promover');
        const idA = await s2.idDe(a, 'chefe');
        const respostas = await Promise.all([agir(a, b.id, acao), agir(b, idA, acao)]);
        expect(respostas.filter((r) => r.status === 200)).toHaveLength(1);
        expect(await s2.sql("SELECT COUNT(*) AS n FROM usuarios WHERE papel = 'admin' AND estado = 'aceito'")).toEqual([{ n: 1 }]);
      } finally {
        await s2.parar();
      }
    }
  });

  it('recusa um pedido, pode voltar atrás, e desconecta alguém sem bloquear', async () => {
    const a = s.aparelho('192.0.2.100');
    await a.post('/api/cadastro', { nome: 'Pessoa Errada', login: 'errada', senha: SENHA });
    const id = await s.idDe(chefe, 'errada');
    expect((await agir(chefe, id, 'promover')).corpo.erro).toBe('estado_errado');
    await agir(chefe, id, 'recusar');
    expect((await a.post('/api/entrar', { login: 'errada', senha: SENHA })).corpo.erro).toBe('recusado');
    expect((await agir(chefe, id, 'aceitar')).status).toBe(200);
    expect((await a.post('/api/entrar', { login: 'errada', senha: SENHA })).status).toBe(200);
    await agir(chefe, id, 'desconectar');
    expect((await a.get('/api/eu')).status).toBe(401);
    expect((await a.post('/api/entrar', { login: 'errada', senha: SENHA })).status).toBe(200);
  });

  it('id ou ação que não existe', async () => {
    expect((await agir(chefe, 'nao-existe', 'aceitar')).status).toBe(404);
    expect((await agir(chefe, idDoChefe, 'explodir')).status).toBe(404);
    expect((await agir(chefe, idDoChefe, 'toString')).status).toBe(404);
    expect((await chefe.get('/api/admin/nada')).status).toBe(404);
  });

  it('tudo fica no registro, com o nome de quem fez, mesmo de quem já saiu', async () => {
    const a = await s.pessoa(chefe, 'some', 'Pessoa que Some');
    await agir(chefe, a.id, 'remover');
    const { eventos } = (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
    const doSumido = eventos.filter((e) => e.alvo === 'Pessoa que Some' || e.quem === 'Pessoa que Some').map((e) => [e.tipo, e.quem]);
    expect(doSumido).toEqual([['removeu', 'Dona Chefe'], ['entrou', 'Pessoa que Some'], ['aceitou', 'Dona Chefe'], ['cadastro', null]]);
    const { usuarios } = (await chefe.get<RespostaUsuarios>('/api/admin/usuarios')).corpo;
    expect(usuarios.find((u) => u.login === 'comum')).toMatchObject({ decididoPor: 'Dona Chefe', sessoesAbertas: 1 });
  });
});
