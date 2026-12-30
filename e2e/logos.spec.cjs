/**
 * As logos dos times em People, no navegador: escolher e arrastar a imagem, a prévia, uma e duas logos, tirar o fundo, remover, desfazer,
 * arquivo errado, time novo, teclado, e quem não é administrador vendo (ou não podendo ver). Times inventados (ferramentas/inventar.ts).
 */
const { test, expect } = require('playwright/test');
const { png } = require('../testes/apoio/imagens.ts');
const { comoChefe, SENHA, SITE } = require('./servidor.cjs');

const NADA = [0, 0, 0, 0];
const VERMELHO = [214, 40, 57, 255];
const AZUL = [58, 134, 255, 255];
const BRANCO = [255, 255, 255, 255];
/** Um quadrado com um buraco, com sobra em volta: transparente ou branca. */
const quadrado = (cor, volta = NADA) =>
  Buffer.from(png({ largura: 400, altura: 300, pintar: (x, y) => (x < 100 || x >= 300 || y < 50 || y >= 250 || (x > 180 && x < 220 && y > 130 && y < 170) ? volta : cor) }));
const arquivo = (buffer, name = 'logo.png') => ({ name, mimeType: 'image/png', buffer });
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30"><script>window.rodou = 1</script><rect x="10" y="5" width="20" height="20" fill="#3A86FF"/></svg>';

const celular = () => test.info().project.name === 'celular';

function vigiar(page) {
  const erros = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of 40[13]/.test(m.text())) erros.push(m.text());
  });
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
const time = (page, nome) => page.locator('.lg-time').filter({ has: page.locator('.lg-nome strong', { hasText: new RegExp(`^${nome}$`) }) });
const quadro = (page, nome, modo) => time(page, nome).locator(`.lg-quadro.${modo}`);
async function escolher(page, nome, modo, oQue) {
  const pedido = page.waitForEvent('filechooser');
  await quadro(page, nome, modo).locator('.lg-caixa').click();
  await (await pedido).setFiles(oQue);
}
const janela = (page) => page.locator('dialog[open]');
const salvar = async (page) => {
  await janela(page).getByRole('button', { name: 'Save' }).click();
  await expect(janela(page)).toHaveCount(0);
};
/** A cor de um ponto da imagem mostrada, em partes do tamanho dela. */
const corEm = (img, x, y) =>
  img.evaluate(async (i, [px, py]) => {
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.naturalWidth, height: i.naturalHeight }).getContext('2d');
    c.drawImage(i, 0, 0);
    return [i.naturalWidth, i.naturalHeight, ...c.getImageData(Math.floor(px * i.naturalWidth), Math.floor(py * i.naturalHeight), 1, 1).data];
  }, [x, y]);
const semSobraNaLargura = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

/** Cada teste começa sem logo enviada nem time à mão: o banco é um só para a rodada. */
async function limpar() {
  const chefe = await comoChefe();
  const { times } = await chefe.pedir('/api/admin/times');
  for (const t of times) for (const modo of ['claro', 'escuro']) await chefe.pedir(`/api/admin/times/${encodeURIComponent(t.chave)}/logo/${modo}/tirar`, {});
  for (const t of times) if (!t.nosDados && t.adicionado) await chefe.pedir(`/api/admin/times/${encodeURIComponent(t.chave)}/apagar`, {});
  return chefe;
}

