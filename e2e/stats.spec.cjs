/** Os stats agregados no navegador: a ordem das tabelas, os filtros, as abas escondidas e o quadro de People (voltar, retomar, chave). */
const { gzipSync } = require('node:zlib');
const { test, expect } = require('playwright/test');
const { assinar } = require('../ferramentas/assinar.ts');
const { inventarStats } = require('../ferramentas/inventar-stats.ts');
const { SENHA, SITE } = require('./servidor.cjs');

const semSobraNaLargura = async (page, onde) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), onde).toBeLessThanOrEqual(0);
function vigiar(page) {
  const erros = [];
  page.on('console', (m) => m.type() === 'error' && !/status of 40[134]/.test(m.text()) && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(e.message));
  return erros;
}
async function entrar(page, login, para) {
  await page.goto('/');
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.locator('form button[type="submit"]').click();
  await page.locator('.g-home').waitFor();
  await page.goto(para);
}
const aba = (page, nome) => page.locator('.st-abas').getByRole('button', { name: nome });
const coluna = async (page, n) => (await page.locator(`tbody tr > :nth-child(${n})`).allTextContents()).map((x) => parseFloat(x));
const visao = (page, acao, item) => page.evaluate(([a, i]) => fetch(`/api/admin/visao/${a}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ papel: 'player', item: i }) }).then((r) => r.status), [acao, item]);

test('a tabela ordena todas as linhas antes de cortar, e os filtros', async ({ page }) => {
  const erros = vigiar(page);
  await entrar(page, 'chefe', '/stats');
  await expect(page.getByRole('heading', { level: 1, name: 'Aggregated Stats' })).toBeVisible();
  await expect(page.locator('.cabeca')).toContainText(/Collected \d\d\/\d\d\/\d\d \d\d:\d\d/);
  await semSobraNaLargura(page, 'times');

  // 60 jogadores, 50 na tela: o primeiro é o maior de todos, não o maior dos 50 primeiros
  await aba(page, 'Players').click();
  await expect(page.locator('tbody tr')).toHaveCount(50);
  await expect(page.getByRole('combobox', { name: 'Side' })).toHaveCount(0);
  await page.getByRole('button', { name: 'K', exact: true }).click();
  const naTela = await coluna(page, 3);
  await page.getByRole('button', { name: 'Show More' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(60);
  const todos = await coluna(page, 3);
  expect(naTela).toEqual([...todos].sort((a, b) => b - a).slice(0, 50));
  await semSobraNaLargura(page, 'jogadores');

  // com um time, a coluna Rounds segue o lado: 10 no ataque e 6 na defesa, em cada um dos dois eventos
  await aba(page, 'Bombsites').click();
  await page.getByRole('combobox', { name: 'Team' }).selectOption('Time A');
  await expect(page.locator('tbody tr')).toHaveCount(6);
  expect(new Set(await coluna(page, 2))).toEqual(new Set([32]));
  await page.getByRole('combobox', { name: 'Side' }).selectOption('Defense');
  await expect(page.locator('thead th')).toHaveText(['Bombsite', 'Rounds', 'DEF Win%']);
  expect(new Set(await coluna(page, 2))).toEqual(new Set([12]));

  await aba(page, 'Operators').click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('tbody img')).toHaveCount(2);
  expect(erros).toEqual([]);
});

test('de volta à tela, ela pergunta se mudou em vez de baixar de novo', async ({ page }) => {
  await entrar(page, 'chefe', '/stats');
  await page.locator('tbody tr').first().waitFor();
  const menu = page.locator('a[href="/goals"]:visible, a[href^="/goals?"]:visible').first();
  if (await menu.count() === 0) test.skip(true, 'o menu do celular abre de outro jeito');
  await menu.click();
  const volta = page.waitForResponse((r) => r.url().endsWith('/api/stats'));
  await page.goBack();
  expect((await volta).status()).toBe(304);
  await expect(page.locator('tbody tr')).toHaveCount(12);
});

test('a aba escondida some da tela e dos dados', async ({ page, browser }) => {
  await entrar(page, 'chefe', '/stats');
  expect(await visao(page, 'esconder', 'stats.times')).toBe(200);
  const dela = await (await browser.newContext({ baseURL: SITE })).newPage();
  try {
    const erros = vigiar(dela);
    await entrar(dela, 'ana', '/stats');
    await expect(dela.locator('.st-abas button')).toHaveText(['Bombsites', 'Players', 'Operators']);
    await expect(dela.locator('tbody tr')).toHaveCount(6);
    // o filtro de time continua completo
    await expect(dela.getByRole('combobox', { name: 'Team' }).locator('option')).toHaveCount(13);
    expect(erros).toEqual([]);
  } finally {
    await dela.context().close();
    await visao(page, 'mostrar', 'stats.times');
  }
});

test('o quadro de People: chave, voltar para uma versão anterior e retomar', async ({ page }) => {
  const erros = vigiar(page);
  await entrar(page, 'chefe', '/people');
  const quadro = page.locator('.pe-stats');
  await quadro.getByRole('button', { name: 'Create Stats Key' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Create Stats Key' }).click();
  const chave = await page.locator('.pe-segredo').inputValue();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();

  const mandar = async (stats) => {
    const corpo = gzipSync(JSON.stringify(stats));
    const r = await fetch(`${SITE}/api/envio/stats`, { method: 'POST', headers: assinar(chave, '/api/envio/stats', corpo), body: corpo });
    return (await r.json()).situacao;
  };
  expect(await mandar(inventarStats({ times: 11 }))).toBe('gravada');
  await page.reload();
  await expect(quadro).toContainText('Teams: 11. Players: 55. Maps: 3.');
  await quadro.getByRole('button', { name: 'Go Back To This Version' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Go Back To This Version' }).click();
  await expect(quadro).toContainText('Teams: 12. Players: 60. Maps: 3.');
  await expect(quadro).toContainText('Updates paused.');
  expect(await mandar(inventarStats({ times: 11 }))).toBe('pausada');
  await semSobraNaLargura(page, 'people');

  await page.goto('/stats');
  await page.getByRole('link', { name: 'See Stats Settings' }).click();
  await quadro.getByRole('button', { name: 'Resume Updates' }).click();
  await expect(quadro).not.toContainText('Updates paused.');
  expect(await mandar(inventarStats())).toBe('sem_mudanca');
  expect(erros).toEqual([]);
});
