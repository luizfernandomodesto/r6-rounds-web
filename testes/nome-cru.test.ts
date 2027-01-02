/**
 * Nenhuma tela escreve o nome de um time como ele está na planilha: todas passam por getTeamDisplayName (shared/times.ts). As partidas
 * oficiais são a exceção, e um mundo à parte: lá o nome e a logo são os da fonte, e um lado não pode nem conhecer o outro.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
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
];

it('todo ".adversario" das telas passa pelo nome exibido ou é de uso interno', () => {
  const crus = readdirSync(TELAS, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx') && !f.includes('.test.'))
    .flatMap((f) => readFileSync(join(TELAS, f), 'utf8').split('\n').map((linha, i) => ({ onde: `${f}:${i + 1}`, linha: linha.trim() })))
    .filter(({ linha }) => /\.adversario\b/.test(POR_DENTRO.reduce((resto, p) => resto.replace(p, ''), linha)))
    .map(({ onde, linha }) => `${onde} ${linha}`);
  expect(crus).toEqual([]);
});

const RAIZ = join(import.meta.dirname, '..');
const arquivosDe = (pasta: string): string[] =>
  statSync(join(RAIZ, pasta)).isFile() ? [pasta] : readdirSync(join(RAIZ, pasta), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.')).map((f) => join(pasta, f));
/** Os arquivos do projeto que um arquivo importa, com o caminho a partir da raiz. */
const importados = (arquivo: string): string[] =>
  [...readFileSync(join(RAIZ, arquivo), 'utf8').matchAll(/from '(\.[^']+)'/g)].flatMap(([, alvo]) => {
    const base = join(RAIZ, dirname(arquivo), alvo!);
    const achado = ['', '.ts', '.tsx', '/index.ts'].map((fim) => base + fim).find((c) => existsSync(c) && statSync(c).isFile());
    return achado ? [relative(RAIZ, achado)] : [];
  });

const OFICIAIS = ['shared/partidas.ts', 'servidor/partidas.ts', 'telas/src/paginas/partidas', 'telas/src/paginas/pessoas/PartidasOficiais.tsx', 'ferramentas/partidas', 'ferramentas/partidas.ts'].flatMap(arquivosDe);
/** Os nomes, os apelidos e as logos dos times dos treinos. */
const DOS_TREINOS = ['shared/times.ts', 'servidor/logos.ts', 'telas/src/nucleo/logos.ts', 'telas/src/componentes/LogoDoTime.tsx', 'telas/src/componentes/times.ts'];

it('as partidas oficiais não usam nada dos times dos treinos, nem o contrário', () => {
  for (const f of DOS_TREINOS) expect([f, existsSync(join(RAIZ, f))]).toEqual([f, true]);
  expect(OFICIAIS.length).toBeGreaterThan(15);
  expect(OFICIAIS.flatMap((f) => importados(f).filter((i) => DOS_TREINOS.includes(i)).map((i) => `${f} -> ${i}`))).toEqual([]);
  expect(DOS_TREINOS.flatMap((f) => importados(f).filter((i) => OFICIAIS.includes(i)).map((i) => `${f} -> ${i}`))).toEqual([]);
});
