/**
 * O card de um scrim, na busca de VODs: o olho só do administrador, o que o card mostra, fechar, copiar a imagem e o que acontece quando o
 * navegador não deixa copiar ou uma imagem não chega. Gente, times e treinos inventados.
 */
const { readFileSync } = require('node:fs');
const { test, expect } = require('playwright/test');
const { inventar } = require('../ferramentas/inventar.ts');
const { comoChefe, SENHA } = require('./servidor.cjs');

const usuario = (nome) => `${nome}.${test.info().project.name}.${test.info().retry}`;
/** No celular os bans de um time ficam embaixo dos do outro, e a imagem é mais estreita. */
const largura = () => (test.info().project.name === 'celular' ? 1120 : 1520);

async function abrirVods(page, login = 'chefe') {
  await page.goto('/vods');
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.locator('form button[type="submit"]').click();
  await page.locator('.vod').first().waitFor();
}
const linha = (page, n) => page.locator('.vod-lista > li').nth(n);
const card = (page) => page.locator('dialog.card-janela[open]');
async function abrirCard(page, n = 0) {
  await linha(page, n).locator('.vod-olho').click();
  await expect(card(page).locator('.card-figura img')).toBeVisible();
}
const copiar = (page) => card(page).getByRole('button', { name: 'Copy Image' }).click();
const daTela = async (page) => Buffer.from((await card(page).locator('.card-figura img').getAttribute('src')).split(',')[1], 'base64');