test.describe('as logos dos times', () => {
  test.beforeEach(async ({ page }) => {
    // o navegador só passa a avisar da janela de arquivo quando alguém escuta: aqui, desde o começo
    page.on('filechooser', () => undefined);
    await limpar();
  });

  test('uma imagem vale nos dois modos, no site inteiro e na hora; a segunda fica só no modo dela; remover e desfazer', async ({ page, browser }) => {
    const erros = vigiar(page);
    // a tela aberta de outra pessoa
    const outra = await (await browser.newContext({ baseURL: SITE })).newPage();
    await entrar(outra, 'ana', '/vods');
    const naLista = outra.locator('.time-logo').first();
    await expect(naLista).toHaveAttribute('src', /generica/);

    await entrar(page, 'chefe', '/people');
    await page.getByRole('button', { name: 'Team Logos' }).click();
    await expect(page.getByRole('heading', { name: 'Team Logos' })).toBeFocused();
    await expect(page.locator('.lg-faltam')).toHaveText('Without logo: 4');
    await expect(quadro(page, 'Polvo Gaming', 'claro')).toContainText('One is enough');

    await escolher(page, 'Polvo Gaming', 'claro', arquivo(quadrado(VERMELHO)));
    await expect(janela(page)).toContainText('Used in both modes');
    await expect(janela(page)).not.toContainText('Remove Background');
    // a prévia do tamanho do site é do tamanho do site
    expect((await janela(page).locator('.lg-no-site img').first().boundingBox()).height).toBe(32);
    await salvar(page);
    await expect(time(page, 'Polvo Gaming').getByRole('status')).toContainText('Light Mode logo saved');
    await expect(quadro(page, 'Polvo Gaming', 'escuro')).toContainText('Same as Light Mode');
    await expect(page.locator('.lg-faltam')).toHaveText('Without logo: 3');
    // aparada e encolhida: a sobra transparente saiu, o buraco do meio ficou
    const noQuadro = quadro(page, 'Polvo Gaming', 'claro').locator('img');
    expect((await corEm(noQuadro, 0.02, 0.02)).slice(0, 2)).toEqual([108, 108]);
    expect((await corEm(noQuadro, 0.1, 0.1))[5]).toBe(255);
    expect((await corEm(noQuadro, 0.5, 0.5))[5]).toBe(0);

    await escolher(page, 'Polvo Gaming', 'escuro', arquivo(quadrado(AZUL)));
    await expect(janela(page)).not.toContainText('Used in both modes');
    await salvar(page);
    const [, , r] = await corEm(quadro(page, 'Polvo Gaming', 'claro').locator('img'), 0.1, 0.1);
    const [, , , , b] = await corEm(quadro(page, 'Polvo Gaming', 'escuro').locator('img'), 0.1, 0.1);
    expect(r).toBeGreaterThan(190);
    expect(b).toBeGreaterThan(230);

    // a outra pessoa vê sem recarregar: basta mexer na tela
    const claroDaqui = await quadro(page, 'Polvo Gaming', 'claro').locator('img').getAttribute('src');
    const escuroDaqui = await quadro(page, 'Polvo Gaming', 'escuro').locator('img').getAttribute('src');
    for (const tela of ['Maps', 'VODs']) await outra.getByRole('navigation').getByRole('link', { name: tela, exact: true }).first().click();
    await expect(outra.locator('.time-logo[src^="data:"]').first()).toHaveAttribute('src', claroDaqui);
    await outra.getByRole('button', { name: /dark/i }).first().click();
    await expect(outra.locator('.time-logo[src^="data:"]').first()).toHaveAttribute('src', escuroDaqui);

    // remover volta à outra; desfazer traz a imagem de volta
    await quadro(page, 'Polvo Gaming', 'claro').getByRole('button', { name: 'Remove the Light Mode logo of Polvo Gaming' }).click();
    await expect(quadro(page, 'Polvo Gaming', 'claro')).toContainText('Same as Dark Mode');
    await expect(quadro(page, 'Polvo Gaming', 'claro').locator('.lg-caixa')).toBeFocused();
    await time(page, 'Polvo Gaming').getByRole('button', { name: /^Undo/ }).click();
    await expect(quadro(page, 'Polvo Gaming', 'claro')).toContainText('Added here');
    await expect(quadro(page, 'Polvo Gaming', 'claro').locator('img')).toHaveAttribute('src', claroDaqui);

    await expect(page.locator('.pe-registro, .pe-coluna').last()).toContainText('changed the logo of Polvo Gaming');
    await semSobraNaLargura(page);
    expect(erros).toEqual([]);
    await outra.context().close();
  });

  test('fundo branco: avisa, e tirar o fundo deixa o branco de dentro', async ({ page }) => {
    await entrar(page, 'chefe', '/people');
    await escolher(page, 'Os Pandas', 'claro', arquivo(quadrado(VERMELHO, BRANCO)));
    await expect(janela(page)).toContainText('solid background');
    const grande = janela(page).locator('.lg-fundo.escuro .lg-grande');
    expect((await corEm(grande, 0.01, 0.01)).slice(2)).toEqual(BRANCO);
    await janela(page).getByRole('checkbox', { name: 'Remove Background' }).click();
    await expect.poll(async () => (await corEm(grande, 0.1, 0.1))[2]).toBeGreaterThan(190);
    const meio = await corEm(grande, 0.5, 0.5);
    expect(meio[5]).toBe(255);
    expect(Math.min(...meio.slice(2, 5))).toBeGreaterThan(235);
    await salvar(page);
    expect((await corEm(quadro(page, 'Os Pandas', 'claro').locator('img'), 0.1, 0.1))[2]).toBeGreaterThan(190);
  });

  test('SVG vira imagem no navegador, sem rodar nada; arquivo errado avisa e não muda nada', async ({ page }) => {
    await entrar(page, 'chefe', '/people');
    const enviados = [];
    page.on('request', (r) => r.method() === 'POST' && /\/logo\//.test(r.url()) && enviados.push(r.url()));
    await escolher(page, 'Capivaras', 'escuro', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(SVG) });
    await salvar(page);
    expect(enviados).toHaveLength(1);
    await expect(quadro(page, 'Capivaras', 'claro').locator('img')).toHaveAttribute('src', /^data:image\/webp;/);
    expect((await corEm(quadro(page, 'Capivaras', 'claro').locator('img'), 0.5, 0.5)).slice(0, 2)).toEqual([108, 108]);
    expect(await page.evaluate(() => window.rodou)).toBeUndefined();

    const ruins = [
      [{ name: 'logo.png', mimeType: 'image/png', buffer: Buffer.from('um texto com nome de PNG') }, 'File not accepted'],
      [arquivo(quadrado(VERMELHO).subarray(0, 200)), 'did not open'],
      [arquivo(Buffer.from(png({ cor: NADA }))), 'everything in it is transparent'],
    ];
    for (const [oQue, texto] of ruins) {
      await escolher(page, 'Araras FC', 'claro', oQue);
      await expect(time(page, 'Araras FC').getByRole('alert')).toContainText(texto);
    }
    await expect(janela(page)).toHaveCount(0);
    await expect(quadro(page, 'Araras FC', 'claro')).toContainText('Add Image');
    expect(enviados).toHaveLength(1);
  });

  test('arrastar o arquivo para o quadro; solto fora dele, o site continua aberto', async ({ page }) => {
    test.skip(celular(), 'no celular não se arrasta arquivo');
    await entrar(page, 'chefe', '/people');
    await page.locator('.lg-time').first().waitFor();
    const soltar = (seletor, quantos = 1) =>
      page.locator(seletor).first().evaluate((alvo, [bytes, n]) => {
        const dados = new DataTransfer();
        for (let i = 0; i < n; i++) dados.items.add(new File([new Uint8Array(bytes)], 'logo.png', { type: 'image/png' }));
        const evento = (nome) => new DragEvent(nome, { bubbles: true, cancelable: true, dataTransfer: dados });
        alvo.dispatchEvent(evento('dragover'));
        const solto = evento('drop');
        alvo.dispatchEvent(solto);
        return solto.defaultPrevented;
      }, [[...quadrado(AZUL)], quantos]);
    expect(await soltar('.lg-nome')).toBe(true);
    await expect(janela(page)).toHaveCount(0);
    await soltar('.lg-time .lg-quadro.escuro .lg-caixa', 2);
    await expect(page.locator('.lg-time').first().getByRole('alert')).toContainText('One image at a time');
    await soltar('.lg-time .lg-quadro.escuro .lg-caixa');
    await expect(janela(page)).toContainText('Dark Mode Logo');
    await salvar(page);
    await expect(page.locator('.lg-time').first().locator('.lg-quadro.escuro')).toContainText('Added here');
  });

  test('time novo pelo teclado, achar na busca e apagar; o Player não vê a logo dele', async ({ page, browser }) => {
    await entrar(page, 'chefe', '/people');
    const busca = page.getByRole('searchbox', { name: 'Search team' });
    await busca.fill('araras f.c.');
    await expect(page.locator('.lg-time')).toHaveCount(1);
    await busca.fill('Tucanos');
    await expect(page.locator('.lg')).toContainText('No team with this name');
    await page.getByRole('button', { name: 'Add Team' }).click();
    // o nome buscado já vem escrito
    await expect(janela(page).getByLabel('Team Name')).toHaveValue('Tucanos');
    await janela(page).getByLabel('Team Name').press('Enter');
    await expect(quadro(page, 'Tucanos', 'claro').locator('.lg-caixa')).toBeFocused();
    const pedido = page.waitForEvent('filechooser');
    await page.keyboard.press('Enter');
    await (await pedido).setFiles(arquivo(quadrado(AZUL)));
    await expect(janela(page)).toBeVisible();
    await janela(page).getByRole('button', { name: 'Save' }).focus();
    await page.keyboard.press('Enter');
    await expect(quadro(page, 'Tucanos', 'claro')).toContainText('Added here');

    const ana = await (await browser.newContext({ baseURL: SITE })).newPage();
    await entrar(ana, 'ana', '/people');
    await expect(ana.getByText('Team Logos')).toHaveCount(0);
    expect(await ana.evaluate(async () => (await fetch('/api/logos')).json())).toEqual({ versao: '', logos: {} });
    expect(await ana.evaluate(async () => (await fetch('/api/admin/times')).status)).toBe(403);
    await ana.context().close();

    await time(page, 'Tucanos').getByRole('button', { name: 'Delete Team' }).click();
    await janela(page).getByRole('button', { name: 'Delete Team' }).click();
    await expect(time(page, 'Tucanos')).toHaveCount(0);
  });
});
