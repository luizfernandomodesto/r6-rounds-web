/**
 * Pedidos que se atropelam. A conta da senha é feita fora do banco, e enquanto ele espera a resposta atende outros pedidos:
 * é aí que uma regra conferida só no começo falharia. Aqui a conta demora de propósito (testes/entrada.ts).
 */
import { setTimeout as esperar } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { RespostaLinkDeSenha } from '../shared/contrato';
import { type Aparelho, CODIGO, SENHA, type Servidor, subir } from './servidor';

const NOVA = 'outra senha bem diferente 77';

describe('dois pedidos ao mesmo tempo', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir({ DEMORA_DO_COFRE: '400' });
  });
  afterAll(() => s.parar());

  /** Faz outra coisa enquanto o pedido espera o cofre, e confere que foi mesmo no meio: senão o teste não testa nada. */
  async function noMeio<T>(pedido: Promise<T>, fazer: () => Promise<unknown>): Promise<T> {
    let acabou = false;
    void pedido.finally(() => (acabou = true));
    await esperar(60);
    await fazer();
    expect(acabou).toBe(false);
    return pedido;
  }

  it('vários pedidos de primeiro administrador com o código certo: nasce um só', async () => {
    const respostas = await Promise.all(
      [1, 2, 3].map((i) => s.aparelho(`192.0.2.${i}`).post('/api/instalar', { codigo: CODIGO, nome: `Chefe ${i}`, login: `chefe${i}`, senha: SENHA })),
    );
    expect(respostas.map((r) => `${r.status} ${r.corpo.erro ?? ''}`).sort()).toEqual(['201 ', '409 ja_instalado', '409 ja_instalado']);
    const donos = await s.sql<{ login: string }>('SELECT login FROM usuarios');
    expect(donos).toHaveLength(1);
    chefe = s.aparelho();
    expect((await chefe.post('/api/entrar', { login: donos[0]!.login, senha: SENHA })).status).toBe(200);
  });

  it('removido, bloqueado ou com a senha trocada enquanto entrava: não entra', async () => {
    const mudancas: [string, (id: string) => Promise<unknown>, string][] = [
      ['removido', (id) => chefe.post(`/api/admin/usuarios/${id}/remover`), '401 login_ou_senha'],
      ['bloqueado', (id) => chefe.post(`/api/admin/usuarios/${id}/bloquear`), '403 bloqueado'],
      ['trocada', (id) => s.sql("UPDATE usuarios SET senha = senha || 'x' WHERE id = ?", id), '401 login_ou_senha'],
    ];
    for (const [nome, mudar, esperado] of mudancas) {
      const { id } = await s.pessoa(chefe, nome);
      await s.sql('DELETE FROM sessoes WHERE usuario_id = ?', id);
      const outro = s.aparelho('192.0.2.77');
      const r = await noMeio(outro.post('/api/entrar', { login: nome, senha: SENHA }), () => mudar(id));
      expect([nome, `${r.status} ${r.corpo.erro}`]).toEqual([nome, esperado]);
      expect(await s.sql('SELECT 1 FROM sessoes WHERE usuario_id = ?', id)).toEqual([]);
      expect((await outro.get('/api/dados')).status).toBe(401);
    }
  });

  it('removido enquanto trocava a própria senha: a troca não vale', async () => {
    const p = await s.pessoa(chefe, 'trocando');
    const r = await noMeio(p.post('/api/minha-senha', { atual: SENHA, nova: NOVA }), () => chefe.post(`/api/admin/usuarios/${p.id}/remover`));
    expect([r.status, r.corpo.erro]).toEqual([401, 'sem_sessao']);
    expect((await p.get('/api/eu')).status).toBe(401);
  });

  it('o mesmo link de senha usado duas vezes ao mesmo tempo: vale uma', async () => {
    const { id } = await s.pessoa(chefe, 'comlink');
    const { corpo } = await chefe.post<RespostaLinkDeSenha>(`/api/admin/usuarios/${id}/link-de-senha`);
    const codigo = corpo.caminho.split('#')[1]!;
    const usos = await Promise.all([NOVA, `${NOVA} tambem`].map((senha) => s.aparelho('192.0.2.90').post('/api/senha-nova', { codigo, senha })));
    expect(usos.map((r) => r.status).sort()).toEqual([200, 410]);
  });

  it('dois cadastros com o mesmo usuário ao mesmo tempo: as respostas são iguais e só um fica', async () => {
    const dois = await Promise.all([1, 2].map((i) => s.aparelho(`192.0.2.12${i}`).post('/api/cadastro', { papel: 'player', nome: `Gemeo ${i}`, login: 'gemeo', senha: SENHA })));
    expect(dois.map((r) => [r.status, r.corpo])).toEqual([1, 2].map(() => [202, { ok: true, estado: 'esperando' }]));
    expect(await s.sql("SELECT COUNT(*) AS n FROM usuarios WHERE login = 'gemeo'")).toEqual([{ n: 1 }]);
  });
});