/** O tamanho escrito no PNG, depois de conferir que é um. */
function medidas(png) {
  expect(png.subarray(0, 8).toString('latin1')).toBe('\x89PNG\r\n\x1a\n');
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

/** O lado do nosso time no round 1 do scrim da linha `n`, direto da planilha inventada (a mesma de ferramentas/popular.ts, fora as datas). */
function ladoDoRound1(n) {
  const { mapas, rounds } = inventar({ mapas: 90, folga: 2, estranhezas: true }).tabelas;
  const ler = ({ linhas }, i) => Object.fromEntries(linhas[0].map((titulo, c) => [titulo.trim().replace(/\s+/g, ' '), linhas[i][c]]));
  const { DAY, TEAM, MAP } = ler(mapas, n + 1);
  const primeiro = rounds.linhas.map((_, i) => ler(rounds, i)).find((r) => r.Date === DAY && r['Team Name'] === TEAM && r.Map === MAP && r['Round Number'] === '1');
  return primeiro.Side === 'Attack' ? 'ATK' : 'DEF';
}

/**
 * O que a linha da tabela diz, arrumado como o card deve mostrar: o ataque do adversário é a nossa metade de defesa, e a metade em que o time
 * começou vem antes. `comecou` é o nosso lado no 1º tempo; vaga sem ban não aparece.
 */
async function esperado(page, n, comecou) {
  const de = (classe) => linha(page, n).locator(classe).first().textContent();
  const placar = async (classe) => (await linha(page, n).locator(`${classe} .plc`).textContent()).split('\u2013').map(Number);
  const [atk, def] = [await placar('.vod-atk'), await placar('.vod-def')];
  const bans = (await linha(page, n).locator('.vod-bans .so-leitor').allTextContents()).map((x) => x.split(': ')[1].split(', ').filter((b) => b !== 'No ban').join(', ') || '-');
  const [W, L, D] = ['Win', 'Loss', 'Draw'];
  const [nos, eles] = [atk[0] + def[0], atk[1] + def[1]];
  const time = (lado, nome, total, resultado, a, d, bansA, bansD) => {
    const metades = [`Attack: ${a}. Bans: ${bansA}`, `Defense: ${d}. Bans: ${bansD}`];
    return [`${nome}: ${total} (${resultado}). Started ${lado}`, ...(lado === 'ATK' ? metades : metades.reverse())];
  };
  return {
    mapa: await de('.vod-nome'),
    times: [
      time(comecou, '100 Thieves', nos, nos > eles ? W : nos < eles ? L : D, atk[0], def[0], bans[0], bans[2]),
      time(comecou === 'ATK' ? 'DEF' : 'ATK', await de('.vod-adv'), eles, eles > nos ? W : eles < nos ? L : D, def[1], atk[1], bans[3], bans[1]),
    ],
  };
}

test('o olho abre o card com o que a linha tem, e Esc, o X e um toque fora fecham', async ({ page }) => {
  const erros = [];
  page.on('console', (m) => m.type() === 'error' && !/status of 40[13]/.test(m.text()) && erros.push(m.text()));
  page.on('pageerror', (e) => erros.push(e.message));
  await abrirVods(page);
  await expect(page.locator('.vod-olho')).toHaveCount(await page.locator('.vod').count());

  // uma vitória, um empate e uma derrota, começando dos dois lados, com vaga sem ban e ban que ninguém viu
  const comecos = new Set();
  for (const n of [0, 1, 2, 3, 5]) {
    const comecou = ladoDoRound1(n);
    comecos.add(comecou);
    const { mapa, times } = await esperado(page, n, comecou);
    await abrirCard(page, n);
    await expect(card(page).locator('figcaption p')).toHaveText([/^[A-Z][a-z]+ \d{1,2}, \d{4}$/, mapa]);
    expect(await card(page).locator('figcaption ul').evaluateAll((x) => x.map((ul) => [...ul.children].map((li) => li.textContent)))).toEqual(times);
    await page.keyboard.press('Escape');
    await expect(card(page)).toHaveCount(0);
    await expect(linha(page, n).locator('.vod-olho')).toBeFocused();
  }
  expect([...comecos].sort()).toEqual(['ATK', 'DEF']);

  // dentro da janela não fecha; no X e fora dela, sim
  await abrirCard(page);
  const caixa = await card(page).boundingBox();
  await page.mouse.click(caixa.x + 4, caixa.y + caixa.height / 2);
  await card(page).locator('.card-figura img').click();
  await expect(card(page)).toBeVisible();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect(card(page)).toHaveCount(0);
  await abrirCard(page);
  await page.mouse.click(5, 5);
  await expect(card(page)).toHaveCount(0);
  // a busca continua onde estava: o olho não é o link da linha
  await expect(page).toHaveURL(/\/vods$/);
  expect(erros).toEqual([]);
});

test('o card e a tabela com o olho cabem em toda largura, nos dois temas e nas duas línguas', async ({ page }) => {
  await abrirVods(page);
  const larguras = test.info().project.name === 'celular' ? [320, 360, 390, 430] : [900, 1024, 1279, 1280, 1366, 1440, 1920];
  for (const width of larguras) {
    await page.setViewportSize({ width, height: 740 });
    const fora = await page.evaluate(() => {
      const cartao = document.querySelector('.g-vods').getBoundingClientRect();
      const olho = document.querySelector('.vod-olho').getBoundingClientRect();
      const video = document.querySelector('.vod-ver').getBoundingClientRect();
      return { pagina: document.documentElement.scrollWidth - window.innerWidth, olho: olho.right > cartao.right, junto: olho.left >= video.right && olho.left - video.right <= 12, cortados: [...document.querySelectorAll('.vod-abre strong')].filter((x) => x.scrollWidth > x.clientWidth).map((x) => x.textContent) };
    });
    expect(fora, `${width}`).toEqual({ pagina: 0, olho: false, junto: true, cortados: [] });
    await abrirCard(page);
    const dentro = await card(page).evaluate((d) => {
      const [j, i] = [d.getBoundingClientRect(), d.querySelector('img').getBoundingClientRect()];
      return j.left >= 0 && j.right <= window.innerWidth && j.top >= 0 && j.bottom <= window.innerHeight && i.left >= j.left && i.right <= j.right && d.scrollWidth <= d.clientWidth;
    });
    expect(dentro, `${width}`).toBe(true);
    await page.keyboard.press('Escape');
  }

  // o card é escuro também no tema claro: a mesma imagem, ponto por ponto
  await abrirCard(page);
  const claro = await daTela(page);
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('tema', 'escuro'));
  await page.reload();
  await abrirCard(page);
  expect((await daTela(page)).equals(claro)).toBe(true);

  await page.evaluate(() => localStorage.setItem('lingua', 'pt'));
  await page.reload();
  await expect(linha(page, 0).locator('.vod-olho')).toHaveAttribute('title', 'Ver Card');
  await abrirCard(page);
  await expect(card(page).getByRole('button', { name: 'Copiar Imagem' })).toBeVisible();
  await expect(card(page).locator('figcaption p').first()).toHaveText(/^\d{1,2} de [a-zç]+ de \d{4}$/);
  await expect(card(page).locator('figcaption li').nth(1)).toHaveText(/^(Ataque|Defesa): /);
});

test('Copy Image põe o PNG do card na área de transferência', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await abrirVods(page);
  await abrirCard(page);
  await copiar(page);
  await expect(card(page).getByRole('button', { name: 'Copied!' })).toBeVisible();
  await expect(card(page).getByRole('status')).toHaveText('Copied!');
  /** Os pontos de uma imagem: o tamanho, os cantos (o fundo vai até a beirada) e uma soma de todos. */
  const pontos = (daqui) =>
    page.evaluate(async (endereco) => {
      const [item] = endereco ? [] : await navigator.clipboard.read();
      const foto = await createImageBitmap(endereco ? await (async () => { const i = new Image(); i.src = endereco; await i.decode(); return i; })() : await item.getType('image/png'));
      const c = new OffscreenCanvas(foto.width, foto.height).getContext('2d');
      c.drawImage(foto, 0, 0);
      const { data } = c.getImageData(0, 0, foto.width, foto.height);
      const ponto = (x, y) => [...data.slice((y * foto.width + x) * 4, (y * foto.width + x) * 4 + 4)];
      return { tamanho: [foto.width, foto.height], cantos: [ponto(0, 0), ponto(foto.width - 1, foto.height - 1)], soma: data.reduce((s, v) => (s * 31 + v) % 1000000007, 7), cores: new Set(new Uint32Array(data.buffer)).size };
    }, daqui);
  const copiada = await pontos(null);
  expect(copiada).toEqual(await pontos(await card(page).locator('.card-figura img').getAttribute('src')));
  expect(copiada.tamanho).toEqual(medidas(await daTela(page)));
  expect(copiada.tamanho[0]).toBe(largura());
  expect(copiada.cantos).toEqual([[23, 28, 45, 255], [23, 28, 45, 255]]);
  expect(copiada.cores).toBeGreaterThan(200);
  // o aviso some sozinho, e dá para copiar de novo
  await expect(card(page).getByRole('button', { name: 'Copy Image' })).toBeEnabled();
});

