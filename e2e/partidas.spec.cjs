/**
 * As partidas oficiais no navegador: a lista, uma aberta, os filtros, o aviso da sincronização, o quadro de People (filtro, pausar, desfazer,
 * retomar, chave) e quem vê. As partidas vêm do coletor de verdade lendo uma fonte inventada (ferramentas/popular.ts).
 */
const { test, expect } = require('playwright/test');
const { trazerPartidas } = require('../ferramentas/trazer-partidas.ts');
const { comoChefe, SENHA, SITE } = require('./servidor.cjs');

const celular = () => test.info().project.name === 'celular';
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
const quadro = (page) => page.locator('.pe-partidas');

test('a lista, uma partida aberta e os filtros', async ({ page }) => {
  const erros = vigiar(page);
  await entrar(page, 'chefe', '/matches');
  await expect(page.getByRole('heading', { level: 1, name: 'Official Matches' })).toBeVisible();
  const linhas = page.locator('.po-lista > li');
  await expect(linhas).toHaveCount(30);
  await page.getByRole('button', { name: 'Show More' }).click();
  await expect(linhas).toHaveCount(40);
  await expect(page.locator('.po-sinc')).toContainText('Up to date. Last sync');
  // a logo é a da fonte, num fundo escuro nos dois temas; quem não tem fica com as iniciais
  const logoDe = (nome) => page.locator('.po-time', { hasText: nome }).first().locator('.po-logo');
  await expect(logoDe('Capivaras').locator('img')).toHaveAttribute('src', /^data:image\/webp;base64,/);
  await expect(logoDe('Lobo Guara')).toHaveText('LG');
  expect(await logoDe('Capivaras').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(27, 29, 34)');
  await semSobraNaLargura(page);

  // aberta: mapas, veto e os dez jogadores; o que a fonte não tem aparece escrito
  await linhas.first().locator('.po-linha').click();
  const dentro = linhas.first().locator('.po-dentro');
  await expect(dentro.getByRole('heading', { level: 3 })).toHaveText(['Maps', 'Map Veto', 'Team Stats', 'Player Stats']);
  await expect(dentro.locator('.po-times thead th')).toHaveText(['Team', 'Plants', 'Retake', '5v4', '4v5']);
  await expect(dentro.locator('.po-times tbody tr')).toHaveCount(2);
  await expect(dentro.locator('.po-times td').first()).toHaveText(/^\d+%$/);
  await expect(dentro).toContainText('Rounds by side and operator bans: no data');
  await expect(dentro.locator('.po-jogadores tbody tr')).toHaveCount(10);
  await expect(dentro.locator('.po-veto li').first()).toBeVisible();
  await semSobraNaLargura(page);
  await linhas.first().locator('.po-linha').click();
  await expect(dentro).toBeHidden();

  const time = page.getByRole('combobox', { name: 'Team' });
  await time.selectOption('Capivaras');
  await expect(linhas.first()).toBeVisible();
  for (const texto of await linhas.allTextContents()) expect(texto).toContain('Capivaras');
  await page.getByRole('combobox', { name: 'Tournament' }).selectOption({ label: 'Copa Abacate 2031' });
  await expect(page.locator('main')).toContainText('No matches with these filters');

  // a busca olha time, campeonato e liga; o período conta a partir de hoje
  await page.getByRole('combobox', { name: 'Tournament' }).selectOption('');
  await time.selectOption('');
  const busca = page.getByRole('searchbox', { name: 'Search Team Or Tournament' });
  await busca.fill('frutas ararás');
  await expect(linhas.first()).toContainText('Araras FC');
  for (const texto of await linhas.allTextContents()) expect(texto).toMatch(/Liga Banana.*Araras FC/);
  await page.getByRole('button', { name: 'Clear Search' }).click();
  await expect(busca).toHaveValue('');
  await page.getByRole('combobox', { name: 'Period' }).selectOption({ label: 'Last 7 Days' });
  await expect(linhas).toHaveCount(await page.evaluate(async () => {
    const d = new Date();
    const desde = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() - 6)).toISOString().slice(0, 10);
    return (await (await fetch('/api/partidas')).json()).partidas.filter((p) => p.dia >= desde).length;
  }));
  expect(erros).toEqual([]);
});

