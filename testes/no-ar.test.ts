/** O que vai ser publicado de verdade: o wrangler.jsonc, as telas montadas e o hash de senha com a força toda. */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createTestHarness } from 'wrangler';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CODIGO, SENHA, subir } from './servidor';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const harness = createTestHarness({
  root: RAIZ,
  workers: [{ configPath: './wrangler.jsonc', secrets: { SEGREDO: 's'.repeat(40), CODIGO_INSTALACAO: 'codigo-de-teste' } }],
});
const SITE = 'https://site.exemplo';
const buscar = async (caminho: string, init?: RequestInit): Promise<Response> => (await harness.fetch(SITE + caminho, init as never)) as unknown as Response;

describe('o site montado', () => {
  beforeAll(async () => {
    execFileSync(process.execPath, [`${RAIZ}node_modules/vite/bin/vite.js`, 'build', '--logLevel', 'error'], { cwd: RAIZ });
    await harness.listen();
  });
  afterAll(() => harness.close());

  it('as telas saem com os cabeçalhos de proteção, e qualquer endereço abre a tela', async () => {
    const paginas = await Promise.all(['/', '/nova-senha', '/admin/usuarios'].map((c) => buscar(c, { headers: { 'Sec-Fetch-Mode': 'navigate' } })));
    for (const r of paginas) {
      expect(r.status).toBe(200);
      expect(r.headers.get('Content-Type')).toMatch(/text\/html/);
      const csp = r.headers.get('Content-Security-Policy') ?? '';
      for (const parte of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "frame-ancestors 'none'", "base-uri 'none'"]) expect(csp).toContain(parte);
      expect(csp).not.toMatch(/unsafe|\*/);
      expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
      expect(r.headers.get('Strict-Transport-Security')).toContain('max-age=');
      const html = await r.text();
      expect(html).toContain('id="raiz"');
      expect(html).not.toMatch(/<script(?![^>]*src=)|<style| style=| on\w+=/); // nada que a CSP barraria
    }
  });

  it('o navegador confere o programa a cada visita: o que ele guardar errado não fica', async () => {
    const html = await (await buscar('/')).text();
    const arquivos = [...html.matchAll(/(?:src|href)="(\/telas\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]!);
    expect(arquivos.map((a) => a.split('.').pop()).sort()).toEqual(['css', 'js']);
    // o segundo é o que acontece logo depois de publicar: o arquivo ainda não chegou e vem a página no lugar dele
    for (const caminho of [...arquivos, '/tema.js', '/telas/index-ainda-nao-chegou.js', '/assets/index-ainda-nao-chegou.js']) {
      const r = await buscar(caminho);
      await r.arrayBuffer(); // resposta deixada pela metade não deixa o servidor desligar
      expect([caminho, r.headers.get('Cache-Control')]).toEqual([caminho, 'public, max-age=0, must-revalidate']);
    }
    // o que marca o tema escuro antes da primeira pintura: é ele mesmo que vem, não a página no lugar dele
    expect(html).toContain('<script src="/tema.js"></script>');
    const tema = await buscar('/tema.js');
    expect([tema.status, tema.headers.get('Content-Type')]).toEqual([200, expect.stringMatching(/^text\/javascript/)]);
    expect(await tema.text()).toContain("'data-tema', 'escuro'");
  });

  it('cria o administrador e entra, com a senha moída de verdade', async () => {
    const mandar = (caminho: string, corpo: object) =>
      buscar(caminho, { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    const senha = 'girafa azul 42 nuvens';
    expect((await mandar('/api/instalar', { codigo: 'codigo-de-teste', nome: 'Dona Chefe', login: 'chefe', senha })).status).toBe(201);
    expect((await mandar('/api/entrar', { login: 'chefe', senha })).status).toBe(200);
    const banco = await harness.getWorker().getDurableObjectStorage('BANCO', { name: 'site' });
    const [linha] = (await banco.exec('SELECT senha FROM usuarios')) as unknown as { senha: string }[];
    expect(linha!.senha).toMatch(/^s1\$14\$8\$5\$[\w-]{22}\$[\w-]{43}$/);
    // as portas dos testes não existem aqui
    expect(((await mandar('/__teste', {})).status === 200 ? await (await mandar('/__teste', {})).text() : '')).not.toContain('179');
  });
});

it('um custo de senha que a Cloudflare não aceita, ou sem sentido, vira o padrão em vez de trancar todo mundo', async () => {
  for (const [pedido, usado] of [['14,8,10', 's1$14$8$5$'], ['15,8,10', 's1$14$8$5$'], ['abc', 's1$14$8$5$'], ['15,8,4', 's1$15$8$4$']] as const) {
    const s = await subir({ CUSTO_DA_SENHA: pedido });
    const r = await s.aparelho().post('/api/instalar', { codigo: CODIGO, nome: 'Dona Chefe', login: 'chefe', senha: SENHA });
    const [linha] = await s.sql<{ senha: string }>('SELECT senha FROM usuarios');
    expect([pedido, r.status, linha?.senha.slice(0, usado.length)]).toEqual([pedido, 201, usado]);
    await s.parar();
  }
  // sobe quatro servidores, um atrás do outro: numa máquina cheia passa dos 30 s de um teste comum
}, 120_000);
