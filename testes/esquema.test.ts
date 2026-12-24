/**
 * Os passos do banco em um site que já existe: o do dono escolhe o administrador mais antigo, o dos tipos de conta não
 * mexe no que já está lá. Roda no SQLite do Node, sem o servidor.
 */
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { PAPEL, PASSOS } from '../servidor/esquema';

const PASSO_DO_DONO = 2;
const PASSO_DOS_TIPOS = 4;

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