test('cabe em toda largura, nos dois temas e nas duas línguas, com uma partida aberta', async ({ page }) => {
  await entrar(page, 'chefe', '/matches');
  await page.locator('.po-linha').first().click();
  await page.locator('.po-jogadores').first().waitFor();
  for (const lingua of ['EN', 'BR']) {
    await page.getByRole('button', { name: lingua, exact: true }).click();
    for (const width of celular() ? [320, 360, 390, 430, 768] : [900, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await semSobraNaLargura(page, `${lingua} ${width}`);
      // os filtros inteiros na tela
      for (const nome of celular() ? await page.locator('.po-filtros select').all() : []) {
        const { x, width: larga } = await nome.boundingBox();
        expect(x + larga, `${lingua} ${width}`).toBeLessThanOrEqual(width);
      }
      // nenhum nome de time sai cortado nem encosta no placar
      const tortos = await page.locator('.po-time').evaluateAll((es) => es.filter((e) => e.querySelector('.po-nome').getBoundingClientRect().right > e.querySelector('b').getBoundingClientRect().left || e.scrollWidth > e.clientWidth + 1).length);
      expect(tortos, `${lingua} ${width}`).toBe(0);
    }
  }
});

test('People: mudar o filtro, pausar e retomar, desfazer e trazer de volta, gerar a chave', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  await entrar(page, 'chefe', '/matches');
  try {
    await page.getByRole('link', { name: 'See Sync Settings' }).click();
    await expect(quadro(page)).toBeInViewport();
    await expect(quadro(page)).toContainText('Matches on the site: 40');

    await expect(quadro(page).getByLabel('Tournaments')).toHaveValue('Liga Banana\nCopa Abacate');
    await quadro(page).getByLabel('Teams').fill('Capivaras\nTime Novo');
    await quadro(page).locator('.seg label', { hasText: 'In Both Lists' }).click();
    await quadro(page).getByLabel('Last Days').fill('60');
    await quadro(page).getByLabel('Seconds Between Pages').fill('3');
    await quadro(page).getByRole('button', { name: 'Save', exact: true }).click();
    await expect.poll(async () => (await chefe.pedir('/api/admin/partidas')).config).toEqual({
      tudo: false, campeonatos: ['Liga Banana', 'Copa Abacate'], times: ['Capivaras', 'Time Novo'], combinar: 'as_duas', dias: 60, pausa: 3000, teto: 60, intervalo: 6,
    });
    await expect(quadro(page)).toContainText('Saved. Valid from the next sync.');
    await semSobraNaLargura(page);

    // todas: as listas ficam escritas, mas apagadas; Last Days continua valendo
    await quadro(page).locator('.seg label', { hasText: 'All Matches' }).click();
    for (const nome of ['Tournaments', 'Teams']) await expect(quadro(page).getByLabel(nome)).toBeDisabled();
    await expect(quadro(page).getByRole('radio', { name: 'In Both Lists' })).toBeDisabled();
    await expect(quadro(page).getByLabel('Last Days')).toBeEnabled();
    await expect(quadro(page)).toContainText('Tournaments and Teams stay saved but are not used. Last Days still applies.');
    await quadro(page).getByRole('button', { name: 'Save', exact: true }).click();
    await expect(quadro(page)).toContainText('Matches on the site: 40');
    expect((await chefe.pedir('/api/admin/partidas')).config).toMatchObject({ tudo: true, campeonatos: ['Liga Banana', 'Copa Abacate'], times: ['Capivaras', 'Time Novo'], dias: 60 });
    await semSobraNaLargura(page);
    await quadro(page).locator('.seg label', { hasText: 'Selected' }).click();
    await expect(quadro(page).getByLabel('Teams')).toHaveValue('Capivaras\nTime Novo');
    await quadro(page).getByRole('button', { name: 'Save', exact: true }).click();
    await expect(quadro(page)).toContainText('Matches on the site: 13');

    await quadro(page).getByRole('button', { name: 'Pause Sync' }).click();
    await expect(quadro(page).locator('.po-sinc')).toContainText('Sync paused by Dona Chefe');
    await quadro(page).getByRole('button', { name: 'Resume Sync' }).click();
    await expect(quadro(page).locator('.po-sinc')).toContainText('Waiting for the next sync to update the list.');

    const janela = page.locator('dialog[open]');
    await quadro(page).getByRole('button', { name: 'Undo Last Update' }).click();
    await expect(janela).toContainText('The sync is paused until resumed.');
    await janela.getByRole('button', { name: 'Cancel' }).click();
    await expect(quadro(page)).toContainText('Matches on the site: 13');
    await quadro(page).getByRole('button', { name: 'Undo Last Update' }).click();
    await janela.getByRole('button', { name: 'Undo Last Update' }).click();
    await expect(quadro(page)).toContainText('Matches on the site: 0');
    await expect(quadro(page).locator('.po-sinc')).toContainText('Dona Chefe undid an update.');
    await quadro(page).getByRole('button', { name: 'Resume Sync' }).click();
    await expect(quadro(page).locator('.po-sinc')).not.toContainText('paused');

    await quadro(page).getByRole('button', { name: 'Create Sync Key' }).click();
    await janela.getByRole('button', { name: 'Create Sync Key' }).click();
    await expect(page.locator('dialog[open]')).toContainText('Shown only now.');
    await page.keyboard.press('Escape');
  } finally {
    // o banco é um só para todos os testes: as partidas voltam, pelo coletor
    await chefe.pedir('/api/admin/partidas/retomar', {});
    await trazerPartidas(SITE, chefe.pedir);
  }
  await page.reload();
  await expect(quadro(page)).toContainText('Matches on the site: 40');
  await expect(quadro(page).locator('.po-sinc')).toContainText('Up to date');
  expect(erros).toEqual([]);
});

