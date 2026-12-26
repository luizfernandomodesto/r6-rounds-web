/**
 * Sobe o site inteiro nesta máquina para os testes do navegador e para as fotos: o servidor de verdade (wrangler dev)
 * servindo as telas já montadas (dist), com as regras de segurança do site de verdade, um banco vazio só desta rodada
 * e gente e treinos INVENTADOS (ferramentas/popular.ts). Nada sai da máquina.
 */
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');

const RAIZ = join(__dirname, '..');
const PORTA = Number(process.env.E2E_PORTA || 8791);
const SITE = `http://127.0.0.1:${PORTA}`;
/** A senha de todas as pessoas inventadas (a mesma de ferramentas/popular.ts; é pública e só vale no banco local). */
const SENHA = 'girafa azul 42 nuvens';

const no = (...partes) => [process.execPath, partes];

async function subir() {
  const montar = spawnSync(...no('node_modules/vite/bin/vite.js', 'build', '--logLevel', 'warn'), { cwd: RAIZ, stdio: 'inherit' });
  if (montar.status !== 0) throw new Error('não deu para montar as telas (vite build)');

  const estado = mkdtempSync(join(tmpdir(), 'site-e2e-'));
  const codigo = randomBytes(18).toString('base64url');
  const segredo = randomBytes(32).toString('base64url');
  const servidor = spawn(
    ...no('node_modules/wrangler/bin/wrangler.js', 'dev', '--ip', '127.0.0.1', '--port', String(PORTA), '--persist-to', estado, '--log-level', 'warn', '--var', `SEGREDO:${segredo}`, '--var', `CODIGO_INSTALACAO:${codigo}`),
    { cwd: RAIZ, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', CI: '1' } },
  );
  const parar = () =>
    new Promise((feito) => {
      if (servidor.exitCode !== null) feito();
      else {
        servidor.once('exit', feito);
        servidor.kill('SIGTERM');
      }
    }).then(() => rmSync(estado, { recursive: true, force: true }));

  try {
    let pronto = false;
    for (let i = 0; i < 120 && !pronto; i++) {
      if (servidor.exitCode !== null) throw new Error('o servidor caiu ao subir (a porta já está em uso?)');
      pronto = await fetch(`${SITE}/api/situacao`).then((r) => r.ok, () => false);
      if (!pronto) await new Promise((r) => setTimeout(r, 500));
    }
    if (!pronto) throw new Error('o servidor não respondeu em 1 minuto');
    const popular = spawnSync(...no('--no-warnings', 'ferramentas/popular.ts', SITE), { cwd: RAIZ, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, CODIGO_INSTALACAO: codigo } });
    if (popular.status !== 0) throw new Error('não deu para encher o banco com os dados inventados');
  } catch (erro) {
    await parar();
    throw erro;
  }
  return { site: SITE, parar };
}

/** O administrador inventado, falando direto com o servidor (sem tela): é quem aceita a conta nova na jornada. */
async function comoChefe() {
  let cookie = '';
  // um endereço para cada vez: as contas criadas por "criar" não gastam o limite de cadastros por hora de quem testa pela tela, nem o umas das outras
  const ip = `203.0.113.${1 + Math.floor(Math.random() * 254)}`;
  const pedir = async (caminho, corpo) => {
    const r = await fetch(SITE + caminho, {
      method: corpo ? 'POST' : 'GET',
      headers: { Origin: SITE, 'CF-Connecting-IP': ip, ...(corpo && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) },
      ...(corpo && { body: JSON.stringify(corpo) }),
    });
    const vieram = r.headers.getSetCookie().map((c) => c.split(';')[0]);
    if (vieram.length) cookie = vieram.join('; ');
    const texto = await r.text();
    if (!r.ok) throw new Error(`${caminho}: ${r.status} ${texto}`);
    return texto ? JSON.parse(texto) : {};
  };
  await pedir('/api/entrar', { login: 'chefe', senha: SENHA });
  async function aceitar(login) {
    const { usuarios } = await pedir('/api/admin/usuarios');
    const pessoa = usuarios.find((u) => u.login === login);
    if (!pessoa) throw new Error(`não achei o pedido de ${login}`);
    await pedir(`/api/admin/usuarios/${pessoa.id}/aceitar`, {});
    return pessoa.id;
  }
  return {
    pedir,
    aceitar,
    /** Uma conta já aceita, sem passar pela tela; com `jogador`, já ligada a ele. Devolve o usuário. */
    async criar(login, papel, jogador) {
      await pedir('/api/cadastro', { nome: 'Ivo Inventado', login, papel, senha: SENHA });
      const id = await aceitar(login);
      if (jogador) await pedir(`/api/admin/usuarios/${id}/jogador`, { jogador });
      return login;
    },
  };
}

module.exports = { subir, comoChefe, SITE, SENHA, PORTA };
