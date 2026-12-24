import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Remessa, RespostaAdminDados, RespostaLinkDeSenha, RespostaRegistro, RespostaUsuarios } from '../shared/contrato';
import { type Aparelho, SENHA, type Servidor, subir } from './servidor';

const vazia = { primeiraLinha: 1, linhas: [['x']] };
/** Uma remessa qualquer, só para ver se a assinatura ainda passa. */
const remessaVazia = (): Remessa => ({ formato: 1, tabelas: { mapas: vazia, rounds: vazia, eventos: vazia } });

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
      ['GET', '/api/admin/visao'], ['POST', '/api/admin/visao/esconder'], ['POST', '/api/admin/visao/mostrar'],
      ['POST', '/api/admin/pedidos/apagar'], ['POST', '/api/admin/dados/chave'], ['POST', '/api/admin/dados/1/usar'], ['POST', '/api/admin/dados/1/descartar'], ['POST', '/api/admin/dados/1/voltar'],
      ...['aceitar', 'recusar', 'bloquear', 'desbloquear', 'remover', 'admin', 'staff', 'player', 'desconectar', 'link-de-senha', 'jogador', 'sem-jogador'].map(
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

  it('o primeiro administrador não pode ser bloqueado, removido, rebaixado nem desconectado: por ninguém', async () => {
    // um segundo administrador, chamando a API direto (sem a tela)
    const vice = await s.pessoa(chefe, 'vice');
    expect((await agir(chefe, vice.id, 'admin')).status).toBe(200);
    expect((await agir(chefe, vice.id, 'admin')).corpo.erro).toBe('estado_errado');
    expect((await vice.get('/api/admin/usuarios')).status).toBe(200); // vale na hora, sem entrar de novo
    for (const quem of [vice, chefe]) {
      for (const acao of ['bloquear', 'remover', 'staff', 'player', 'desconectar']) {
        const r = await agir(quem, idDoChefe, acao);
        expect([acao, r.status, r.corpo.erro]).toEqual([acao, 403, 'dono']);
      }
    }
    // o link de senha seria um jeito de tomar a conta: só o próprio dono gera o dele
    expect((await agir(vice, idDoChefe, 'link-de-senha')).corpo.erro).toBe('dono');
    expect(await s.sql('SELECT COUNT(*) AS n FROM links_de_senha')).toEqual([{ n: 0 }]);
    expect((await agir(chefe, idDoChefe, 'link-de-senha')).status).toBe(201);
    // o que não é pedido pelo caminho certo também não passa
    expect((await agir(vice, idDoChefe, 'recusar')).corpo.erro).toBe('estado_errado');
    expect((await agir(vice, idDoChefe, 'aceitar')).corpo.erro).toBe('estado_errado');
    expect((await chefe.get('/api/eu')).status).toBe(200);
    const { usuarios } = (await vice.get<RespostaUsuarios>('/api/admin/usuarios')).corpo;
    expect(usuarios.filter((u) => u.dono).map((u) => [u.id, u.papel, u.estado])).toEqual([[idDoChefe, 'admin', 'aceito']]);
    // ligar a um jogador não tira nada dele: pode
    expect((await vice.post(`/api/admin/usuarios/${idDoChefe}/jogador`, { jogador: 'Pipoca' })).status).toBe(200);

    // os outros administradores continuam podendo ser rebaixados, bloqueados e removidos
    const outro = await s.pessoa(chefe, 'outro-adm');
    await agir(chefe, outro.id, 'admin');
    expect((await agir(outro, vice.id, 'player')).status).toBe(200);
    expect((await vice.get('/api/admin/usuarios')).corpo.erro).toBe('so_administrador');
    expect((await agir(chefe, outro.id, 'bloquear')).status).toBe(200);
    expect((await agir(chefe, outro.id, 'remover')).status).toBe(200);
    expect((await vice.post('/api/entrar', { login: 'vice', senha: SENHA })).status).toBe(200);
  });

  it('player e staff: a pessoa pede, o administrador confere e muda; staff não é jogador nem administrador', async () => {
    const a = s.aparelho('192.0.2.90');
    await a.post('/api/cadastro', { papel: 'staff', nome: 'Tecnica Inventada', login: 'tecnica', senha: SENHA });
    const id = await s.idDe(chefe, 'tecnica');
    const naLista = async () => (await chefe.get<RespostaUsuarios>('/api/admin/usuarios')).corpo.usuarios.find((u) => u.id === id)!;
    expect(await naLista()).toMatchObject({ papel: 'staff', estado: 'esperando' });
    // antes de aceitar já dá para corrigir; administrador, só depois de aceita
    expect((await agir(chefe, id, 'admin')).corpo.erro).toBe('estado_errado');
    expect((await agir(chefe, id, 'player')).status).toBe(200);
    expect((await agir(chefe, id, 'player')).corpo.erro).toBe('estado_errado');
    expect((await naLista()).papel).toBe('player');
    await agir(chefe, id, 'aceitar');
    expect((await a.post('/api/entrar', { login: 'tecnica', senha: SENHA })).corpo).toMatchObject({ pessoa: { papel: 'player' } });

    // virar staff vale na hora e desliga o jogador; staff não se liga a jogador nem abre o que é do administrador
    await chefe.post(`/api/admin/usuarios/${id}/jogador`, { jogador: 'Pipoca' });
    expect((await agir(chefe, id, 'staff')).status).toBe(200);
    expect((await a.get('/api/eu')).corpo).toMatchObject({ pessoa: { papel: 'staff', jogador: null } });
    expect((await chefe.post(`/api/admin/usuarios/${id}/jogador`, { jogador: 'Pipoca' })).corpo.erro).toBe('estado_errado');
    expect((await a.get('/api/admin/usuarios')).corpo.erro).toBe('so_administrador');
    expect((await agir(a, id, 'admin')).corpo.erro).toBe('so_administrador');

    // administradora, e de volta a staff
    await agir(chefe, id, 'admin');
    expect((await a.get('/api/eu')).corpo).toMatchObject({ pessoa: { papel: 'admin' } });
    await agir(chefe, id, 'staff');
    expect((await a.get('/api/admin/usuarios')).corpo.erro).toBe('so_administrador');
    const { eventos } = (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
    expect(eventos.filter((e) => e.alvo === 'Tecnica Inventada').map((e) => e.tipo).slice(0, 3)).toEqual(['virou_staff', 'promoveu', 'virou_staff']);
  });

  it('só a conta do dono se apresenta como dono', async () => {
    expect((await chefe.get('/api/eu')).corpo).toMatchObject({ pessoa: { papel: 'admin', dono: true } });
    const vice = await s.pessoa(chefe, 'vice-dono');
    await agir(chefe, await s.idDe(chefe, 'vice-dono'), 'admin');
    const eu = (await vice.get('/api/eu')).corpo as { pessoa: Record<string, unknown> };
    expect(eu.pessoa).not.toHaveProperty('dono');
    expect(eu.pessoa).toMatchObject({ papel: 'admin' });
  });

  it('o banco também recusa mexer no dono, mesmo que uma rota esqueça de conferir', async () => {
    await expect(s.sql("UPDATE usuarios SET papel = 'usuario' WHERE dono = 1")).rejects.toThrow();
    await expect(s.sql("UPDATE usuarios SET estado = 'bloqueado' WHERE dono = 1")).rejects.toThrow();
    await expect(s.sql('DELETE FROM usuarios WHERE dono = 1')).rejects.toThrow();
    expect(await s.sql('SELECT id, papel, estado FROM usuarios WHERE dono = 1')).toEqual([{ id: idDoChefe, papel: 'admin', estado: 'aceito' }]);
  });

  it('dois administradores se rebaixando (ou se removendo) ao mesmo tempo: um consegue, o outro já não manda', async () => {
    for (const acao of ['player', 'remover', 'bloquear']) {
      const s2 = await subir();
      try {
        const chefe2 = await s2.instalar();
        const a = await s2.pessoa(chefe2, 'uma');
        const b = await s2.pessoa(chefe2, 'outra');
        await agir(chefe2, a.id, 'admin');
        await agir(chefe2, b.id, 'admin');
        const respostas = await Promise.all([agir(a, b.id, acao), agir(b, a.id, acao)]);
        expect(respostas.filter((r) => r.status === 200)).toHaveLength(1);
        expect(await s2.sql("SELECT COUNT(*) AS n FROM usuarios WHERE papel = 'admin' AND estado = 'aceito'")).toEqual([{ n: 2 }]);
      } finally {
        await s2.parar();
      }
    }
  });

  it('recusa um pedido, pode voltar atrás, e desconecta alguém sem bloquear', async () => {
    const a = s.aparelho('192.0.2.100');
    await a.post('/api/cadastro', { papel: 'player', nome: 'Pessoa Errada', login: 'errada', senha: SENHA });
    const id = await s.idDe(chefe, 'errada');
    expect((await agir(chefe, id, 'admin')).corpo.erro).toBe('estado_errado');
    await agir(chefe, id, 'recusar');
    expect((await a.post('/api/entrar', { login: 'errada', senha: SENHA })).corpo.erro).toBe('recusado');
    expect((await agir(chefe, id, 'aceitar')).status).toBe(200);
    expect((await a.post('/api/entrar', { login: 'errada', senha: SENHA })).status).toBe(200);
    await agir(chefe, id, 'desconectar');
    expect((await a.get('/api/eu')).status).toBe(401);
    expect((await a.post('/api/entrar', { login: 'errada', senha: SENHA })).status).toBe(200);
  });

  it('quem perde o lugar leva junto os links de senha que gerou e a senha da planilha', async () => {
    const alvo = await s.pessoa(chefe, 'alvo-do-link');
    for (const acao of ['remover', 'staff', 'player', 'bloquear']) {
      const adm = await s.pessoa(chefe, `adm-${acao}`, `Adm ${acao}`);
      await agir(chefe, adm.id, 'admin');
      const { caminho } = (await adm.post<RespostaLinkDeSenha>(`/api/admin/usuarios/${alvo.id}/link-de-senha`)).corpo;
      const codigo = caminho.split('#')[1]!;
      const planilha = await s.planilha(adm);
      expect((await planilha.conferir(remessaVazia())).status).toBe(200);
      const lista = async () => (await chefe.get<RespostaUsuarios>('/api/admin/usuarios')).corpo.usuarios;
      expect((await lista()).filter((u) => u.fezAChave).map((u) => u.id)).toEqual([adm.id]);

      expect((await agir(chefe, adm.id, acao)).status).toBe(200);
      expect((await s.aparelho().post('/api/senha-nova/conferir', { codigo })).corpo.erro).toBe('link_invalido');
      expect((await planilha.conferir(remessaVazia())).corpo.erro).toBe('assinatura');
      expect((await chefe.get<RespostaAdminDados>('/api/admin/dados')).corpo.chave.existe).toBe(false);
      const { eventos } = (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo;
      expect(eventos.some((e) => e.tipo === 'chave_envio_desligada' && e.alvo === `Adm ${acao}`)).toBe(true);
    }
    // a senha do dono não é desligada quando outro administrador sai
    const planilha = await s.planilha(chefe);
    const outro = await s.pessoa(chefe, 'adm-de-passagem');
    await agir(chefe, outro.id, 'admin');
    await agir(chefe, outro.id, 'remover');
    expect((await planilha.conferir(remessaVazia())).status).toBe(200);
  });

  it('recusar um pedido apaga o link de senha dele: aceito de novo, o link antigo não volta a valer', async () => {
    await s.aparelho('192.0.2.101').post('/api/cadastro', { papel: 'player', nome: 'Pessoa da Fila', login: 'fila', senha: SENHA });
    const id = await s.idDe(chefe, 'fila');
    const { caminho } = (await chefe.post<RespostaLinkDeSenha>(`/api/admin/usuarios/${id}/link-de-senha`)).corpo;
    await agir(chefe, id, 'recusar');
    await agir(chefe, id, 'aceitar');
    expect((await s.aparelho().post('/api/senha-nova/conferir', { codigo: caminho.split('#')[1]! })).corpo.erro).toBe('link_invalido');
  });

  it('apagar todos os pedidos esvazia a fila e reabre os cadastros do dia', async () => {
    const s2 = await subir();
    try {
      const chefe2 = await s2.instalar();
      const membro = await s2.pessoa(chefe2, 'ja-dentro');
      const pedir = (i: number, ip: string) => s2.aparelho(ip).post('/api/cadastro', { papel: 'player', nome: 'Robo Chato', login: `robo${i}`, senha: SENHA });
      // quatro lugares acabam com os 60 cadastros do dia
      for (let i = 0; i < 59; i++) expect((await pedir(i, `192.0.2.${110 + Math.floor(i / 15)}`)).status).toBe(202);
      expect((await pedir(60, '198.51.100.7')).status).toBe(429);
      const r = await chefe2.post('/api/admin/pedidos/apagar');
      expect([r.status, r.corpo]).toEqual([200, { ok: true, apagados: 59 }]);
      const { usuarios } = (await chefe2.get<RespostaUsuarios>('/api/admin/usuarios')).corpo;
      expect(usuarios.map((u) => u.login).sort()).toEqual(['chefe', 'ja-dentro']);
      expect((await membro.get('/api/eu')).status).toBe(200);
      expect((await pedir(61, '198.51.100.7')).status).toBe(202);
      // quem encheu a fila segue travado no lugar dele
      expect((await pedir(62, '192.0.2.110')).status).toBe(429);
    } finally {
      await s2.parar();
    }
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