for (const [caso, estragar] of [
  ['o navegador recusa a cópia', () => { navigator.clipboard.write = () => Promise.reject(new DOMException('não', 'NotAllowedError')); }],
  ['o navegador não copia imagem', () => { delete window.ClipboardItem; }],
]) {
  test(`${caso}: o PNG é baixado, com aviso`, async ({ page }) => {
    await abrirVods(page);
    await page.evaluate(estragar);
    await abrirCard(page);
    const [arquivo] = await Promise.all([page.waitForEvent('download'), copiar(page)]);
    expect(arquivo.suggestedFilename()).toMatch(/^scrim-\d{4}-\d{2}-\d{2}\.png$/);
    const png = readFileSync(await arquivo.path());
    expect(medidas(png)[0]).toBe(largura());
    expect(png.equals(await daTela(page))).toBe(true);
    await expect(card(page).getByRole('status')).toHaveText('Copy blocked. Image downloaded.');
    await expect(card(page).getByRole('button', { name: 'Copy Image' })).toBeEnabled();
  });
}

test('sem as logos o card sai com letras no lugar, e se a imagem falhar o site diz', async ({ page }) => {
  await abrirVods(page);
  await abrirCard(page);
  const inteira = await daTela(page);
  await page.keyboard.press('Escape');
  // uma pasta de cada vez: a logo de cada uma tem que estar na imagem inteira
  for (const pasta of ['marca', 'times', 'operadores']) {
    await page.route(`**/${pasta}/**`, (rota) => rota.abort());
    await page.reload();
    await abrirCard(page);
    const sem = await daTela(page);
    expect(medidas(sem), pasta).toEqual(medidas(inteira));
    expect(sem.equals(inteira), pasta).toBe(false);
    await page.keyboard.press('Escape');
    await page.unroute(`**/${pasta}/**`);
  }

  await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (pronto) => pronto(null); });
  await linha(page, 0).locator('.vod-olho').click();
  await expect(card(page).getByRole('status')).toHaveText('Image not created.');
  await copiar(page);
  await expect(card(page).getByRole('status')).toHaveText('Image not created.');
});

test('o adversário aparece com o nome trocado em People, também o comprido', async ({ page }) => {
  const chefe = await comoChefe();
  try {
    await chefe.pedir('/api/admin/times/polvogaming/nome', { nome: 'Associação Dos Tucanos Azuis Do Cerrado' });
    await abrirVods(page);
    await abrirCard(page);
    await expect(card(page).locator('figcaption li').nth(3)).toHaveText(/^Associação Dos Tucanos Azuis Do Cerrado: \d/);
    await expect(card(page)).not.toContainText('Polvo');
  } finally {
    await chefe.pedir('/api/admin/times/polvogaming/nome/tirar', {});
  }
});

test('Player, Staff e o administrador em View As não têm o olho', async ({ page, browser }) => {
  const chefe = await comoChefe();
  for (const papel of ['player', 'staff']) {
    const contexto = await browser.newContext(test.info().project.use);
    const outra = await contexto.newPage();
    await abrirVods(outra, await chefe.criar(usuario(`card-${papel}`), papel));
    await expect(outra.locator('.vod-olho')).toHaveCount(0);
    await expect(outra.locator('.com-olho')).toHaveCount(0);
    await contexto.close();
  }
  await abrirVods(page);
  for (const papel of ['Player', 'Staff']) {
    await page.getByRole('button', { name: /^View As: / }).click();
    await page.locator('.vc-menu').getByRole('button', { name: papel, exact: true }).click();
    await expect(page.getByRole('button', { name: `View As: ${papel}`, exact: true })).toBeVisible();
    await page.locator('.vod').first().waitFor();
    await expect(page.locator('.vod-olho')).toHaveCount(0);
  }
  await page.getByRole('button', { name: /^View As: / }).click();
  await page.locator('.vc-menu').getByRole('button', { name: 'Administrator', exact: true }).click();
  await expect(page.locator('.vod-olho').first()).toBeVisible();
});
