import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { redeIpv6, veioDoSite } from '../servidor/origem';
import { type Aparelho, SENHA, type Servidor, subir } from './servidor';

describe('a porta da frente', () => {
  let s: Servidor;
  let chefe: Aparelho;
  beforeAll(async () => {
    s = await subir();
    chefe = await s.instalar();
  });
  afterAll(() => s.parar());

  it('ação que não saiu do próprio site é recusada, mesmo com o cookie certo', async () => {
    const id = await s.idDe(chefe, 'chefe');
    const tentar = async (cabecalhos: Record<string, string>) => {
      const r = await chefe.cru('POST', `/api/admin/usuarios/${id}/desconectar`, undefined, cabecalhos);
      return `${r.status} ${((await r.json()) as { erro?: string }).erro}`;
    };
    expect(await tentar({})).toBe('403 origem');
    expect(await tentar({ Origin: 'null' })).toBe('403 origem');
    expect(await tentar({ Origin: 'https://outro.exemplo' })).toBe('403 origem');
    expect(await tentar({ Origin: 'https://site.exemplo.outro.exemplo' })).toBe('403 origem');
    expect(await tentar({ Origin: 'https://site.exemplo', 'Sec-Fetch-Site': 'cross-site' })).toBe('403 origem');
    for (const metodo of ['PUT', 'DELETE', 'PATCH']) expect((await chefe.cru(metodo, '/api/sair')).status).toBe(403);
    expect((await chefe.cru('OPTIONS', '/api/sair', undefined, { Origin: 'https://outro.exemplo' })).status).toBe(405);
    expect((await chefe.get('/api/eu')).status).toBe(200); // nada aconteceu
    // formulário de outro site só consegue mandar estes tipos
    const r = await s.aparelho().post('/api/entrar', { login: 'chefe', senha: SENHA }, { 'Content-Type': 'text/plain' });
    expect(r.corpo.erro).toBe('pedido_invalido');
    // o envio da planilha não aceita navegador com sessão
    expect((await chefe.post('/api/envio', {})).corpo.erro).toBe('origem');
  });

  it('GET nunca muda nada', async () => {
    const id = await s.idDe(chefe, 'chefe');
    for (const caminho of ['/api/sair', '/api/sair-de-todos', `/api/admin/usuarios/${id}/desconectar`, '/api/admin/dados/chave', '/api/instalar', '/api/envio']) {
      expect([caminho, (await chefe.get(caminho)).status]).toEqual([caminho, 404]);
    }
    expect((await chefe.get('/api/eu')).status).toBe(200);
  });

  it('toda resposta leva os cabeçalhos de proteção', async () => {
    for (const caminho of ['/api/eu', '/api/situacao', '/api/nada', '/api/dados', '/api/admin/usuarios', '/outra']) {
      const r = await chefe.cru('GET', caminho);
      const h = r.headers;
      expect([caminho, h.get('Cache-Control')]).toEqual([caminho, 'no-store, no-transform']);
      expect(h.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
      expect(h.get('X-Content-Type-Options')).toBe('nosniff');
      expect(h.get('Strict-Transport-Security')).toContain('max-age=31536000');
      expect(h.get('Referrer-Policy')).toBe('no-referrer');
      expect(h.get('Content-Type')).toMatch(/^application\/json/);
      expect(h.has('Access-Control-Allow-Origin')).toBe(false);
      await r.text();
    }
  });

  it('corpo grande ou torto é recusado sem detalhes', async () => {
    const a = s.aparelho();
    const mandar = async (corpo: BodyInit, mais: Record<string, string> = {}) => {
      const r = await s.buscar('/api/entrar', { method: 'POST', body: corpo, headers: { Origin: 'https://site.exemplo', 'Content-Type': 'application/json', ...mais }, duplex: 'half' } as RequestInit);
      return `${r.status} ${await r.text()}`;
    };
    expect(await mandar(JSON.stringify({ login: 'x'.repeat(5000), senha: 'y' }))).toBe('413 {"erro":"grande_demais"}');
    // sem dizer o tamanho, aos pedaços
    let faltam = 20;
    const aosPoucos = new ReadableStream<Uint8Array>({
      pull(c) {
        if (faltam-- > 0) c.enqueue(new TextEncoder().encode('x'.repeat(1000)));
        else c.close();
      },
    });
    expect(await mandar(aosPoucos)).toBe('413 {"erro":"grande_demais"}');
    for (const corpo of ['', '{', '[]', 'null', '"a"', '7']) expect(await mandar(corpo)).toBe('400 {"erro":"pedido_invalido"}');
    expect(await mandar('{"login":{"$ne":1},"senha":"x"}')).toBe('400 {"erro":"campo_invalido","campo":"login"}');
    expect((await a.post('/api/entrar', { login: "' OR 1=1 --", senha: SENHA })).corpo).toEqual({ erro: 'login_ou_senha' });
    expect((await a.post('/api/entrar', { login: '__proto__', senha: SENHA })).corpo).toEqual({ erro: 'login_ou_senha' });
  });

  it('um erro de verdade não conta nada para fora', async () => {
    await s.sql('ALTER TABLE remessas RENAME TO remessas_sumiu');
    const r = await chefe.get('/api/dados');
    expect([r.status, r.corpo]).toEqual([500, { erro: 'interno' }]);
    await s.sql('ALTER TABLE remessas_sumiu RENAME TO remessas');
    expect((await chefe.get('/api/dados')).status).toBe(404);
  });
});

it('a mesma casa sem o cadeado também é outra origem', () => {
  // direto na função: o wrangler local troca https por http no caminho, e pela rede este caso não aparece
  const veio = (metodo: string, cabecalhos: Record<string, string>, caminho = '/api/sair') => {
    const pedido = new Request(`https://site.exemplo${caminho}`, { method: metodo, headers: cabecalhos });
    return veioDoSite(pedido, new URL(pedido.url));
  };
  expect(veio('POST', { Origin: 'https://site.exemplo' })).toBe(true);
  expect(veio('POST', { Origin: 'https://site.exemplo', 'Sec-Fetch-Site': 'same-origin' })).toBe(true);
  for (const origem of ['http://site.exemplo', 'https://site.exemplo:8443', 'https://site.exemplo/', 'https://sub.site.exemplo', 'null', '']) {
    expect([origem, veio('POST', { Origin: origem })]).toEqual([origem, false]);
  }
  expect(veio('POST', {})).toBe(false);
  expect(veio('POST', { Origin: 'https://site.exemplo', 'Sec-Fetch-Site': 'same-site' })).toBe(false);
  for (const doScript of ['/api/envio', '/api/envio/conferir', '/api/envio/agenda']) {
    expect([doScript, veio('POST', {}, doScript), veio('POST', { Cookie: 'a=b' }, doScript)]).toEqual([doScript, true, false]);
  }
  expect(veio('POST', {}, '/api/envio/outra')).toBe(false);
});

it('no IPv6 conta a rede, não o aparelho', () => {
  expect(redeIpv6('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2');
  expect(redeIpv6('2001:DB8:1:2::9')).toBe('2001:db8:1:2');
  expect(redeIpv6('2001:db8::1')).toBe('2001:db8:0:0');
  expect(redeIpv6('::1')).toBe('0:0:0:0');
  expect(redeIpv6('::ffff:192.0.2.1')).toBe('192.0.2.1');
});
