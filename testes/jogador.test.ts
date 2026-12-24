import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MAXIMO_DO_JOGADOR, type RespostaEu, type RespostaRegistro, type RespostaUsuarios } from '../shared/contrato';
import { type Aparelho, SENHA, type Servidor, subir } from './servidor';

describe('a conta ligada a um jogador', () => {
  let s: Servidor;
  let chefe: Aparelho;
  let ana: Aparelho & { id: string };
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
    ana = await s.pessoa(chefe, 'ana');
  });
  afterAll(() => s.parar());

  const meuJogador = async (a: Aparelho) => (await a.get<RespostaEu>('/api/eu')).corpo.pessoa.jogador;
  const naLista = async (id: string) => (await chefe.get<RespostaUsuarios>('/api/admin/usuarios')).corpo.usuarios.find((u) => u.id === id);
  const ligar = (quem: Aparelho, id: string, jogador: unknown) => quem.post(`/api/admin/usuarios/${id}/jogador`, { jogador });
  const ultimoEvento = async () => (await chefe.get<RespostaRegistro>('/api/admin/registro')).corpo.eventos[0]!;

  it('começa sem jogador', async () => {
    expect(await meuJogador(ana)).toBeNull();
    expect((await naLista(ana.id))!.jogador).toBeNull();
  });

  it('o administrador liga, a pessoa vê na hora, e fica no registro', async () => {
    expect((await ligar(chefe, ana.id, 'Pipoca')).status).toBe(200);
    expect(await meuJogador(ana)).toBe('Pipoca');
    expect((await naLista(ana.id))!.jogador).toBe('Pipoca');
    expect(await ultimoEvento()).toMatchObject({ tipo: 'ligou_jogador', quem: 'Dona Chefe', alvo: 'Fulana ana', detalhe: { jogador: 'Pipoca' } });
    // entrando de novo, continua vindo
    const outra = s.aparelho();
    const entrou = await outra.post<RespostaEu>('/api/entrar', { login: 'ana', senha: SENHA });
    expect(entrou.corpo.pessoa.jogador).toBe('Pipoca');
    // trocar é só ligar de novo; espaços e caracteres de controle somem
    expect((await ligar(chefe, ana.id, '  Zebra\u0000  \n Dois ')).status).toBe(200);
    expect(await meuJogador(ana)).toBe('Zebra Dois');
  });

  it('tirar volta a ficar sem jogador, e fica no registro', async () => {
    await ligar(chefe, ana.id, 'Trovao');
    expect((await chefe.post(`/api/admin/usuarios/${ana.id}/sem-jogador`)).status).toBe(200);
    expect(await meuJogador(ana)).toBeNull();
    expect((await naLista(ana.id))!.jogador).toBeNull();
    expect(await ultimoEvento()).toMatchObject({ tipo: 'desligou_jogador', alvo: 'Fulana ana' });
  });

  it('nome vazio, grande demais ou que não é texto: recusa e não muda nada', async () => {
    await ligar(chefe, ana.id, 'Cometa');
    for (const jogador of ['', '   ', 'x'.repeat(MAXIMO_DO_JOGADOR + 1), 'x'.repeat(500), 7, null, ['Cometa']]) {
      const r = await ligar(chefe, ana.id, jogador);
      expect([jogador, r.status, r.corpo.erro]).toEqual([jogador, 400, 'campo_invalido']);
    }
    expect(await meuJogador(ana)).toBe('Cometa');
    expect((await ligar(chefe, ana.id, 'x'.repeat(MAXIMO_DO_JOGADOR))).status).toBe(200);
  });

  it('vale também para quem ainda espera; conta que não existe dá erro', async () => {
    await s.aparelho().post('/api/cadastro', { papel: 'player', nome: 'Na Fila', login: 'fila', senha: SENHA });
    const id = await s.idDe(chefe, 'fila');
    expect((await ligar(chefe, id, 'Marmota')).status).toBe(200);
    expect((await naLista(id))!.jogador).toBe('Marmota');
    expect((await ligar(chefe, 'nao-existe', 'Marmota')).corpo.erro).toBe('nao_existe');
  });

  it('só administrador liga, nem a própria conta', async () => {
    const r = await ligar(ana, ana.id, 'Marmota');
    expect([r.status, r.corpo.erro]).toEqual([403, 'so_administrador']);
    expect((await ana.post(`/api/admin/usuarios/${ana.id}/sem-jogador`)).status).toBe(403);
  });
});