test('falha, parcial e pausa são avisos diferentes', async ({ page }) => {
  await entrar(page, 'chefe', '/matches');
  const com = (situacao) => page.route('**/api/partidas', async (rota) => {
    const r = await rota.fetch();
    const corpo = await r.json();
    await rota.fulfill({ response: r, json: { ...corpo, situacao: { ...corpo.situacao, ...situacao } } });
  });
  const quando = Date.now() - 3600_000;
  await com({ fase: 'falhou', falha: { quando, codigo: 'negado', http: 403 } });
  await page.reload();
  await expect(page.locator('.aviso', { hasText: 'Sync failed' })).toContainText('the source refused access (HTTP 403). Saved matches were not changed.');
  await expect(page.locator('.po-sinc')).toHaveCount(0);
  await page.unroute('**/api/partidas');
  await com({ fase: 'parcial', faltam: 7, falha: { quando, codigo: 'http', http: 503 } });
  await page.reload();
  await expect(page.locator('.aviso', { hasText: 'Partial sync' })).toContainText('Only what had been read was saved. Matches left: 7. Last complete sync');
  await page.unroute('**/api/partidas');
  await com({ fase: 'pausada', pausa: { quando, quem: 'Dona Chefe', desfez: true } });
  await page.reload();
  await expect(page.locator('.po-sinc')).toContainText('Dona Chefe undid an update.');
  await expect(page.locator('.aviso', { hasText: 'Sync' })).toHaveCount(0);
});

test('Player não vê até o administrador mostrar em Visibility, e então só vê os quadrados liberados', async ({ page }) => {
  const chefe = await comoChefe();
  const visao = (oQue, item) => chefe.pedir(`/api/admin/visao/${oQue}`, { papel: 'player', item });
  await entrar(page, 'ana', '/matches');
  await expect(page.getByRole('heading', { name: 'Page not available for this account' })).toBeVisible();
  try {
    await visao('mostrar', 'partidas');
    await visao('esconder', 'partidas.veto');
    await page.reload();
    await expect(page.locator('.po-lista > li')).toHaveCount(30);
    await expect(page.locator('.po-sinc, .po-nota')).toHaveCount(0);
    await expect(page.locator('.po-logo img').first()).toBeVisible();
    await page.locator('.po-linha').first().click();
    await expect(page.locator('.po-dentro').first().getByRole('heading', { level: 3 })).toHaveText(['Maps', 'Team Stats', 'Player Stats']);
  } finally {
    await visao('mostrar', 'partidas.veto');
    await visao('esconder', 'partidas');
  }
});
