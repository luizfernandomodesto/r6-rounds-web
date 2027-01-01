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
/** Cada parte da lista: o título com a conta, e os times. */
const partes = (page) => page.locator('.lg-grupo').evaluateAll((g) => g.map((x) => [x.querySelector('h3').innerText.replace(/\s+/g, ' ').trim(), [...x.querySelectorAll('.lg-nome strong')].map((s) => s.innerText).sort().join()]));
/** A cor de um ponto da imagem mostrada, em partes do tamanho dela. */
const corEm = (img, x, y) =>
  img.evaluate(async (i, [px, py]) => {
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.naturalWidth, height: i.naturalHeight }).getContext('2d');
    c.drawImage(i, 0, 0);
    return [i.naturalWidth, i.naturalHeight, ...c.getImageData(Math.floor(px * i.naturalWidth), Math.floor(py * i.naturalHeight), 1, 1).data];
  }, [x, y]);
const semSobraNaLargura = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

/** Cada teste começa sem logo enviada, nome trocado nem time à mão: o banco é um só para a rodada. */
async function limpar() {
  const chefe = await comoChefe();
  const { times } = await chefe.pedir('/api/admin/times');
  for (const t of times) for (const modo of ['claro', 'escuro']) await chefe.pedir(`/api/admin/times/${encodeURIComponent(t.chave)}/logo/${modo}/tirar`, {});
  for (const t of times) await chefe.pedir(`/api/admin/times/${encodeURIComponent(t.chave)}/nome/tirar`, {});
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

  test('fundo branco com sobra transparente em volta também avisa e sai', async ({ page }) => {
    await entrar(page, 'chefe', '/people');
    const chapa = png({ largura: 400, altura: 300, pintar: (x, y) => (x < 40 || x >= 360 || y < 30 || y >= 270 ? NADA : x > 120 && x < 280 && y > 90 && y < 210 ? VERMELHO : BRANCO) });
    await escolher(page, 'Os Pandas', 'escuro', arquivo(Buffer.from(chapa)));
    await expect(janela(page)).toContainText('solid background');
    const grande = janela(page).locator('.lg-fundo.escuro .lg-grande');
    expect((await corEm(grande, 0.1, 0.1)).slice(2)).toEqual(BRANCO);
    await janela(page).getByRole('checkbox', { name: 'Remove Background' }).click();
    // a chapa saiu inteira: a beirada agora é o vermelho do desenho
    await expect.poll(async () => (await corEm(grande, 0.1, 0.1))[3]).toBeLessThan(90);
    expect((await corEm(grande, 0.1, 0.1))[2]).toBeGreaterThan(190);
  });

  test('só a do modo escuro num time com logo do site: a do modo claro continua', async ({ page }) => {
    await entrar(page, 'chefe', '/people');
    const claro = quadro(page, 'Cloud9', 'claro').locator('img');
    const daCasa = await claro.getAttribute('src');
    expect(daCasa).toMatch(/^\/times\//);
    await escolher(page, 'Cloud9', 'escuro', arquivo(quadrado(BRANCO)));
    await expect(janela(page)).toContainText('Light Mode keeps the logo that comes with the site');
    await expect(janela(page)).not.toContainText('Used in both modes');
    await expect(janela(page).locator('.lg-fundo.claro .lg-grande')).toHaveAttribute('src', daCasa);
    await salvar(page);
    await expect(quadro(page, 'Cloud9', 'escuro')).toContainText('Added here');
    await expect(quadro(page, 'Cloud9', 'claro')).toContainText('Comes with the site');
    await expect(claro).toHaveAttribute('src', daCasa);
  });

  test('a lista espera as logos: quem já tem não abre como sem logo, e o título conta quem ganhou agora', async ({ page }) => {
    const chefe = await comoChefe();
    const { times } = await chefe.pedir('/api/admin/times');
    const semNada = ['Araras FC', 'Capivaras', 'Os Pandas', 'Polvo Gaming'];
    await entrar(page, 'chefe', '/people');
    const semLogo = async () => (await partes(page))[0];
    await page.locator('.lg-time').first().waitFor();
    expect(await semLogo()).toEqual(['Without Logo 4', semNada.join()]);

    for (const nome of semNada.slice(0, 3)) {
      await escolher(page, nome, 'claro', arquivo(quadrado(AZUL)));
      await salvar(page);
      await expect(quadro(page, nome, 'claro')).toContainText('Added here');
    }
    // ninguém fugiu do lugar
    expect(await semLogo()).toEqual(['Without Logo 1 Added Now 3', semNada.join()]);
    await escolher(page, 'Polvo Gaming', 'claro', arquivo(quadrado(AZUL)));
    await salvar(page);
    await expect(page.locator('.lg-faltam')).toHaveText('All teams have a logo');
    expect(await semLogo()).toEqual(['Added Now 4', semNada.join()]);

    // as logos chegam bem depois da lista de times
    let soltar;
    const espera = new Promise((pronto) => (soltar = pronto));
    await page.route('**/api/logos', async (r) => {
      await espera;
      await r.continue();
    });
    const lista = page.waitForResponse('**/api/admin/times');
    await page.reload({ waitUntil: 'commit' });
    await (await lista).finished();
    await expect(page.getByRole('heading', { name: 'Team Logos' })).toHaveCount(1);
    await expect(page.locator('.lg .carregando')).toHaveCount(1);
    await expect(page.locator('.lg-time, .lg-faltam')).toHaveCount(0);
    soltar();
    await expect(page.locator('.lg-time')).toHaveCount(times.length);
    expect(await partes(page)).toEqual([[`With Logo ${times.length}`, times.map((t) => t.nome).sort().join()]]);

    // e se não chegarem, avisa e dá para tentar de novo
    await page.unroute('**/api/logos');
    await page.route('**/api/logos', (r) => r.abort());
    await page.reload();
    await page.locator('.lg [role="alert"]').waitFor();
    await expect(page.locator('.lg-time')).toHaveCount(0);
    await page.unroute('**/api/logos');
    await page.locator('.lg [role="alert"]').getByRole('button').click();
    await expect(page.locator('.lg-time')).toHaveCount(times.length);
  });

  test('pelo teclado, cancelar, recusar e falhar devolvem o foco ao quadro', async ({ page }) => {
    await entrar(page, 'chefe', '/people');
    const caixa = quadro(page, 'Capivaras', 'escuro').locator('.lg-caixa');
    const abrir = async (oQue) => {
      await caixa.focus();
      const pedido = page.waitForEvent('filechooser');
      await page.keyboard.press('Enter');
      await (await pedido).setFiles(oQue);
    };
    await abrir(arquivo(quadrado(AZUL)));
    await expect(janela(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(janela(page)).toHaveCount(0);
    await expect(caixa).toBeFocused();

    await abrir(arquivo(Buffer.from('um texto')));
    await expect(time(page, 'Capivaras').getByRole('alert')).toContainText('File not accepted');
    await expect(caixa).toBeFocused();

    await page.route('**/logo/escuro', (r) => r.abort());
    await abrir(arquivo(quadrado(AZUL)));
    await janela(page).getByRole('button', { name: 'Save' }).focus();
    await page.keyboard.press('Enter');
    await expect(time(page, 'Capivaras').getByRole('alert')).toContainText('No connection');
    await expect(janela(page)).toHaveCount(0);
    await expect(caixa).toBeFocused();
    await page.unroute('**/logo/escuro');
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

  test('trocar o nome exibido: lápis, Esc, colisão, o site inteiro, a busca pelos dois nomes, recarregar e restaurar', async ({ page, browser }) => {
    const erros = vigiar(page);
    const ana = await (await browser.newContext({ baseURL: SITE })).newPage();
    await entrar(ana, 'ana', '/vods');
    await expect(ana.getByText('Polvo Gaming').filter({ visible: true }).first()).toBeVisible();

    await entrar(page, 'chefe', '/people');
    const lapis = (nome) => time(page, nome).getByRole('button', { name: `Change the displayed name of ${nome}` });
    const campo = page.getByLabel('Displayed name of Polvo Gaming');
    await lapis('Polvo Gaming').click();
    await expect(campo).toBeFocused();
    await expect(campo).toHaveValue('Polvo Gaming');
    await campo.fill('Outro');
    await campo.press('Escape');
    await expect(time(page, 'Polvo Gaming')).toBeVisible();
    await expect(lapis('Polvo Gaming')).toBeFocused();

    await lapis('Polvo Gaming').press('Enter');
    await campo.fill('ARARAS fc');
    await campo.press('Enter');
    await expect(page.locator('.lg-topo [role="alert"]')).toHaveText('This name already belongs to another team: Araras FC.');
    await expect(campo).toHaveValue('ARARAS fc');
    await campo.fill('   ');
    await campo.press('Enter');
    await expect(page.locator('.lg-topo [role="alert"]')).toContainText('up to 40');
    await campo.fill('For The Win');
    await campo.press('Enter');
    await expect(time(page, 'For The Win')).toContainText('Sheet: Polvo Gaming');
    await expect(lapis('For The Win')).toBeFocused();
    await expect(time(page, 'For The Win').getByRole('status')).toContainText('Name saved');
    await expect(page.locator('.pe-registro, .pe-coluna').last()).toContainText('changed the displayed name of Polvo Gaming: For The Win');
    const busca = page.getByRole('searchbox', { name: 'Search team' });
    for (const texto of ['for the', 'polvo']) {
      await busca.fill(texto);
      await expect(page.locator('.lg-time')).toHaveCount(1);
    }
    // renomeado durante a busca: não some dela
    await busca.fill('for the');
    await lapis('For The Win').click();
    await campo.fill('ARARAS fc');
    await campo.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('.lg-topo [role="alert"]')).toBeVisible();
    await expect(campo).toBeFocused();
    await campo.fill('Outro Nome');
    await campo.press('Enter');
    await expect(time(page, 'Outro Nome').getByRole('status')).toContainText('Name saved');
    await lapis('Outro Nome').click();
    await campo.fill('For The Win');
    await campo.press('Enter');
    await expect(time(page, 'For The Win')).toBeVisible();
    await semSobraNaLargura(page);

    // a outra pessoa vê sem recarregar, e a busca dela acha pelos dois nomes
    for (const tela of ['Maps', 'VODs']) await ana.getByRole('navigation').getByRole('link', { name: tela, exact: true }).first().click();
    await expect(ana.getByText('For The Win').filter({ visible: true }).first()).toBeVisible();
    // as listas de escolher, abertas: o nome novo, achado pelos dois
    if (!celular()) {
      await ana.goto('/maps');
      await ana.locator('.escolha-bt', { hasText: 'All Opponents' }).filter({ visible: true }).click();
      for (const texto of ['', 'for the', 'polvo']) {
        await ana.locator('.adv').getByRole('searchbox').fill(texto);
        await expect(ana.locator('.adv').getByText('For The Win', { exact: true }).first()).toBeVisible();
        await expect(ana.locator('.adv').getByText('Polvo Gaming')).toHaveCount(0);
      }
      expect(await ana.locator('.adv .cx-nome').allInnerTexts()).toEqual(['For The Win']);
      await ana.goto('/vods');
      await ana.locator('.ct-adv > button').click();
      await expect(ana.locator('.col-lista').getByText('For The Win', { exact: true })).toBeVisible();
      await expect(ana.locator('.col-lista').getByText('Polvo Gaming')).toHaveCount(0);
    }
    // a logo de um time da liga, no alto da VODs
    const chefe = await comoChefe();
    await chefe.pedir('/api/admin/times/m80/nome', { nome: 'Oitenta' });
    await ana.goto('/vods');
    await expect(ana.getByRole('button', { name: 'Oitenta', exact: true })).toHaveCount(1);
    await expect(ana.getByRole('button', { name: 'M80', exact: true })).toHaveCount(0);
    await chefe.pedir('/api/admin/times/m80/nome/tirar', {});

    const TIME = 'adv=1&nome=Polvo%20Gaming';
    /** As telas, e se com o filtro do time o nome tem que estar escrito nelas. */
    const nasTelas = [
      ...['/', '/maps', '/maps/all', '/strats', '/players', '/vods', '/rounds', '/goals'].map((c) => [c, false]),
      ...[`/maps?${TIME}`, `/maps?${TIME}&mapa=Bank`, `/strats?${TIME}`, `/players?${TIME}`, `/players?${TIME}&jogador=Zebrinha`, '/vods?vadv=polvo%20gaming', `/rounds?${TIME}`].map((c) => [c, true]),
      ...['tracker', 'rounds', 'eventos'].map((aba) => [`/rounds/table?${TIME}&aba=${aba}`, true]),
    ];
    for (const [caminho, tem] of nasTelas) {
      await ana.goto(caminho);
      await ana.locator('#conteudo h1').first().waitFor({ state: 'attached' });
      await expect(ana.locator('.carregando')).toHaveCount(0);
      const [cru, novo] = await ana.evaluate(() => {
        const nos = [...document.body.querySelectorAll('*')].flatMap((e) => ['title', 'aria-label', 'alt', 'placeholder'].map((a) => e.getAttribute(a) ?? ''));
        const textos = [document.title, ...document.body.innerText.split('\n'), ...nos];
        // (o texto de um evento da agenda é o que alguém escreveu no Google Agenda: fica como está)
        return [textos.filter((x) => x.includes('Polvo Gaming') && x !== 'Scrim vs Polvo Gaming'), textos.some((x) => x.includes('For The Win'))];
      });
      expect(cru, caminho).toEqual([]);
      if (tem) expect(novo, caminho).toBe(true);
    }
    // um round aberto
    await ana.goto(`/rounds?${TIME}`);
    await ana.locator('a[href^="/rounds/round"]').first().click();
    await expect(ana.locator('#conteudo')).toContainText('vs For The Win');
    await expect(ana.locator('#conteudo')).not.toContainText('Polvo Gaming');
    await ana.goto('/vods?vadv=polvo%20gaming');
    await expect(ana.getByText('For The Win').filter({ visible: true }).first()).toBeVisible();
    await ana.reload();
    await expect(ana.getByText('For The Win').filter({ visible: true }).first()).toBeVisible();
    await expect(ana.getByText('Polvo Gaming')).toHaveCount(0);
    expect(new URL(ana.url()).searchParams.get('vadv')).toBe('polvo gaming');
    await ana.goto('/people');
    await expect(ana.locator('.lg-lapis')).toHaveCount(0);
    await ana.context().close();

    await busca.fill('');
    await time(page, 'For The Win').getByRole('button', { name: 'Restore the sheet name: Polvo Gaming' }).click();
    await expect(time(page, 'Polvo Gaming')).toBeVisible();
    await expect(page.locator('.lg-original')).toHaveCount(0);
    // só a recusa da colisão, que é de propósito
    expect(erros).toEqual(Array(2).fill(expect.stringContaining('status of 409')));
  });

  test('passar a logo para um time que já tem nome exibido pergunta qual fica', async ({ page }) => {
    const chefe = await limpar();
    await chefe.pedir('/api/admin/times', { nome: 'Tucanos' });
    await chefe.pedir('/api/admin/times/tucanos/nome', { nome: 'Tucanos Azuis' });
    await chefe.pedir('/api/admin/times/capivaras/nome', { nome: 'Capivaras Reais' });
    // como se a planilha tivesse tido os Tucanos e não tivesse mais: só esses oferecem passar
    await page.route('**/api/admin/times', async (r) => {
      const { times } = await chefe.pedir('/api/admin/times');
      await r.fulfill({ json: { times: times.map((t) => ({ ...t, adicionado: false })) } });
    });
    await entrar(page, 'chefe', '/people');
    const fora = time(page, 'Tucanos Azuis');
    await expect(fora).toContainText('Sheet: Tucanos');
    const pedirParaPassar = async () => {
      await fora.getByRole('combobox').selectOption({ label: 'Capivaras Reais' });
      await fora.getByRole('button', { name: 'Move Name' }).click();
      await expect(janela(page)).toContainText('Capivaras already has a displayed name: Capivaras Reais');
    };
    await pedirParaPassar();
    await janela(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(time(page, 'Capivaras Reais')).toBeVisible();
    await expect(fora).toBeVisible();
    await pedirParaPassar();
    await janela(page).getByRole('checkbox', { name: 'Replace Capivaras Reais with Tucanos Azuis' }).click();
    await janela(page).getByRole('button', { name: 'Move Name' }).click();
    await expect(time(page, 'Tucanos Azuis')).toContainText('Sheet: Capivaras');
    await expect(time(page, 'Capivaras Reais')).toHaveCount(0);
  });
});
