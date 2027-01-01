/** Nenhuma tela escreve o nome de um time como ele está na planilha: todas passam por getTeamDisplayName (shared/times.ts). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const TELAS = join(import.meta.dirname, '../telas/src');
/** Onde o nome da planilha é usado por dentro, e não escrito: a logo, a chave, o filtro, o endereço e o que ainda vai para quem mostra. */
const POR_DENTRO = [
  /nomeDe\([^)]*\)/g,
  /(time|adversario)=\{\w+\.adversario\}/g,
  /adversario: \w+\.adversario\b/g,
  /\w+\.adversario( [=!]==| \?| &&)/g,
  /key=\{`.*?`\}/g,
  // os textos da tela (textos/*.ts) entram com uma letra maiúscula só
  /\b[A-Z]\.adversario\b/g,
  // as partidas oficiais: a lista para escolher e as contas usam o nome da fonte; quem desenha recebe os dois e passa por nomeDe
  /\[\w+\.time1, \w+\.time2\]/g,
  /\{lado\(\w+\.time[12], .*?\)\}/g,
];

it('todo ".adversario" e todo time de uma partida oficial das telas passa pelo nome exibido ou é de uso interno', () => {
  const crus = readdirSync(TELAS, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx') && !f.includes('.test.'))
    .flatMap((f) => readFileSync(join(TELAS, f), 'utf8').split('\n').map((linha, i) => ({ onde: `${f}:${i + 1}`, linha: linha.trim() })))
    .filter(({ linha }) => /\.(adversario|time[12])\b/.test(POR_DENTRO.reduce((resto, p) => resto.replace(p, ''), linha)))
    .map(({ onde, linha }) => `${onde} ${linha}`);
  expect(crus).toEqual([]);
});
