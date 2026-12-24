/**
 * npm run dev: o site inteiro rodando nesta máquina, com gente e treinos inventados.
 *   http://localhost:5173   as telas (mudou o arquivo, a tela muda sozinha)
 *   http://127.0.0.1:8787   o servidor
 * Ctrl+C desliga os dois. "npm run dev -- --do-zero" apaga o banco local e começa de novo.
 */
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { setTimeout as esperar } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const SERVIDOR = 'http://127.0.0.1:8787';

if (process.argv.includes('--do-zero')) rmSync('.wrangler/state', { recursive: true, force: true });
if (!existsSync('.dev.vars')) {
  const sorteado = () => randomBytes(32).toString('base64url');
  writeFileSync('.dev.vars', `# valores só desta máquina, sorteados pelo "npm run dev"\nSEGREDO=${sorteado()}\nCODIGO_INSTALACAO=${sorteado()}\n`, { mode: 0o600 });
}
const no = (arquivo, ...resto) => [process.execPath, [arquivo, ...resto]];
if (!existsSync('dist/index.html')) spawnSync(...no('node_modules/vite/bin/vite.js', 'build'), { stdio: 'inherit' });

const filhos = [];
let saindo = false;
function sair(codigo) {
  if (saindo) return;
  saindo = true;
  for (const f of filhos) f.kill('SIGTERM');
  process.exitCode = codigo;
}
function ligar(...comando) {
  const f = spawn(comando[0], comando[1], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true' } });
  f.on('exit', (codigo) => sair(codigo ?? 0)); // caiu um, desliga o outro
  filhos.push(f);
}
process.on('SIGINT', () => sair(0));
process.on('SIGTERM', () => sair(0));

ligar(...no('node_modules/wrangler/bin/wrangler.js', 'dev', '--ip', '127.0.0.1', '--port', '8787', '--log-level', 'warn'));
let pronto = false;
for (let i = 0; i < 120 && !pronto && !saindo; i++) {
  pronto = await fetch(`${SERVIDOR}/api/situacao`).then((r) => r.ok, () => false);
  if (!pronto) await esperar(500);
}
if (!pronto) {
  if (!saindo) console.error('O servidor não respondeu em 1 minuto.');
  sair(1);
} else {
  spawnSync(...no('--no-warnings', 'ferramentas/popular.ts', SERVIDOR), { stdio: 'inherit' });
  ligar(...no('node_modules/vite/bin/vite.js'));
}
