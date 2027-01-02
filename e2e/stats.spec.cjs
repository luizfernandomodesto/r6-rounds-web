/** Os stats agregados no navegador: o ranking, um time, os filtros, as abas escondidas e o quadro de People (voltar, retomar, chave). */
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
const aba = (page, nome) => page.locator('.st-troca').getByRole('radio', { name: nome });
/** Abre a folha no celular; no computador os filtros já estão na fila. Devolve onde eles estão e como fechar. */
async function osFiltros(page) {
  const botao = page.locator('.f-cel .bt-filtro');
  if (!(await botao.isVisible())) return { onde: page.locator('.f-pc'), fechar: async () => {} };
  await botao.click();
  return { onde: page.locator('.folha'), fechar: () => page.locator('.folha-pe .botao').first().click() };
}
const visao = (page, acao, item) => page.evaluate(([a, i]) => fetch(`/api/admin/visao/${a}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ papel: 'player', item: i }) }).then((r) => r.status), [acao, item]);

test('o ranking: a ordem, o mapa, o bomb, o período e a volta a tudo', async ({ page }) => {
  const erros = vigiar(page);
  await entrar(page, 'chefe', '/stats');
  await expect(page.getByRole('heading', { level: 1, name: 'Aggregated Stats' })).toBeVisible();
  await expect(page.locator('.cabeca')).toContainText(/06\/10\/26 to 11\/15\/26.*Collected \d\d\/\d\d\/\d\d \d\d:\d\d/);
  const linhas = page.locator('.st-lista li');
  await expect(linhas).toHaveCount(10);
  await page.getByRole('button', { name: 'All 12 Teams' }).click();
  await expect(linhas).toHaveCount(12);
  const pct = async () => (await page.locator('.st-lista .st-win.geral b').allTextContents()).map(parseFloat);
  const doMaior = await pct();
  expect(doMaior).toEqual([...doMaior].sort((a, b) => b - a));
  await expect(page.locator('.st-lider strong')).toHaveText(await linhas.first().locator('strong').innerText());
  await page.locator('.st-titulos .ct-geral button').click();
  await expect(page).toHaveURL(/sord=geral\.asc/);
  expect(await pct()).toEqual([...doMaior].reverse());
  await semSobraNaLargura(page, 'ranking');

  // o quadro do mapa escolhe o mapa, e aí aparecem os bombs dele
  await page.locator('.st-quadro', { hasText: 'Chalet' }).click();
  await expect(page.locator('.st-capa h2')).toHaveText('Chalet');
  await expect(page.locator('.st-bombs li')).toHaveCount(2);
  await page.locator('.st-bombs').getByRole('link', { name: '2F', exact: true }).click();
  await expect(page.locator('.st-capa h2')).toHaveText('2F');
  await expect(page).toHaveURL(/smapa=chalet&sbomb=2F|sbomb=2F.*smapa=chalet/);
  // por bomb, são 10 rounds no ataque e 6 na defesa em cada evento
  await expect(page.locator('.st-lider')).toContainText('Best Team');
  await expect(page.locator('.m-geral .anel')).toContainText('32 rounds');

  const filtros = await osFiltros(page);
  await filtros.onde.getByRole('combobox', { name: 'Period' }).selectOption('International Events');
  await filtros.fechar();
  await expect(page.locator('.m-geral .anel')).toContainText('16 rounds');
  await semSobraNaLargura(page, 'ranking do bomb');
  const outraVez = await osFiltros(page);
  await outraVez.onde.getByRole('button', { name: 'Clear Filters' }).click();
  // a ordem da lista não é filtro: continua
  await expect(page).toHaveURL(/\/stats\?sord=geral\.asc$/);
  expect(erros).toEqual([]);
});

test('um time: a escolha, a tela dele, o mapa na lista e o evento no filtro', async ({ page }) => {
  const erros = vigiar(page);
  await entrar(page, 'chefe', '/stats');
  await aba(page, 'Teams').click();
  await expect(page.locator('.st-equipe')).toHaveCount(12);
  await page.getByRole('searchbox', { name: 'Search team' }).fill('time c');
  await expect(page.locator('.st-equipe')).toHaveCount(1);
  await page.locator('.st-equipe').click();

  await expect(page.locator('.st-capa h2')).toHaveText('Time C');
  await expect(page.locator('.st-capa p')).toHaveText('North America League');
  await expect(page.locator('.st-time > *')).toHaveCount(8);
  await expect(page.locator('.st-do-evento')).toHaveCount(2);
  await expect(page.locator('.rk-lista li')).toHaveCount(3);
  await semSobraNaLargura(page, 'um time');

  const rounds = () => page.locator('.m-geral .anel').innerText();
  const antes = await rounds();
  await page.locator('.rk-linha', { hasText: 'Border' }).click();
  await expect(page.locator('.rk-linha[aria-current]')).toContainText('Border');
  expect(await rounds()).not.toBe(antes);
  await page.locator('.rk-linha[aria-current]').click();
  await expect(page.locator('.rk-linha[aria-current]')).toHaveCount(0);
  expect(await rounds()).toBe(antes);

  const filtros = await osFiltros(page);
  await filtros.onde.getByRole('button', { name: /^Events:/ }).click();
  await filtros.onde.getByRole('checkbox', { name: 'Osaka Major' }).click();
  await filtros.fechar();
  await expect(page.locator('.st-do-evento')).toHaveCount(1);

  // tocar no evento escolhido o desmarca
  await expect(page.locator('.st-do-evento')).toHaveAttribute('aria-current', 'true');
  await page.locator('.st-do-evento').click();
  await expect(page.locator('.st-do-evento')).toHaveCount(2);
  await page.locator('.st-do-evento').first().click();
  await expect(page.locator('.st-do-evento')).toHaveCount(1);

  // do time para o lugar dele no ranking, e de volta pela linha; o evento continua
  await page.locator('.st-posicao').click();
  await expect(page.locator('.st-lista')).toBeVisible();
  await expect(page).toHaveURL(/sev=standalone%2Fosaka-major/);
  await page.locator('.st-linha').first().click();
  await expect(page.locator('.st-do-evento')).toHaveCount(1);
  expect(erros).toEqual([]);
});

test('o bomb do ranking não muda o lugar na tela do time, e a troca de aba pelo teclado segura o foco', async ({ page }) => {
  await entrar(page, 'chefe', '/stats?sver=times&stime=Time%20A&smapa=bank');
  const lugar = await page.locator('.st-posicao').innerText();
  await page.goto('/stats?smapa=bank&sbomb=2F');
  await aba(page, 'Ranking').focus();
  await page.keyboard.press('ArrowRight');
  await expect(aba(page, 'Teams')).toBeFocused();
  await page.locator('.st-equipe', { hasText: 'Time A' }).click();
  await expect(page).toHaveURL(/sbomb=2F/);
  expect(await page.locator('.st-posicao').innerText()).toBe(lugar);
});

test('sem jogo no período, a tela do time diz e volta com um toque; datas soltas contam o evento inteiro', async ({ page }) => {
  await entrar(page, 'chefe', '/stats?sver=times&stime=Time%20A&sde=2026-12-01');
  await expect(page.locator('.vazio')).toContainText('No Matches With These Filters');
  await page.locator('.vazio').getByRole('button', { name: 'Clear Filters' }).click();
  await expect(page.locator('.st-capa h2')).toHaveText('Time A');
  await page.goto('/stats?sver=times&stime=Time%20A&sde=2026-11-10&sate=2026-11-11');
  await expect(page.locator('.st-do-evento')).toHaveCount(1);
  await expect(page.locator('.st-nota')).toHaveText('An event with any match in the period counts in full.');
});

test('jogadores e operadores: a tabela ordena todas as linhas antes de cortar', async ({ page }) => {
  const erros = vigiar(page);
  await entrar(page, 'chefe', '/stats');
  await aba(page, 'Players').click();
  const linhas = page.locator('.st-tabela tbody tr');
  // 60 jogadores, 20 na tela: o primeiro é o maior de todos, não o maior dos 20 primeiros
  await expect(linhas).toHaveCount(20);
  await expect(page.locator('.st-lideres li')).toHaveCount(4);
  // a ordem do começo é a do Rating, como na tela Players
  await expect(page.locator('.st-tabela th[aria-sort="descending"]')).toHaveText('Rating');
  await page.getByRole('button', { name: 'Rounds', exact: true }).click();
  const coluna = async () => (await page.locator('.st-tabela tbody tr > :nth-child(2)').allTextContents()).map(Number);
  const naTela = await coluna();
  await page.getByRole('button', { name: 'All 60 Players' }).click();
  await expect(linhas).toHaveCount(60);
  expect(naTela).toEqual((await coluna()).sort((a, b) => b - a).slice(0, 20));
  await semSobraNaLargura(page, 'jogadores');

  const filtros = await osFiltros(page);
  await filtros.onde.getByRole('button', { name: /^Team:/ }).click();
  await filtros.onde.getByRole('button', { name: 'Time B', exact: true }).click();
  await filtros.fechar();
  await expect(linhas).toHaveCount(5);
  await aba(page, 'Operators').click();
  await expect(page.locator('.st-oplista li')).toHaveCount(4);
  await expect(page.locator('.st-oplista img')).toHaveCount(4);
  await semSobraNaLargura(page, 'operadores');
  expect(erros).toEqual([]);
});

test('de volta à tela, ela pergunta se mudou em vez de baixar de novo', async ({ page }) => {
  await entrar(page, 'chefe', '/stats');
  await page.locator('.st-lista li').first().waitFor();
  const menu = page.locator('a[href="/goals"]:visible, a[href^="/goals?"]:visible').first();
  if (await menu.count() === 0) test.skip(true, 'o menu do celular abre de outro jeito');
  await menu.click();
  const volta = page.waitForResponse((r) => r.url().endsWith('/api/stats'));
  await page.goBack();
  expect((await volta).status()).toBe(304);
  await expect(page.locator('.st-lista li')).toHaveCount(10);
});

test('a aba escondida some da tela e dos dados, e o ranking passa a contar pelos bombs', async ({ page, browser }) => {
  await entrar(page, 'chefe', '/stats');
  expect(await visao(page, 'esconder', 'stats.times')).toBe(200);
  const dela = await (await browser.newContext({ baseURL: SITE })).newPage();
  try {
    const erros = vigiar(dela);
    await entrar(dela, 'ana', '/stats?sver=times&stime=Time%20A');
    await expect(dela.locator('.st-troca label')).toHaveText(['Ranking', 'Players', 'Operators']);
    await expect(dela.locator('.st-lista li')).toHaveCount(10);
    // 3 mapas, 2 bombs, 2 eventos, 16 rounds em cada
    await expect(dela.locator('.m-geral .anel')).toContainText('192 rounds');
    await expect(dela.locator('a.st-linha')).toHaveCount(0);
    // o filtro de time continua completo
    await aba(dela, 'Players').click();
    const filtros = await osFiltros(dela);
    await filtros.onde.getByRole('button', { name: /^Team:/ }).click();
    await expect(filtros.onde.locator('.st-um .adv-item')).toHaveCount(13);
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
