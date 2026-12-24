/**
 * Refaz servidor/senhas-comuns.ts a partir de uma lista de senhas, uma por linha:
 *   node ferramentas/senhas-comuns.mjs lista.txt
 * A lista usada foi a "xato-net-10-million-passwords-100000.txt" do projeto SecLists (licença MIT em LICENSE-SecLists.txt). Só entram as de 10 letras
 * ou mais (as menores já são recusadas), e só um pedaço do hash de cada uma: o arquivo fica pequeno e sem palavrão.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const linhas = readFileSync(process.argv[2], 'utf8').split(/\r?\n/);
const hashes = new Set(
  linhas
    .map((s) => s.normalize('NFKC').toLowerCase())
    .filter((s) => [...s].length >= 10)
    .map((s) => createHash('sha256').update(s).digest().subarray(0, 6).toString('base64url')),
);
const texto = [...hashes].sort().join('');
const pedacos = texto.match(/.{1,120}/g).map((p) => `  '${p}',`).join('\n');
writeFileSync(
  new URL('../servidor/senhas-comuns.ts', import.meta.url),
  `// Gerado por ferramentas/senhas-comuns.mjs: não edite à mão. ${hashes.size} senhas, 8 letras de hash cada uma.\n` +
    `const HASHES = [\n${pedacos}\n].join('');\n\nexport const COMUNS: ReadonlySet<string> = new Set(HASHES.match(/.{8}/g));\n`,
);
console.log(hashes.size, 'senhas');
