/**
 * O caminho inteiro no navegador, no computador e no celular, com o site montado e as regras de segurança de verdade:
 * pedir acesso, esperar, o administrador aceita, a primeira tela, filtrar, o endereço guardar o filtro, trocar EN/PT e claro/escuro, o
 * administrador ver como Staff ou Player, sair; e a pessoa removida cair sozinha. Gente e treinos inventados (ferramentas/popular.ts).
 */
const { test, expect } = require('playwright/test');
const { pdf } = require('../ferramentas/goals.ts');
const { comoChefe, SENHA, SITE } = require('./servidor.cjs');

/** Erros do navegador (inclusive bloqueios das regras de segurança). O "sem sessão" antes de entrar é esperado. */
function vigiar(page) {
  const erros = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of 40[13]/.test(m.text())) erros.push(m.text());
  });
  page.on('pageerror', (e) => erros.push(e.message));
  return erros;
}

const celular = () => test.info().project.name === 'celular';
/** Um usuário novo por teste e por tamanho de tela: o banco é um só para a rodada. */
const usuario = (nome) => `${nome}.${test.info().project.name}.${test.info().retry}`;

/** Na linha dos VODs, o nome do mapa que aparece: no celular ele abre os bans; no computador leva aos rounds. */
const nomeDoMapa = () => (celular() ? '.vod-abre strong' : '.vod-nome');

const semSobraNaLargura = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

/** Antes de entrar, o site não mostra de que time é: nem no texto, nem na logo, nem na aba do navegador. */
async function semOTime(page) {
  expect(await page.locator('body').innerText()).not.toMatch(/100\s*(T\b|Thieves)/i);
  expect(await page.title()).not.toMatch(/100|Thieves/i);
  await expect(page.locator('img[src*="/marca/"], link[href*="/marca/"]')).toHaveCount(0);
}

async function pedirAcesso(page, login, papel = 'Player') {
  await page.getByRole('radio', { name: 'Request Access' }).check();
  await page.locator('input[name="nome"]').fill('Ivo Inventado');
  await page.getByRole('radiogroup', { name: 'Role' }).getByRole('radio', { name: papel }).check();
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.getByRole('button', { name: 'Send Request' }).click();
}

async function entrar(page, login) {
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.locator('form button[type="submit"]').click();
}

/** Marca ou desmarca tiers no computador (fila de cima) ou no celular (folha de baixo): são caixinhas, e o balão fica aberto. */
async function escolherTiers(page, ...tiers) {
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  const onde = page.locator(celular() ? '.folha' : '.f-pc');
  await onde.getByRole('button', { name: /^Opponent Tier: / }).click();
  for (const n of tiers) await onde.getByRole('checkbox', { name: `Tier ${n}` }).click();
  if (celular()) await page.getByRole('button', { name: 'Show Results' }).click();
  else await page.keyboard.press('Escape');
}
const botaoDoTier = (page, texto) => page.locator(celular() ? '.folha' : '.f-pc').locator(`button[aria-label="Opponent Tier: ${texto}"]`);

/** Os filtros da lista de VODs: no computador cada título abre o dele; no celular, uma folha com todas as colunas. */
async function abrirColuna(page, coluna) {
  if (!celular()) return page.locator('.vod-topo').getByRole('button', { name: new RegExp(`^${coluna}`) }).click();
  await page.getByRole('button', { name: /^Filter And Sort/ }).click();
  return page.locator('dialog[open] .folha-coluna', { hasText: coluna }).click();
}
const fecharColuna = (page) => (celular() ? page.getByRole('button', { name: /^Show \d+ Scrim/ }).click() : page.keyboard.press('Escape'));

/** "01/05/31" -> "2031-01-05". */
const emISO = (dia) => `20${dia.slice(6)}-${dia.slice(0, 2)}-${dia.slice(3, 5)}`;

/** O filtro de mapas aberto: na página, ou na folha do celular. */
async function abrirMapas(page) {
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  const onde = page.locator(celular() ? 'dialog[open]' : '.f-pc');
  await onde.getByRole('button', { name: /^Maps:/ }).click();
  return onde.locator('.mapas-lista');
}

/** Fecha o que `abrirMapas` abriu. */
const fecharMapas = (page) => (celular() ? page.getByRole('button', { name: 'Show Results' }).click() : page.keyboard.press('Escape'));

/** Marca (ou desmarca) mapas no filtro de mapas. */
async function marcarMapas(page, ...nomes) {
  const lista = await abrirMapas(page);
  for (const nome of nomes) await lista.getByRole('checkbox', { name: nome, exact: true }).click();
  await fecharMapas(page);
}

/** Escolhe um adversário pela busca e devolve o nome. */
async function escolherAdversario(page) {
  const onde = page.locator(celular() ? '.folha' : '.f-pc');
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  await onde.getByRole('button', { name: /^Opponent:/ }).click();
  const nome = (await onde.locator('.adv-listas ul').last().locator('.cx-nome').first().textContent()).trim();
  await onde.getByRole('searchbox', { name: 'Search opponent' }).fill(nome.slice(0, 4));
  await onde.locator('.adv-listas').getByRole('checkbox', { name: nome, exact: true }).check();
  if (celular()) await page.getByRole('button', { name: 'Show Results' }).click();
  else await page.keyboard.press('Escape');
  return nome;
}

/** Pede de dentro da página, com o cookie dela (o pedido do Playwright iria sem ele). */
const situacaoDe = (page, caminho) => page.evaluate((c) => fetch(c).then((r) => r.status), caminho);

/** Vitórias, empates e derrotas de Maps, com os filtros que estiverem ligados: "40 19 20". */
const contagemDeScrims = async (page) => {
  await page.locator('.m-wdl').waitFor();
  return (await page.locator('.m-wdl .m-res b').allTextContents()).join(' ');
};
const somaDosScrims = (texto) => texto.split(' ').reduce((s, x) => s + (parseInt(x, 10) || 0), 0);

test('pedir acesso, esperar, ser aceito, ver a primeira tela, filtrar e trocar a língua', async ({ page }) => {
  const erros = vigiar(page);
  const pedidosDeDados = [];
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/dados')) pedidosDeDados.push(r.url());
  });
  const login = usuario('novo');

  // inglês é o padrão mesmo com o navegador em português
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Rainbow Six Stats' })).toBeVisible();
  await expect(page.locator('.en-logo')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Language' })).toBeVisible();
  await semSobraNaLargura(page);
  await semOTime(page);

  await pedirAcesso(page, login);
  await expect(page.getByRole('heading', { name: 'Account Waiting For Approval' })).toBeVisible();
  await semOTime(page);
  // antes de ser aceito, nada do time é pedido nem mostrado
  expect(pedidosDeDados).toEqual([]);

  // o administrador aceita e a página entra sozinha (olha a cada 15 s)
  await (await comoChefe()).aceitar(login);
  await expect(page.locator('.g-home')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  await expect(page.locator('.hm-cartoes .kpi.mapas')).toBeInViewport({ ratio: 1 });
  // do lado de dentro, a logo e o nome
  await expect(page.locator('.topo .marca')).toBeVisible();
  await expect(page).toHaveTitle('Home · 100 Thieves R6 Stats');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/marca/icone.png');
  for (const titulo of ['Map Winrate', 'OPK Conversion', 'Attack Winrate', 'Defense Winrate', 'Winrate Over Time', 'Strats To Work On', 'Maps To Work On', 'Goals', 'Schedule']) {
    await expect(page.getByRole('heading', { name: titulo }).first()).toBeAttached();
  }
  // a busca de VODs tem a tela dela
  await expect(page.locator('.g-vods')).toHaveCount(0);
  await semSobraNaLargura(page);

  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await menu.getByRole('link', { name: 'Maps', exact: true }).click();
  const tudo = await contagemDeScrims(page);

  // o filtro vai para o endereço e continua depois de recarregar
  await escolherTiers(page, 1);
  await expect(page).toHaveURL(/[?&]tiers=1(&|$)/);
  await expect.poll(() => contagemDeScrims(page)).not.toBe(tudo);
  const comTier = await contagemDeScrims(page);
  await page.reload();
  await expect.poll(() => contagemDeScrims(page)).toBe(comTier);
  await expect(botaoDoTier(page, 'Tier 1')).toHaveCount(1);

  // mais de um tier ao mesmo tempo: o 1 e o 2 juntos têm mais scrims que o 1; desmarcados, voltam todos
  await escolherTiers(page, 2);
  await expect(page).toHaveURL(/[?&]tiers=12(&|$)/);
  await expect(botaoDoTier(page, 'Tiers 1, 2')).toHaveCount(1);
  await expect.poll(async () => somaDosScrims(await contagemDeScrims(page))).toBeGreaterThan(somaDosScrims(comTier));
  await escolherTiers(page, 1, 2);
  await expect(page).not.toHaveURL(/tiers=/);
  await expect(botaoDoTier(page, 'All Tiers')).toHaveCount(1);
  await expect.poll(() => contagemDeScrims(page)).toBe(tudo);

  const nome = await escolherAdversario(page);
  await expect(page).toHaveURL(new RegExp(`[?&]adv=1(&|$)`));
  expect(new URL(page.url()).searchParams.get('nome')).toBe(nome);

  // o filtro acompanha a pessoa de tela em tela. A busca de VODs tem os das colunas: guarda o de lá sem usar
  await menu.getByRole('link', { name: 'VODs', exact: true }).click();
  await expect(page).toHaveURL(/\/vods\?.*adv=1/);
  await expect(page.locator('.vod .vod-adv').first()).toBeVisible();
  expect(new Set(await page.locator('.vod .vod-adv').allTextContents()).size).toBeGreaterThan(1);
  await menu.getByRole('link', { name: 'Maps', exact: true }).click();
  await expect(page).toHaveURL(/\/maps\/all\?.*adv=1/);

  // EN | BR à vista, e a escolha fica no aparelho
  await page.getByRole('button', { name: 'BR', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mapas' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Mapas' })).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Maps' })).toBeVisible();

  // um link com filtros abre com os mesmos filtros
  await page.goto('/maps/all?tiers=2&p=30');
  await expect(botaoDoTier(page, 'Tier 2')).toHaveCount(1);
  await expect(page.locator(celular() ? '.folha' : '.f-pc').getByLabel('Period')).toHaveValue('30');

  // sair: volta para a entrada e o servidor não entrega mais nada
  await page.locator('.conta').click();
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  expect(await situacaoDe(page, '/api/dados')).toBe(401);
  expect(erros).toEqual([]);
});

test('as sete telas do menu e a tela de todos os mapas', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();

  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await expect(menu).toBeVisible();
  // os números vêm antes das listas, e as duas listas ficam lado a lado
  await expect(menu.getByRole('link')).toHaveText(['Home', 'Maps', 'Strats', 'Players', 'VODs', 'Rounds', 'Goals']);
  for (const name of ['Maps', 'Strats', 'Players', 'VODs', 'Rounds', 'Goals', 'Home']) {
    await menu.getByRole('link', { name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
    await semSobraNaLargura(page);
  }

  // Maps: últimos 5 e tendência; os números dos jogadores ficam em Players
  await page.goto('/maps');
  await expect(page).toHaveURL(/\/maps\/all$/);
  await expect(page.locator('.m-ult li').filter({ visible: true })).toHaveCount(5);
  for (const titulo of ['OPK Conversion', 'Maps By Winrate', 'Round Winrate By Week']) await expect(page.getByRole('heading', { name: titulo }).first()).toBeAttached();
  await expect(page.getByRole('heading', { name: 'Players' })).toHaveCount(0);
  await semSobraNaLargura(page);

  // o winrate com OPK e com OPD: as duas caixas embaixo dos três números, e a lista dos mapas embaixo delas (pedido do analista)
  const caixasDoDuelo = async () => {
    await expect(page.locator('.du-bloco h2')).toHaveText([/^Winrate With.OPK/, /^Winrate With.OPD/]);
    for (const lados of await page.locator('.du-bloco ul').all()) await expect(lados.locator('li')).toHaveText([/^ATK\s*\d+%\s*\d+ \/ \d+$/, /^DEF\s*\d+%\s*\d+ \/ \d+$/]);
    const [numeros, opk, opd, lista] = await Promise.all(['.g-kpis', '.du-bloco.opk', '.du-bloco.opd', '.g-rank'].map((c) => page.locator(c).boundingBox()));
    expect(opk.y).toBeGreaterThan(numeros.y + numeros.height);
    expect([Math.round(opk.y), Math.round(opk.height)]).toEqual([Math.round(opd.y), Math.round(opd.height)]);
    expect([Math.round(opk.x), Math.round(opd.x + opd.width)]).toEqual([Math.round(numeros.x), Math.round(numeros.x + numeros.width)]);
    expect(lista.y).toBeGreaterThan(opk.y + opk.height);
    return Promise.all((await page.locator('.du-topo p').all()).map(async (e) => ({ pct: parseFloat(await e.locator('b').textContent()), par: (await e.locator('.par').textContent()).match(/\d+/g).map(Number) })));
  };
  const deTodos = await caixasDoDuelo();
  // a soma das linhas da lista dá as caixas
  const naLista = async (nome) => Promise.all(['comOpk', 'comOpd'].map(async (q) => {
    const celulas = page.locator('.g-rank li').filter({ hasText: nome ?? /./ }).locator(`.o-${q}`);
    const pares = (await celulas.locator('.par').allTextContents()).map((x) => x.match(/\d+/g).map(Number));
    return { pct: parseFloat(await celulas.first().locator('b').textContent()), par: [0, 1].map((i) => pares.reduce((s, p) => s + p[i], 0)) };
  }));
  expect((await naLista()).map((x) => x.par)).toEqual(deTodos.map((x) => x.par));
  const doBank = await naLista('Bank');
  await semSobraNaLargura(page);

  // na tela de um mapa, as mesmas caixas só com os números dele, que são os da linha dele na lista
  await page.goto('/maps?mapa=Bank');
  const deUm = await caixasDoDuelo();
  expect(deUm.map((x) => x.par)).toEqual(doBank.map((x) => x.par));
  // o número grande tem uma casa a mais que o da lista
  deUm.forEach((x, i) => expect(Math.abs(x.pct - doBank[i].pct)).toBeLessThan(0.56));
  await expect(page.getByRole('heading', { name: 'Strats' })).toHaveCount(0);
  const vizinhos = await Promise.all(['.g-bans', '.g-perd'].map((c) => page.locator(c).boundingBox()));
  // no computador, os dois lado a lado, com a mesma altura; no celular, um embaixo do outro
  if (celular()) expect(vizinhos[1].y).toBeGreaterThan(vizinhos[0].y);
  else {
    expect(new Set(vizinhos.map((c) => `${Math.round(c.y)} ${Math.round(c.height)}`)).size).toBe(1);
    const titulos = await Promise.all(['.g-bans', '.g-perd'].map((c) => page.locator(`${c} h2`).first().boundingBox()));
    expect(Math.abs(titulos[0].y - titulos[1].y)).toBeLessThan(2);
  }
  await semSobraNaLargura(page);
  await page.goto('/maps/all');

  // o gráfico no tempo: por semana sem período; por dia nos últimos 30 dias e em datas de até 6 semanas
  const pontos = page.locator('.g-graf .ponto.atk');
  await expect(pontos.first()).toHaveAttribute('aria-label', /^Week of \d\d\/\d\d\/\d\d: Attack/);
  const dia = (n) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  for (const [filtro, titulo, dica] of [
    ['p=30', 'Round Winrate By Day', /^\d\d\/\d\d\/\d\d: Attack/],
    [`de=${dia(35)}&ate=${dia(1)}`, 'Round Winrate By Day', /^\d\d\/\d\d\/\d\d: Attack/],
    [`de=${dia(50)}&ate=${dia(1)}`, 'Round Winrate By Week', /^Week of/],
  ]) {
    await page.goto(`/maps/all?${filtro}`);
    await expect(page.getByRole('heading', { name: titulo })).toBeAttached();
    await expect(pontos.first()).toHaveAttribute('aria-label', dica);
  }

  // página de administrador não existe para quem não é
  await page.goto('/people');
  await expect(page.getByRole('heading', { name: 'Page Not Found' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('Home: sempre os últimos 30 dias, sem filtros; os números ao lado do gráfico e, embaixo, as strats e os mapas abaixo de 50%', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  const cartoes = page.locator('.hm-cartoes');
  await expect(cartoes.locator('h2')).toHaveText([/^Map Winrate/, /^OPK Conversion/, /^Attack Winrate/, /^Defense Winrate/]);
  await expect(page.locator('.cabeca-t p')).toContainText(/^Last 30 Days\s*\d\d\/\d\d\/\d\d to \d\d\/\d\d\/\d\d/);
  await expect(page.locator('.hm-tempo .graf-coluna').first()).toHaveAttribute('aria-label', /^\d\d\/\d\d\/\d\d/);
  await expect(page.locator('.f-pc, .bt-filtro, .filtros')).toHaveCount(0);
  // os goals e a agenda chegam depois, e a linha de baixo cresce com eles
  await expect(page.locator('.g-home .osso')).toHaveCount(0);

  // o desenho do analista. No celular o dia vem primeiro, e o gráfico por último
  const caixas = () => page.locator('.g-home section').evaluateAll((es) => es.map((e) => ({ id: e.id, ...e.getBoundingClientRect().toJSON() })));
  const lista = await caixas();
  expect(lista.map((x) => x.id)).toEqual(celular() ? ['schedule', 'goals', 'strats-to-work-on', 'maps-to-work-on', 'over-time'] : ['over-time', 'strats-to-work-on', 'maps-to-work-on', 'goals', 'schedule']);
  if (celular()) lista.slice(1).forEach((x, i) => expect(x.top).toBeGreaterThan(lista[i].bottom));
  else {
    for (const largura of [1920, 1440, 1366, 1024, 900]) {
      await page.setViewportSize({ width: largura, height: 900 });
      await semSobraNaLargura(page);
      const [tempo, strats, mapas, goals, agenda] = await caixas();
      const numeros = await cartoes.boundingBox();
      const pontas = (a) => [a.top ?? a.y, a.bottom ?? a.y + a.height].map(Math.round);
      expect(pontas(numeros), `${largura} px`).toEqual(pontas(tempo));
      expect(numeros.width).toBeLessThan(tempo.width);
      const dosQuatro = await cartoes.locator('.kpi').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().left)));
      expect(new Set(dosQuatro).size).toBe(1);
      expect(pontas(strats)).toEqual(pontas(mapas));
      expect(pontas(goals)).toEqual(pontas(agenda));
      // na tela larga, os quatro quadros de baixo na mesma linha; na menor, dois a dois
      if (largura >= 1400) expect(pontas(strats)).toEqual(pontas(goals));
      else expect(goals.top).toBeGreaterThan(strats.bottom);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  // as strats: ataque e defesa em listas separadas, a mais jogada primeiro, todas abaixo de 50%
  const tabelas = page.locator('.ht-strats');
  await expect(tabelas.locator('.lado-tag')).toHaveText(['Attack', 'Defense']);
  for (const tabela of await tabelas.all()) {
    const linhas = (await tabela.locator('tbody tr').all()).map((l) => l.locator('td').allTextContents());
    const numeros = (await Promise.all(linhas)).map(([vezes, pct]) => ({ vezes: Number(vezes), pct: parseFloat(pct) }));
    expect(numeros.length).toBeGreaterThan(0);
    for (const { vezes, pct } of numeros) expect(vezes >= 3 && pct < 50).toBe(true);
    numeros.slice(1).forEach((x, i) => expect(numeros[i].vezes > x.vezes || (numeros[i].vezes === x.vezes && numeros[i].pct <= x.pct)).toBe(true));
  }
  // cada mapa com o que está abaixo de 50%: o lado, os bombs dele, ou os dois
  const mapas = page.locator('.ht-mapas li');
  expect(await mapas.count()).toBeGreaterThan(0);
  for (const lado of await page.locator('.ht-lado').all()) {
    const bombs = (await lado.locator('.ht-bomb b').allTextContents()).map(parseFloat);
    for (const pct of bombs) expect(pct).toBeLessThan(50);
    if (!bombs.length) expect(parseFloat(await lado.locator('.lado-tag b').textContent())).toBeLessThan(50);
  }

  // o que estiver no endereço não muda nada aqui, e continua lá para as outras telas
  const conteudo = async () => [await cartoes.innerText(), await page.locator('.ht').allInnerTexts()];
  const semNada = await conteudo();
  await page.goto('/?p=7&tiers=1&mapa=Consulate');
  await expect(cartoes).toBeVisible();
  expect(await conteudo()).toEqual(semNada);
  await page.locator(celular() ? 'nav.barra' : 'header nav.menu').getByRole('link', { name: 'Rounds', exact: true }).click();
  await expect(page).toHaveURL(/\/rounds\?(?=.*p=7).*tiers=1/);

  // tocar numa strat abre ela em Strats, com os mesmos números; num mapa, a tela dele. Os dois com os 30 dias
  await page.goto('/');
  const strat = tabelas.first().locator('tbody tr').first();
  const [nome, vezes, pct] = [await strat.locator('b').first().textContent(), await strat.locator('td').first().textContent(), await strat.locator('td').last().textContent()];
  await strat.getByRole('link').click();
  await expect(page).toHaveURL(/\/strats\?.*p=30/);
  const aberta = page.locator('.tab-strats tbody tr').filter({ has: page.locator('[aria-expanded="true"]') }).first();
  await expect(aberta).toContainText(nome);
  await expect(aberta.locator('.c-vezes')).toHaveText(vezes);
  await expect(aberta).toContainText(pct);
  await page.goBack();
  const mapa = await mapas.first().locator('a > b').textContent();
  const doLado = await mapas.first().locator('.ht-lado .lado-tag').first().textContent();
  await mapas.first().getByRole('link').click();
  await expect(page).toHaveURL(/\/maps\?.*p=30/);
  await expect(page.locator('.g-mhero h2')).toHaveText(mapa);
  await expect(page.locator(`.g-numeros .kpi.${doLado.startsWith('Attack') ? 'atk' : 'def'}`)).toContainText(String(parseInt(doLado.match(/\d+/)[0], 10)));
  await page.goBack();
  await page.getByRole('link', { name: 'All Strats' }).click();
  await expect(page).toHaveURL(/\/strats\?p=30$/);
  await page.goBack();
  await page.getByRole('link', { name: 'All Maps' }).click();
  await expect(page).toHaveURL(/\/maps\/all\?p=30$/);
  expect(erros).toEqual([]);
});

test('achar um VOD pelo adversário, pelo mapa e pela data, e abrir o vídeo', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/vods');
  await entrar(page, 'ana');
  const lista = page.locator('.vod-lista > li');
  await expect(lista).toHaveCount(30);
  const total = await page.locator('.vod-quantos').textContent();
  await page.getByRole('button', { name: 'Show More' }).click();
  await expect(lista).toHaveCount(60);
  // no computador os títulos das colunas acompanham a lista
  if (!celular()) {
    await lista.nth(45).scrollIntoViewIfNeeded();
    await expect(page.locator('.vod-topo')).toBeInViewport({ ratio: 1 });
  }

  // o vídeo abre em outra aba, no começo do mapa
  const video = lista.locator('a.vod-ver').first();
  await expect(video).toHaveAttribute('href', /^https:\/\//);
  await expect(video).toHaveAttribute('target', '_blank');
  await expect(video).toHaveAttribute('rel', /noopener/);

  // vaga sem ban e ban que ninguém viu têm símbolo próprio, com o nome; no celular, dentro da linha aberta
  for (const [linha, titulo, quantos] of [[1, 'No ban', 1], [2, 'No ban', 3], [3, 'Unknown ban', 3]]) {
    const scrim = lista.nth(linha);
    if (celular()) {
      await scrim.locator('.vod-abre').click();
      await expect(scrim.locator('.bans-metade .operador').filter({ has: page.locator('.op-sinal') })).toHaveText(Array(quantos).fill(titulo));
      await scrim.locator('.vod-abre').click();
    } else {
      await expect(scrim.locator('.vod-bans .op-sinal').filter({ visible: true })).toHaveCount(quantos);
      await expect(scrim.locator(`.vod-bans .op-sinal[title="${titulo}"]`)).toHaveCount(quantos);
    }
  }
  expect((await lista.locator('.op-ic').allTextContents()).filter((x) => !/^[A-Z]{2}$/.test(x))).toEqual([]);

  // digitar o adversário corta a lista na hora e o texto vai para o endereço
  const campo = page.getByRole('searchbox', { name: 'Opponent, map or date' });
  const adversario = await lista.first().locator('.vod-adv').textContent();
  await campo.fill(adversario.toLowerCase());
  await expect(page.locator('.vod-quantos')).not.toHaveText(total);
  for (const nome of await lista.locator('.vod-adv').allTextContents()) expect(nome).toBe(adversario);
  await expect(page).toHaveURL(/[?&]q=/);

  // com o mapa junto, e depois de recarregar continua igual
  const mapa = await lista.first().locator(nomeDoMapa()).textContent();
  await abrirColuna(page, 'Map');
  await page.locator('.col-lista').getByRole('checkbox', { name: new RegExp(`^${mapa}\\b`) }).check();
  await fecharColuna(page);
  await expect(page).toHaveURL(/[?&]vmapa=/);
  for (const nome of await lista.locator(nomeDoMapa()).allTextContents()) expect(nome).toBe(mapa);
  const achados = await page.locator('.vod-quantos').textContent();
  await page.reload();
  await expect(page.locator('.vod-quantos')).toHaveText(achados);
  await expect(campo).toHaveValue(adversario.toLowerCase());

  // no computador a linha mostra tudo e não abre; no celular, tocar nela abre os bans e o atalho para os rounds
  if (celular()) {
    await lista.first().locator('.vod-abre').click();
    await expect(lista.first().locator('.bans-metade')).toHaveCount(2);
  } else {
    const primeira = lista.first();
    await expect(lista.locator('.vod-abre').filter({ visible: true })).toHaveCount(0);
    await expect(primeira.locator('.vod-bans').filter({ visible: true })).toHaveCount(4);
    await expect(primeira.locator('.vod-bans [title]').first()).toHaveAttribute('title', /^[A-Z]+$/);
    await expect(primeira.locator('.vod-bans .so-leitor').first()).toHaveText(/^100T Bans \(Attack\): [A-Za-z]/);
    // numa janela em que os bans não cabem, a linha volta a abrir; alargando com ela aberta, o que abriu some
    await page.setViewportSize({ width: 1279, height: 900 });
    await expect(primeira.locator('.vod-nome')).toBeHidden();
    await primeira.locator('.vod-abre').click();
    await expect(primeira.locator('.bans-metade').filter({ visible: true })).toHaveCount(2);
    await semSobraNaLargura(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(primeira.locator('.vod-mais')).toBeHidden();
    await expect(primeira.locator('.vod-nome')).toBeVisible();
    await semSobraNaLargura(page);
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await semSobraNaLargura(page);

  // pela data, e nada encontrado
  await page.locator('.vod-filtrados button', { hasText: mapa }).click();
  const dia = await lista.first().locator('.vod-dia').textContent();
  await campo.fill(dia);
  await expect(lista.first().locator('.vod-dia')).toHaveText(dia);
  await campo.fill('zzzz');
  await expect(page.getByText('No scrims found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.vod-quantos')).toHaveText(total);
  await expect(page).not.toHaveURL(/[?&]q=/);

  // e daí para os rounds daquele scrim: o mesmo mapa, dia e adversário
  const doPrimeiro = { mapa: await lista.first().locator(nomeDoMapa()).textContent(), sc: await lista.first().locator('.vod-adv').textContent() };
  const [mes, diaDoMes, ano] = (await lista.first().locator('.vod-dia').textContent()).split('/');
  if (celular()) {
    await lista.first().locator('.vod-abre').click();
    await page.getByRole('link', { name: 'Rounds of this scrim' }).first().click();
  } else {
    await page.getByRole('link', { name: `Rounds of ${doPrimeiro.mapa}, ${mes}/${diaDoMes}/${ano}`, exact: true }).first().click();
  }
  await expect(page.locator('.lista.rounds')).toBeVisible();
  const busca = new URL(page.url()).searchParams;
  expect({ mapa: busca.get('mapa'), sd: busca.get('sd'), sc: busca.get('sc') }).toEqual({ ...doPrimeiro, sd: `20${ano}-${mes}-${diaDoMes}` });
  // só os dele, na ordem em que foram jogados; tirando o scrim, a lista volta a começar pelos mais novos
  const numeros = async () => (await page.locator('.lista.rounds li .c-round').allTextContents()).map((x) => Number(x.slice(1)));
  const dele = await numeros();
  expect(dele[0]).toBe(1);
  expect(dele).toEqual(dele.map((_, i) => i + 1));
  const endereco = page.url();
  await page.goto('/rounds');
  await page.locator('.lista.rounds').waitFor();
  expect((await numeros())[0]).toBeGreaterThan(1);

  // no computador a linha inteira leva a eles: a data, o placar, uma logo de ban. O botão do vídeo continua sendo o do vídeo
  if (!celular()) {
    await page.goto('/vods');
    for (const lugar of ['.vod-dia', '.vod-adv', '.vod-atk', '.vod-bans .op-logo', '.vod-res']) {
      const { x, y, width, height } = await lista.first().locator(lugar).first().boundingBox();
      await page.mouse.click(x + width / 2, y + height / 2);
      await expect(page.locator('.lista.rounds'), lugar).toBeVisible();
      expect(page.url(), lugar).toBe(endereco);
      await page.goBack();
      await lista.first().waitFor();
    }
    const { x, y } = await video.boundingBox();
    expect(await page.evaluate(([a, b]) => document.elementFromPoint(a, b).closest('a').className, [x + 8, y + 8])).toBe('vod-ver');
  }
  expect(erros).toEqual([]);
});

/**
 * Um player de mentira no lugar do YouTube, nos dois endereços dele: conta ao site onde começou (o da conta, longe do segundo pedido, como o
 * YouTube que lembra onde a pessoa parou), escreve na tela os pedidos que recebeu e, se mandarem, se recusa a tocar ou não obedece aos
 * primeiros `surdo` pedidos de segundo. Ele toca um som de verdade
 * assim que abre: só conta que está tocando se o navegador deixou.
 */
async function playerDeMentira(context, recusa = () => false, surdo = 0, nemMudo = false) {
  const pedidos = [];
  // um segundo de silêncio, em WAV de 8 bits
  const som = Buffer.alloc(44 + 8000, 128);
  som.write('RIFF\0\0\0\0WAVEfmt ', 0, 'latin1');
  [[8036, 4], [16, 16], [8000, 24], [8000, 28], [8000, 40]].forEach(([n, onde]) => som.writeUInt32LE(n, onde));
  [[1, 20], [1, 22], [1, 32], [8, 34]].forEach(([n, onde]) => som.writeUInt16LE(n, onde));
  som.write('data', 36, 'latin1');
  await context.route(/^https:\/\/www\.youtube(-nocookie)?\.com\//, (rota) => {
    const url = new URL(rota.request().url());
    if (url.pathname.startsWith('/tocou-sozinho/')) {
      pedidos.at(-1).tocouSozinho = url.pathname.endsWith('/sim');
      return rota.fulfill({ status: 204 });
    }
    if (url.pathname === '/tocou-mudo') {
      pedidos.at(-1).tocouMudo = true;
      return rota.fulfill({ status: 204 });
    }
    if (!url.pathname.startsWith('/embed/')) return rota.fulfill({ contentType: 'text/html', body: 'YouTube' });
    const inicio = Number(url.searchParams.get('start'));
    const daConta = url.hostname === 'www.youtube.com';
    pedidos.push({ daConta, video: url.pathname.split('/').pop(), inicio, tocaSozinho: url.searchParams.get('autoplay') === '1', origem: url.searchParams.get('origin'), deOnde: rota.request().headers().referer });
    return rota.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><html><body style="background:#123;color:#fff"><p>comecou em <b id="onde"></b></p><p>levado a <b id="levado">-</b></p><p>tecla <b id="tecla">-</b></p><p>mandado <b id="mandado">-</b></p><script>
        // mudo, o navegador deixa um <video> começar sozinho, mas não um <audio>
        const som = document.createElement('video');
        som.src = 'data:audio/wav;base64,${som.toString('base64')}';
        som.loop = true;
        // o navegador que não deixa nada começar sem um clique, nem mudo
        let preso = ${nemMudo};
        const tocar = () => (preso ? Promise.reject(new Error('sem clique')) : som.play());
        const comecouSozinho = tocar().then(() => true, () => false);
        comecouSozinho.then((sim) => (new Image().src = '/tocou-sozinho/' + (sim ? 'sim' : 'nao')));
        let segundo = ${daConta ? 7399 : Math.max(0, inicio - 1.4)};
        const mostrar = () => (document.getElementById('onde').textContent = segundo);
        const dizer = (m) => parent.postMessage(JSON.stringify(m), '*');
        const contar = (info) => dizer({ event: 'infoDelivery', info });
        let chamados = 0;
        // como o de verdade: só avisa que o navegador segurou o som a quem já pediu para saber, e o primeiro aviso sai antes de o site pedir
        let ouvem = false;
        const barrado = () => ouvem && dizer({ event: 'onAutoplayBlocked' });
        addEventListener('keydown', (e) => (document.getElementById('tecla').textContent = e.key));
        addEventListener('message', (e) => {
          const m = JSON.parse(e.data);
          if (m.event === 'listening' && ++chamados === 2) {
            contar({ playerState: -1, currentTime: segundo });
            if (${recusa({ daConta })}) return dizer({ event: 'onError', info: 150 });
            contar({ muted: false });
            comecouSozinho.then((sim) => (sim ? contar({ playerState: 1 }) : barrado()));
            setInterval(() => contar({ currentTime: segundo }), 200);
          }
          if (m.func === 'seekTo') {
            document.getElementById('levado').textContent += ' ' + m.args[0];
            if (document.getElementById('levado').textContent.split(' ').length - 1 > ${surdo}) segundo = m.args[0];
            mostrar();
          }
          if (m.func === 'addEventListener' && m.args[0] === 'onAutoplayBlocked') ouvem = true;
          if (m.func === 'unMute') preso = false;
          if (m.func === 'mute' || m.func === 'unMute') { som.muted = m.func === 'mute'; contar({ muted: som.muted }); }
          if (m.func === 'playVideo') {
            tocar().then(() => { contar({ playerState: 1 }); if (som.muted) new Image().src = '/tocou-mudo'; }, barrado);
            document.getElementById('mandado').textContent += ' play';
          }
        });
        mostrar();
      </script></body></html>`,
    });
  });
  return pedidos;
}

/** Põe outros vídeos nos primeiros rounds da lista de Rounds, e devolve os links deles. */
async function trocarVideos(page, links) {
  const ver = page.locator('.lista .ver');
  await ver.nth(links.length - 1).waitFor();
  const originais = await ver.evaluateAll((as) => as.map((a) => decodeURIComponent(a.getAttribute('href'))));
  await page.route('**/api/dados', async (rota) => {
    const resposta = await rota.fetch();
    let texto = await resposta.text();
    links.forEach((link, i) => (texto = texto.replaceAll(`"${originais[i]}"`, `"https://www.youtube.com/watch?v=${link}"`)));
    return rota.fulfill({ response: resposta, body: texto });
  });
  await page.reload();
  return ver;
}

test('o vídeo abre em outra guia, no segundo do link, em toda tela que tem vídeo', async ({ page, context }) => {
  const erros = vigiar(page);
  const pedidos = await playerDeMentira(context);
  // os vídeos inventados dos dados viram vídeos do YouTube, também inventados
  await page.route('**/api/dados', async (rota) => {
    const resposta = await rota.fetch();
    const texto = await resposta.text();
    return rota.fulfill({ response: resposta, body: texto.replace(/https:\/\/video\.exemplo\/(\d+)(?:\?t=(\d+))?/g, (_, n, t) => `https://www.youtube.com/watch?v=inventa${n.padStart(4, '0')}${t ? `&t=${t}s` : ''}`) });
  });
  const conferir = async (link, titulo, como = {}) => {
    await link.scrollIntoViewIfNeeded();
    const aqui = page.url();
    const { origin, pathname, searchParams, hash } = new URL(await link.getAttribute('href'), SITE);
    const video = searchParams.get('v');
    const segundo = Number(new URLSearchParams(hash.slice(1)).get('t'));
    expect(video).toMatch(/^inventa\d{4}$/);
    const [guia] = await Promise.all([context.waitForEvent('page'), link.click(como)]);
    const errosDaGuia = vigiar(guia);
    // antes de olhar a guia: para o navegador, o teste mexer nela vale como um clique, e o vídeo que ele seguraria tocaria
    await expect.poll(() => pedidos.at(-1)?.tocouSozinho).toBe(true);
    expect(origin + pathname).toBe(`${SITE}/video`);
    await expect(guia).toHaveTitle(titulo);
    // o YouTube começou em outro lugar, e o site levou ao segundo do link
    const player = guia.frameLocator('iframe');
    await expect(player.locator('#levado')).toHaveText(`- ${segundo}`);
    await expect(player.locator('#onde')).toHaveText(String(segundo));
    // o site só diz ao player de onde vem, sem a página; sem isso ele não toca
    expect(pedidos.splice(0)).toEqual([{ daConta: true, video, inicio: segundo || 1, tocaSozinho: true, tocouSozinho: true, origem: SITE, deOnde: `${SITE}/` }]);
    // com som: a faixa de ligar o som não aparece
    await expect(guia.getByRole('button')).toHaveCount(0);
    expect(errosDaGuia).toEqual([]);
    await guia.close();
    expect(page.url()).toBe(aqui);
    return segundo;
  };

  await page.goto('/rounds');
  await entrar(page, 'ana');
  const daLista = page.locator('.lista .ver');
  const doRound = / R\d+ vs .+, \d\d\/\d\d\/\d\d$/;
  expect(await conferir(daLista.nth(14), doRound)).toBeGreaterThan(0);
  if (!celular()) {
    await conferir(daLista.nth(3), doRound, { modifiers: ['ControlOrMeta'] });
    await conferir(daLista.nth(4), doRound, { button: 'middle' });
  }

  await page.locator('.lista .abre-round').nth(2).click();
  await expect(page).toHaveURL(/\/rounds\/round\?/);
  const comeco = await conferir(page.locator('.um-destaque a', { hasText: 'Watch Round' }), doRound);
  // cada kill no momento dela, e a guia diz de quem
  expect(await conferir(page.locator('.lt .ver').last(), / R\d+ vs .+, \d\d\/\d\d\/\d\d, \S+ (\d:\d\d|Plant \+\d+s|\u2013)$/)).toBeGreaterThan(comeco);

  await page.goto('/vods');
  await conferir(page.locator('.vod-lista > li').nth(3).locator('a.vod-ver'), /^\S.* vs .+, \d\d\/\d\d\/\d\d$/);
  await page.goto('/strats');
  await page.locator('.extremo .strat-bt').first().click();
  await conferir(page.locator('.strat-rounds .ver').first(), doRound);
  await page.goto('/maps?mapa=Bank');
  await conferir(page.locator('.perdidos .ver').first(), /^Bank R\d+ vs /);
  await page.goto('/players?jogador=Pipoca');
  const duelo = page.locator('.g-duelo');
  if (celular()) await duelo.locator('.cab label').first().click();
  await duelo.locator('.dm-area').click();
  await conferir(duelo.locator('.dm-sel a', { hasText: 'Watch Round' }), doRound);
  expect(erros).toEqual([]);
});

test('outro round do mesmo vídeo pula na guia já aberta, sem abrir o player de novo; outro vídeo abre outra guia', async ({ page, context }) => {
  const erros = vigiar(page);
  // este player ignora os dois primeiros pedidos: o site insiste até chegar
  const pedidos = await playerDeMentira(context, () => false, 2);
  await page.goto('/rounds');
  await entrar(page, 'ana');
  // em dois vídeos: a, a, a, b
  const ver = await trocarVideos(page, ['repetido001&t=100s', 'repetido001&t=2000s', 'repetido001&t=3100s', 'repetido002&t=50s']);
  await expect(ver.first()).toHaveAttribute('href', /^\/video\?v=repetido001#t=100&n=/);

  const [guia] = await Promise.all([context.waitForEvent('page'), ver.first().click()]);
  const player = guia.frameLocator('iframe');
  await expect(player.locator('#onde')).toHaveText('100');
  await expect(player.locator('#levado')).toHaveText('- 100 100 100');
  const primeiro = await guia.title();
  await guia.waitForTimeout(400);

  // o round seguinte, na mesma guia e no mesmo player, que volta a tocar se estava em pausa
  await ver.nth(1).click();
  await expect(player.locator('#onde')).toHaveText('2000');
  await expect(player.locator('#mandado')).toHaveText('- play play');
  await expect(guia).not.toHaveTitle(primeiro);
  // de novo no mesmo round: volta ao começo dele
  await ver.nth(1).click();
  await expect(player.locator('#mandado')).toHaveText('- play play play');
  await expect(player.locator('#levado')).toHaveText('- 100 100 100 2000 2000');
  // atualizar a guia abre o round em que ela está, e "voltar" volta ao anterior
  await ver.nth(2).click();
  await expect(player.locator('#onde')).toHaveText('3100');
  await guia.goBack();
  await expect(player.locator('#onde')).toHaveText('2000');
  expect(pedidos.map((p) => [p.video, p.inicio])).toEqual([['repetido001', 100]]);
  await guia.reload();
  await expect.poll(() => pedidos.length).toBe(2);
  expect([pedidos[1].video, pedidos[1].inicio]).toEqual(['repetido001', 2000]);

  // outro vídeo é outra guia; com Ctrl, o mesmo vídeo também
  const [outra] = await Promise.all([context.waitForEvent('page'), ver.nth(3).click()]);
  await expect(outra.frameLocator('iframe').locator('#onde')).toHaveText('50');
  if (!celular()) {
    const [comCtrl] = await Promise.all([context.waitForEvent('page'), ver.nth(0).click({ modifiers: ['ControlOrMeta'] })]);
    await expect(comCtrl.frameLocator('iframe').locator('#onde')).toHaveText('100');
  }
  expect(context.pages().length).toBe(celular() ? 3 : 4);
  expect(erros).toEqual([]);
});

test('no iPhone e no iPad cada round abre a sua guia: a que já está aberta poderia mudar escondida', async ({ browser }) => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
  const { viewport } = test.info().project.use;
  for (const [userAgent, dedos, outraGuia] of [
    [iphone, 5, true],
    [mac, 5, true],
    [mac, 0, false],
  ]) {
    const context = await browser.newContext({ baseURL: SITE, viewport, userAgent });
    await context.addInitScript((n) => Object.defineProperty(navigator, 'maxTouchPoints', { get: () => n }), dedos);
    await playerDeMentira(context);
    const page = await context.newPage();
    await page.goto('/rounds');
    await entrar(page, 'ana');
    const ver = await trocarVideos(page, ['repetido001&t=100s', 'repetido001&t=2000s']);
    await expect(ver.first()).toHaveAttribute('href', /^\/video\?v=repetido001#t=100&n=/);
    const [primeira] = await Promise.all([context.waitForEvent('page'), ver.first().click()]);
    await expect(primeira.frameLocator('iframe').locator('#onde')).toHaveText('100');
    const segunda = outraGuia ? context.waitForEvent('page') : primeira;
    await ver.nth(1).click();
    await expect((await segunda).frameLocator('iframe').locator('#onde')).toHaveText('2000');
    expect(context.pages().length).toBe(outraGuia ? 3 : 2);
    await context.close();
  }
});

test('navegador que segura o som de uma guia nova: o vídeo começa sozinho, mudo, no segundo certo, e um clique liga o som', async ({ context }) => {
  const pedidos = await playerDeMentira(context);
  // sem um clique no site antes, o Chrome faz o que o Firefox e o Safari fazem sempre
  const guia = await context.newPage();
  const erros = vigiar(guia);
  await guia.goto('/video?v=inventado03#t=500&n=Bank+R7+vs+Fulanos');
  // antes de olhar a guia, que para o navegador vale como um clique
  await expect.poll(() => pedidos.at(-1)?.tocouMudo).toBe(true);
  expect(pedidos).toEqual([expect.objectContaining({ video: 'inventado03', inicio: 500, tocouSozinho: false, tocouMudo: true })]);

  const player = guia.frameLocator('iframe');
  const faixa = guia.getByRole('button', { name: 'Turn Sound On' });
  await expect(player.locator('#onde')).toHaveText('500');
  await expect(faixa).toBeVisible();
  // a faixa fica em cima do player, e não por cima dele
  const { width, height } = guia.viewportSize();
  const caixa = await faixa.boundingBox();
  expect([caixa.x, caixa.y, caixa.width]).toEqual([0, 0, width]);
  expect(await guia.locator('iframe').boundingBox()).toEqual({ x: 0, y: caixa.height, width, height: height - caixa.height });
  await semSobraNaLargura(guia);

  await faixa.click();
  await expect(faixa).toHaveCount(0);
  expect(await guia.locator('iframe').boundingBox()).toEqual({ x: 0, y: 0, width, height });
  await expect(player.locator('#mandado')).toHaveText('- play play play');
  // os atalhos do player continuam valendo sem clicar nele
  await guia.keyboard.press('k');
  await expect(player.locator('#tecla')).toHaveText('k');
  // o player não abriu de novo, e outro round continua com o som ligado
  await guia.evaluate(() => (window.location.hash = 't=900'));
  await expect(player.locator('#onde')).toHaveText('900');
  await expect(faixa).toHaveCount(0);
  expect(pedidos).toHaveLength(1);
  expect(erros).toEqual([]);
});

test('navegador que não deixa nem o vídeo mudo começar: o site tenta uma vez e espera o clique', async ({ context }) => {
  const pedidos = await playerDeMentira(context, () => false, 0, true);
  const guia = await context.newPage();
  await guia.goto('/video?v=inventado04#t=500');
  const player = guia.frameLocator('iframe');
  const faixa = guia.getByRole('button', { name: 'Turn Sound On' });
  await expect(faixa).toBeVisible();
  // cada tentativa barrada traz outro aviso: responder a todos seria uma volta sem fim
  await guia.waitForTimeout(500);
  await expect(player.locator('#mandado')).toHaveText('- play play');
  await faixa.click();
  await expect(player.locator('#mandado')).toHaveText('- play play play');
  await expect(player.locator('#onde')).toHaveText('500');
  await expect(faixa).toHaveCount(0);
  expect(pedidos).toHaveLength(1);
});

test('a guia do vídeo: o player na tela toda, sem precisar da conta, e outro player se o YouTube recusar', async ({ page, context }) => {
  const erros = vigiar(page);
  let recusados = [true];
  const pedidos = await playerDeMentira(context, ({ daConta }) => recusados.includes(daConta));
  const daApi = [];
  page.on('request', (r) => r.url().includes('/api/') && daApi.push(r.url()));
  const player = page.frameLocator('iframe');
  await page.goto('/video?v=inventado01#t=6220&n=Bank+R7+vs+Fulanos');

  // o da conta recusou: o outro toca sozinho no mesmo segundo, e já começa no lugar
  await expect(player.locator('#onde')).toHaveText('6218.6');
  expect(pedidos.map((p) => [p.daConta, p.video, p.inicio])).toEqual([[true, 'inventado01', 6220], [false, 'inventado01', 6220]]);
  await expect(page).toHaveTitle('Bank R7 vs Fulanos');
  await page.waitForTimeout(600);
  await expect(player.locator('#levado')).toHaveText('-');
  expect(await page.evaluate(() => window.history.length)).toBeLessThanOrEqual(2);
  expect(daApi).toEqual([]);

  // os atalhos do player valem sem clicar nele, e ele ocupa a tela inteira
  await page.keyboard.press('k');
  await expect(player.locator('#tecla')).toHaveText('k');
  for (const [width, height] of celular() ? [[390, 844], [844, 390]] : [[1920, 950], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    expect(await page.locator('iframe').boundingBox()).toEqual({ x: 0, y: 0, width, height });
    await semSobraNaLargura(page);
  }

  // recusado pelos dois (um vídeo privado): fica a mensagem do YouTube, sem tentar para sempre
  recusados = [true, false];
  pedidos.length = 0;
  await page.goto('/video?v=inventado02');
  await expect.poll(() => pedidos.length).toBe(2);
  await page.waitForTimeout(1200);
  expect(pedidos.map((p) => [p.daConta, p.video, p.inicio])).toEqual([[true, 'inventado02', 1], [false, 'inventado02', 1]]);
  await expect(page).toHaveTitle('Video');

  // sem um vídeo no endereço não é a guia de um vídeo: é o site, que pede para entrar
  await page.goto('/video?v=../x');
  await expect(page.locator('input[name=usuario]')).toBeVisible();
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(erros).toEqual([]);
});

test('os filtros ficam no mesmo lugar em todas as abas', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  const abas = ['/maps/all', '/maps?mapa=Bank', '/strats', '/strats?mapa=Bank', '/players?jogador=Pipoca', '/players?jogador=*', '/rounds', '/rounds/table'];
  /** Cada filtro à vista e onde ele está, em px. */
  const filtros = () =>
    page.locator('.f-pc .escolha, .f-pc .lado-seg, .bt-filtro, .cabeca > .lado-seg').evaluateAll((es) =>
      es
        .filter((e) => e.checkVisibility())
        .map((e) => {
          const { left, right, top } = e.getBoundingClientRect();
          const nome = (e.matches('[aria-label]') ? e : (e.querySelector('[aria-label]') ?? e)).getAttribute('aria-label') ?? 'Filters';
          // o botão do celular fica encostado na direita: com um filtro ligado ele ganha a conta e cresce para a esquerda
          return { nome: nome.split(':')[0], x: Math.round(e.matches('.bt-filtro') ? right : left), y: Math.round(top + window.scrollY) };
        }),
    );
  for (const [width, height] of celular() ? [[390, 844], [768, 1024]] : [[1900, 1000], [1440, 900], [1200, 800], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    const lugares = new Map();
    for (const aba of abas) {
      await page.goto(aba);
      await page.locator('main .cartao').first().waitFor();
      const vistos = await filtros();
      const nomes = vistos.map((f) => f.nome);
      if (celular()) expect(nomes[0], aba).toBe('Filters');
      else expect(nomes.slice(0, 4), aba).toEqual(['Maps', 'Opponent Tier', 'Opponent', 'Period']);
      // o lado vem logo depois, e os bombs depois dele
      if (!celular() && nomes.length > 4) expect(nomes[4], aba).toBe('Side');
      if (nomes.includes('Bombsite')) expect(nomes[5], aba).toBe('Bombsite');
      for (const { nome, x, y } of vistos) {
        // no celular o lado fica embaixo da troca de aba da tabela completa, onde ela existe
        const lugar = celular() && nome === 'Side' ? `${x}` : `${x}, ${y}`;
        if (['Filters', 'Maps', 'Opponent Tier', 'Opponent', 'Period', 'Side', 'Bombsite'].includes(nome)) expect(lugar, `${nome} em ${aba}, ${width} px`).toBe(lugares.get(nome) ?? lugar);
        lugares.set(nome, lugar);
      }
      await semSobraNaLargura(page);
    }
    expect([...lugares.keys()]).toContain('Side');
    // Goals não vem da planilha e só tem os filtros dela: o primeiro fica onde começa a linha das outras abas
    await page.goto('/goals');
    await page.locator('.gl-quadro').waitFor();
    const dosGoals = await filtros();
    expect(dosGoals.map((f) => f.nome), `goals, ${width} px`).toEqual(celular() ? ['Filters', 'Side'] : ['Players', 'Side']);
    expect(`${dosGoals[0].x}, ${dosGoals[0].y}`, `goals, ${width} px`).toBe(lugares.get(celular() ? 'Filters' : 'Maps'));
    if (celular()) expect(`${dosGoals[1].x}`, `goals, ${width} px`).toBe(lugares.get('Side'));
    else expect(dosGoals[1].y, `goals, ${width} px`).toBe(Number(lugares.get('Side').split(', ')[1]));
    await semSobraNaLargura(page);
    // no celular, o que está ligado, escrito embaixo do botão, não o tira da ponta
    if (celular()) {
      for (const aba of ['/maps/all', '/strats', '/rounds', '/rounds/table']) {
        await page.goto(`${aba}?p=30&adv=1&nome=M80&nome=Cloud9`);
        await page.locator('main .cartao').first().waitFor();
        const [botao] = await filtros();
        expect(`${botao.x}, ${botao.y}`, `${aba} com filtros, ${width} px`).toBe(lugares.get('Filters'));
      }
    }
  }

  // limpar tira o lado também, em toda aba; o jogador escolhido fica
  await page.goto('/players?jogador=Pipoca&lado=atk');
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  await page.locator(celular() ? 'dialog[open]' : '.f-pc').getByRole('button', { name: 'Clear Filters' }).click();
  await expect(page).toHaveURL(/\/players\?jogador=Pipoca$/);
  expect(erros).toEqual([]);
});

test('as listas dos filtros abrem dentro da janela, no alto e na faixa presa, e não andam enquanto se marca', async ({ page }) => {
  test.skip(celular(), 'no celular os filtros são uma folha');
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  const faixa = page.locator('.presa > .f-faixa');
  const balao = page.locator('.f-pc .balao');
  const caixa = async () => {
    const { x, y, width, height } = await balao.boundingBox();
    return [x, y, x + width, y + height].map(Math.round);
  };
  /** Abre cada lista da fila: nenhuma passa das bordas nem alarga a página. */
  const abrirTodas = async (onde) => {
    const botoes = page.locator('.f-pc .escolha-bt:visible:enabled');
    for (let i = 0; i < (await botoes.count()); i++) {
      const qual = `${await botoes.nth(i).getAttribute('aria-label')} em ${onde}`;
      await botoes.nth(i).click();
      const [esquerda, , direita] = await caixa();
      expect(esquerda, qual).toBeGreaterThanOrEqual(0);
      expect(direita, qual).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
      await semSobraNaLargura(page);
      await page.keyboard.press('Escape');
      await expect(balao).toHaveCount(0);
    }
  };
  for (const width of [1366, 1024, 920]) {
    await page.setViewportSize({ width, height: 700 });
    for (const caminho of ['/rounds', '/strats?mapa=Bank', '/strats?de=2020-01-01&ate=2099-12-31&adv=1&nome=M80&lado=atk']) {
      await page.goto(caminho);
      await page.locator('main .cartao').first().waitFor();
      await abrirTodas(`${caminho}, ${width} px`);
      await page.evaluate(() => window.scrollTo(0, 700));
      if (await faixa.count()) await abrirTodas(`${caminho}, presa, ${width} px`);
    }
  }

  // o nome no botão muda a cada adversário marcado, e a lista fica onde abriu
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/maps/all');
  await page.locator('main .cartao').first().waitFor();
  await page.getByRole('button', { name: /^Opponent:/ }).click();
  const aberta = await caixa();
  for (const nome of ['M80', 'Cloud9']) {
    await balao.getByLabel(nome, { exact: true }).first().check();
    await expect(page).toHaveURL(new RegExp(`nome=${nome}`));
    expect((await caixa())[0], nome).toBe(aberta[0]);
  }
  await page.keyboard.press('Escape');

  // na faixa presa, quem pede as datas ainda vê o período, para desistir delas
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto('/strats');
  await page.locator('main .cartao').first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 5000));
  await expect(faixa).toBeInViewport({ ratio: 1 });
  await faixa.getByLabel('Period', { exact: true }).selectOption('datas');
  await expect(faixa.locator('.datas input').first()).toBeInViewport({ ratio: 1 });
  await expect(faixa.getByLabel('Period', { exact: true })).toBeInViewport({ ratio: 1 });
  expect((await faixa.boundingBox()).height).toBeLessThanOrEqual(58);

  // o lado tocado na faixa fica onde está, com os outros filtros; quando a pessoa rola, a faixa se arruma
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/players?jogador=Pipoca');
  await page.locator('main .cartao').first().waitFor();
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect(faixa).toBeInViewport({ ratio: 1 });
  const lado = faixa.locator('.lado-seg');
  const antes = await lado.boundingBox();
  for (const nome of ['Attack', 'Defense', 'All', 'Defense']) {
    await lado.locator('label', { hasText: nome }).click();
    const agora = await lado.boundingBox();
    expect([Math.round(agora.x), Math.round(agora.y)], nome).toEqual([Math.round(antes.x), Math.round(antes.y)]);
  }
  await expect(page).toHaveURL(/[?&]lado=def/);
  await page.waitForTimeout(450);
  await page.mouse.wheel(0, 60);
  await expect.poll(async () => (await faixa.boundingBox()).height).toBeLessThanOrEqual(58);
  await expect(lado).toBeInViewport({ ratio: 1 });
  expect(erros).toEqual([]);
});

test('os filtros acompanham a rolagem: ficam presos no alto, dizem o que está ligado e mudam dali mesmo', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/players?jogador=Pipoca&lado=atk');
  await entrar(page, 'ana');
  await page.locator('.g-jogador').waitFor();
  const faixa = page.locator('.presa > .f-faixa');
  const onde = faixa.locator('.f-onde');
  const descer = (y) => page.evaluate((v) => window.scrollTo(0, v), y);
  /** Onde o conteúdo está na página: prender os filtros não pode empurrar nada. */
  const lugar = () => page.locator('.g-jogador').evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY));
  /** O botão do filtro, para ver que ele não pula quando a fila prende. */
  const filtro = page.locator(celular() ? '.bt-filtro' : '.tier-escolha > button');
  const esquerda = async () => Math.round((await filtro.boundingBox()).x);

  // no começo da página não há faixa: os filtros estão no lugar deles
  await expect(faixa).toHaveCount(0);
  const antes = [await lugar(), await esquerda()];
  await descer(900);
  await expect(faixa).toBeInViewport({ ratio: 1 });
  expect([await lugar(), await esquerda()]).toEqual(antes);
  const caixa = await faixa.boundingBox();
  expect(Math.round(caixa.y)).toBe(celular() ? 0 : 68);
  expect(caixa.height).toBeLessThanOrEqual(58);
  await expect(onde.locator('.f-tela')).toContainText('Pipoca');
  await expect(onde.locator('.f-tela')).toContainText('Attack');
  await semSobraNaLargura(page);

  // mudar um filtro lá embaixo: vale na hora, ganha cor e a faixa diz
  if (celular()) {
    await faixa.getByRole('button', { name: /^Filters/ }).click();
    await page.locator('dialog[open]').getByLabel('Period').selectOption('30');
    await page.getByRole('button', { name: 'Show Results' }).click();
    await expect(onde.locator('.f-ligados')).toHaveText('Last 30 Days');
  } else {
    await faixa.getByLabel('Period').selectOption('30');
    await expect(faixa.locator('.escolha.ligada')).toHaveCount(1);
    await expect(faixa.getByRole('button', { name: 'Clear Filters' })).toBeVisible();
  }
  await expect(page).toHaveURL(/[?&]p=30/);

  // a seta volta ao alto, e a faixa some
  await descer(900);
  await onde.click();
  await expect(faixa).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('#conteudo')).toBeFocused();

  // no computador, o balão aberto na faixa aparece inteiro, e limpar funciona dali
  if (!celular()) {
    await descer(900);
    await faixa.getByRole('button', { name: /^Opponent:/ }).click();
    await expect(faixa.locator('.balao')).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await faixa.getByRole('button', { name: 'Clear Filters' }).click();
    await expect(page).not.toHaveURL(/[?&]p=30/);
    await expect(page).toHaveURL(/jogador=Pipoca/);
  }

  // em toda tela com filtros, a faixa é uma linha só e não alarga a página, na largura do aparelho e nas do meio
  const alturas = celular() ? [[390, 844], [360, 740]] : [[1440, 900], [1024, 768], [900, 700]];
  for (const [width, height] of alturas) {
    await page.setViewportSize({ width, height });
    for (const caminho of ['/maps/all?p=30', '/maps?p=30&tiers=12', '/strats?lado=atk&p=30', '/rounds?lado=atk&p=30&tiers=12', '/rounds/table?p=30&tiers=12', '/rounds?mapa=Bank&lado=atk&strat=Default&p=30&tiers=12']) {
      await page.goto(caminho);
      await page.locator('main .cartao').first().waitFor();
      await descer(5000);
      await expect(faixa).toBeInViewport({ ratio: 1 });
      expect((await faixa.boundingBox()).height, `${caminho} em ${width}`).toBeLessThanOrEqual(58);
      await semSobraNaLargura(page);
      // nenhum nome de filtro sai cortado
      const cortados = await faixa.locator('.escolha select, .escolha-bt span').evaluateAll((es) => es.filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      expect(cortados, `${caminho} em ${width}`).toEqual([]);
      if (celular()) await expect(onde.locator('.f-ligados')).toContainText('Last 30 Days');
      else await expect(faixa).toContainText('Last 30 Days');
    }
  }

  /** O que o nome da tela e o que vem depois dele mostram na faixa, com o ponto do meio. */
  const escrito = () => onde.locator('.f-tela > *').evaluateAll((es) => es.filter((e) => e.checkVisibility()).map((e) => getComputedStyle(e, '::before').content.replaceAll(/["]|none|normal/g, '') + e.textContent));
  // o lado tocado no alto não deixa a faixa em duas linhas; tocado nela, não some da mão
  if (!celular()) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/rounds');
    await page.locator('main .cartao').first().waitFor();
    await page.locator('.lado-seg:visible label', { hasText: 'Attack' }).click();
    await descer(5000);
    await expect(faixa).toBeInViewport({ ratio: 1 });
    expect((await faixa.boundingBox()).height).toBeLessThanOrEqual(58);
    await faixa.locator('.lado-seg label', { hasText: 'All' }).click();
    await expect(page).not.toHaveURL(/[?&]lado=/);
    await faixa.locator('.lado-seg label', { hasText: 'Defense' }).click();
    await expect(page).toHaveURL(/[?&]lado=def/);
    // endereço com um resultado que não existe: nenhum ponto solto
    await page.goto('/rounds?res=zzz');
    await page.locator('main .cartao').first().waitFor();
    await descer(5000);
    await expect(faixa).toBeInViewport({ ratio: 1 });
    expect((await escrito()).join('')).toBe('Rounds');
  } else {
    // o teclado anda na ordem da tela: os filtros, a troca de aba, o lado
    await page.goto('/rounds/table?lado=atk');
    await page.locator('main .cartao').first().waitFor();
    const ordem = await page.locator('.bt-filtro, .cabeca-acoes, .cabeca > .lado-seg').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(ordem).toHaveLength(3);
    expect(ordem).toEqual(ordem.toSorted((a, b) => a - b));
    await page.goto('/rounds?lado=atk&res=W');
    await page.locator('main .cartao').first().waitFor();
    await descer(5000);
    await expect(faixa).toBeInViewport({ ratio: 1 });
    expect(await escrito()).toEqual(['Rounds', '·Attack']);
  }

  // com muitos filtros ligados, quem pede as datas ali mesmo as recebe, e elas ficam até a pessoa sair dali
  if (!celular()) {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/rounds?mapa=Bank&lado=atk&strat=Default&p=30');
    await page.locator('main .cartao').first().waitFor();
    await descer(5000);
    await faixa.getByLabel('Period', { exact: true }).selectOption('datas');
    await expect(faixa.locator('.datas input').first()).toBeInViewport({ ratio: 1 });
    // a primeira data vale ao sair dela, e a segunda continua à vista para ser escrita
    await faixa.locator('.datas input').first().click();
    await page.keyboard.type('01/02/20');
    await page.keyboard.press('Tab');
    await expect(page).toHaveURL(/[?&]de=2020-01-02/);
    await expect(faixa.locator('.datas input').last()).toBeFocused();
    await expect(faixa.locator('.datas input').last()).toBeInViewport({ ratio: 1 });
    // fora dali, tudo volta a caber numa linha
    await page.locator('main .cartao').last().click({ position: { x: 5, y: 5 } });
    await expect.poll(async () => (await faixa.boundingBox()).height).toBeLessThanOrEqual(58);
    await expect(faixa).toContainText('Bank');
  }

  // nos VODs, o que está filtrado nas colunas também acompanha
  await page.goto('/vods?vtier=1,2');
  await expect(page.locator('.vod-filtrados')).toContainText('Tier: 1, 2');
  await descer(1200);
  await expect(page.locator('.vod-filtrados')).toBeInViewport({ ratio: 1 });
  expect(erros).toEqual([]);
});

test('filtrar e ordenar os VODs por coluna, como na planilha', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/vods');
  await entrar(page, 'ana');
  const lista = page.locator('.vod-lista > li');
  await expect(lista).toHaveCount(30);
  const quantos = page.locator('.vod-quantos');
  const total = await quantos.textContent();
  const doTexto = async (seletor) => lista.locator(seletor).allTextContents();
  const dia = (x) => x.slice(6) + x.slice(0, 2) + x.slice(3, 5);

  const abrir = (coluna) => abrirColuna(page, coluna);
  const fechar = () => fecharColuna(page);

  // o dia, do mais antigo para o mais novo e de volta
  if (celular()) {
    await page.getByRole('button', { name: /^Filter And Sort/ }).click();
    await page.getByLabel('Sort', { exact: true }).selectOption({ label: 'Date: Oldest First' });
  } else {
    await abrir('Date');
    await page.getByRole('button', { name: 'Oldest first' }).click();
  }
  await fechar();
  await expect(page).toHaveURL(/[?&]ord=data\.asc/);
  const dias = (await doTexto('.vod-dia')).map(dia);
  expect(dias).toEqual([...dias].sort());

  // só vitórias
  await abrir('Result');
  await page.locator('.col-lista').getByRole('checkbox', { name: /^Win\b/ }).check();
  await semSobraNaLargura(page);
  await fechar();
  await expect(quantos).not.toHaveText(total);
  for (const linha of await lista.all()) await expect(linha.locator('.res-W')).toHaveCount(1);
  const vitorias = await quantos.textContent();

  // dois mapas ao mesmo tempo, junto com o resultado; recarregar guarda tudo
  const doisMapas = (await doTexto(nomeDoMapa())).filter((m, i, todos) => todos.indexOf(m) === i).slice(0, 2);
  expect(doisMapas).toHaveLength(2);
  await abrir('Map');
  for (const mapa of doisMapas) await page.locator('.col-lista').getByRole('checkbox', { name: new RegExp(`^${mapa}\\b`) }).check();
  await fechar();
  await expect(page).toHaveURL(/[?&]vmapa=[^&]*(,|%2C)/);
  for (const nome of await doTexto(nomeDoMapa())) expect(doisMapas).toContain(nome);
  const achados = await quantos.textContent();
  await page.reload();
  await expect(quantos).toHaveText(achados);
  await expect(page.locator('.vod-filtrados')).toContainText('Win');

  // só a coluna Map escolhe o mapa: não há outra fila de botões fazendo o mesmo
  await expect(page.locator('.g-vods .seletor')).toHaveCount(0);

  // tirar um filtro pela etiqueta, e depois todos
  await page.locator('.vod-filtrados button', { hasText: doisMapas[0] }).click();
  await expect(quantos).toHaveText(vitorias);
  await page.locator('.vod-filtrados').getByRole('button', { name: 'Clear All' }).click();
  await expect(quantos).toHaveText(total);
  expect(erros).toEqual([]);
});

test('o período pela coluna Date: os prontos e as datas escolhidas à mão', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/vods');
  await entrar(page, 'ana');
  const lista = page.locator('.vod-lista > li');
  await expect(lista).toHaveCount(30);
  const quantos = page.locator('.vod-quantos');
  const total = await quantos.textContent();
  const etiquetas = page.locator('.vod-filtrados');
  const periodo = (nome) => page.locator('.col-periodo').getByRole('button', { name: nome, exact: true });
  const escolha = page.locator('.col-escolha');

  // um pedaço do meio da lista (os treinos inventados vão até hoje)
  const aVista = await lista.locator('.vod-dia').allTextContents();
  const [de, ate] = [aVista[25], aVista[8]];
  expect(emISO(de) < emISO(ate)).toBe(true);

  // datas escolhidas à mão; a última ainda no campo quando o balão (ou a folha) fecha
  await abrirColuna(page, 'Date');
  await expect(periodo('All Time')).toHaveAttribute('aria-pressed', 'true');
  await periodo('Custom Dates').click();
  await page.getByLabel('Start Date').fill(de.replace(/\b0/g, ''));
  await page.getByLabel('End Date').fill(ate);
  await expect(escolha).toBeInViewport({ ratio: 1 });
  await semSobraNaLargura(page);
  if (celular()) await fecharColuna(page);
  else await page.getByRole('heading', { level: 1 }).click();
  await expect(escolha).toHaveCount(0);
  await expect(etiquetas).toContainText(`Date: ${de} to ${ate}`);
  await expect(page).toHaveURL(new RegExp(`[?&]vdia=${emISO(de)}\\.\\.${emISO(ate)}(&|$)`));
  await expect(quantos).not.toHaveText(total);
  const mais = page.getByRole('button', { name: 'Show More' });
  while (await mais.count()) await mais.click();
  const dias = await lista.locator('.vod-dia').allTextContents();
  expect(`${dias.length} scrims`).toBe(await quantos.textContent());
  expect([dias[0], dias.at(-1)]).toEqual([ate, de]);

  // recarregar guarda, e a coluna reabre com as datas
  const achados = await quantos.textContent();
  await page.reload();
  await expect(quantos).toHaveText(achados);
  await abrirColuna(page, 'Date');
  await expect(periodo('Custom Dates')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Start Date')).toHaveValue(de);
  // data escrita errada avisa e não muda nada; com o Esc o foco volta para o título, como nos outros balões
  await page.getByLabel('End Date').fill('13/40/31');
  await page.getByLabel('Start Date').click();
  await expect(page.locator('.col-periodo [role="alert"]')).toHaveText('Date format: mm/dd/yy');
  await expect(quantos).toHaveText(achados);
  await semSobraNaLargura(page);
  await fecharColuna(page);
  if (!celular()) await expect(page.locator('.ct-data > button')).toBeFocused();

  // tirar pela etiqueta
  await etiquetas.getByRole('button', { name: /^Remove filter: Date/ }).click();
  await expect(quantos).toHaveText(total);
  await expect(page).not.toHaveURL(/vdia=/);

  // um período pronto; no computador ele fecha o balão. Marcar um mês tira o período
  await abrirColuna(page, 'Date');
  await periodo('Last 30 Days').click();
  if (celular()) await fecharColuna(page);
  await expect(escolha).toHaveCount(0);
  await expect(etiquetas).toContainText('Date: Last 30 Days');
  await expect(page).toHaveURL(/[?&]vdia=30d(&|$)/);
  await expect(quantos).not.toHaveText(total);
  await abrirColuna(page, 'Date');
  await expect(periodo('Last 30 Days')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.col-lista').getByRole('checkbox').last().check();
  await expect(page.locator('.col-periodo [aria-pressed="true"]')).toHaveCount(0);
  await fecharColuna(page);
  await expect(etiquetas).toContainText(/Date: [A-Z][a-z]+ 20\d\d/);
  await etiquetas.getByRole('button', { name: 'Clear All' }).click();
  await expect(quantos).toHaveText(total);
  expect(erros).toEqual([]);
});

test('os filtros das outras telas não valem na busca de VODs e voltam intactos; o Consulate entra pela coluna Map', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/vods');
  await entrar(page, 'ana');
  const quantos = page.locator('.vod-quantos');
  const total = await quantos.textContent();
  const lista = page.locator('.vod-lista > li');
  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');

  const deFora = `?tiers=3&de=${emISO(await lista.nth(20).locator('.vod-dia').textContent())}&fora=1`;
  await page.goto(`/maps/all${deFora}`);
  const emMaps = await contagemDeScrims(page);
  await menu.getByRole('link', { name: 'VODs', exact: true }).click();
  await expect(quantos).toHaveText(total);
  await expect(page.locator('.filtros')).toHaveCount(0);
  await expect(page.locator('.vod-filtrados')).toHaveCount(0);

  // o pool competitivo é o padrão; marcar o Consulate mostra só ele, e "All Maps" soma
  await abrirColuna(page, 'Map');
  const caixa = (nome) => page.locator('.col-lista').getByRole('checkbox', { name: nome });
  await expect(caixa(/^Competitive Pool$/)).toBeChecked();
  await caixa(/^Consulate\b/).check();
  await expect(caixa(/^Competitive Pool$/)).not.toBeChecked();
  await fecharColuna(page);
  await expect(page).toHaveURL(/[?&]vmapa=consulate/);
  await expect(quantos).not.toHaveText(total);
  for (const nome of await lista.locator(nomeDoMapa()).allTextContents()) expect(nome).toBe('Consulate');
  const doConsulate = await quantos.textContent();
  await abrirColuna(page, 'Map');
  await caixa(/^All Maps$/).check();
  await fecharColuna(page);
  await expect(quantos).toHaveText(`${parseInt(total, 10) + parseInt(doConsulate, 10)} scrims`);
  await page.locator('.vod-filtrados').getByRole('button', { name: 'Clear All' }).click();
  await expect(quantos).toHaveText(total);
  await page.getByRole('searchbox', { name: 'Opponent, map or date' }).fill('consulate');
  await expect(quantos).toHaveText(doConsulate);
  await page.getByRole('button', { name: 'Clear search' }).click();

  // o scrim que os filtros de lá esconderiam abre os rounds dele
  await abrirColuna(page, 'Tier');
  await page.locator('.col-lista').getByRole('checkbox', { name: /^Tier 1\b/ }).check();
  await fecharColuna(page);
  await expect(page).toHaveURL(/[?&]vtier=1/);
  if (celular()) {
    await lista.first().locator('.vod-abre').click();
    await lista.first().getByRole('link', { name: 'Rounds of this scrim' }).click();
  } else {
    await lista.first().locator('a.vod-nome').click();
  }
  await expect(page.locator('.lista.rounds li').first()).toBeVisible();

  // de volta: as colunas continuam escolhidas, e Maps reabre com os filtros de lá, mesmo passando pela Home, que não tem nenhum
  await page.goBack();
  await expect(page.locator('.vod-filtrados')).toContainText('Tier: 1');
  await menu.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.locator('.g-home')).toBeVisible();
  await menu.getByRole('link', { name: 'Maps', exact: true }).click();
  await expect(page).toHaveURL(/\/maps\/all/);
  expect([...new URL(page.url()).searchParams].sort()).toEqual([...new URLSearchParams(deFora)].sort());
  expect(await contagemDeScrims(page)).toBe(emMaps);
  expect(erros).toEqual([]);
});

test('Maps e Strats: o mapa se escolhe num lugar só, o filtro de mapas, que continua aberto enquanto a pessoa marca', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/maps');
  await entrar(page, 'ana');
  // sem mapa escolhido, a tela que junta todos
  await expect(page).toHaveURL(/\/maps\/all$/);
  await expect(page.locator('.g-mhero h2')).toHaveText('Competitive Pool');
  const botao = page.locator(celular() ? 'dialog[open]' : '.f-pc').getByRole('button', { name: /^Maps:/ });

  // um mapa abre a tela dele, dois voltam para a que junta: a lista não fecha nem sai do lugar
  const lista = await abrirMapas(page);
  const marcar = (nome) => lista.getByRole('checkbox', { name: nome, exact: true }).click();
  const lugar = async () => Object.values(await lista.boundingBox()).slice(0, 2).map(Math.round);
  const antes = await lugar();
  await marcar('Bank');
  await expect(page.locator('.g-mhero h2')).toHaveText('Bank');
  await expect(page).toHaveURL(/\/maps\?mapa=Bank$/);
  await expect(botao).toHaveAccessibleName('Maps: Bank');
  // com a lista inteira aberta no celular, o botão de ver o resultado continua à vista
  if (celular()) await expect(page.getByRole('button', { name: 'Show Results' })).toBeInViewport({ ratio: 1 });
  if (!celular()) expect(await lugar()).toEqual(antes);
  await marcar('Kafe');
  await expect(page).toHaveURL(/\/maps\/all\?mapa=Bank%2CKafe$/);
  await expect(page.locator('.g-mhero h2')).toHaveText('Bank, Kafe');
  await expect(botao).toHaveAccessibleName('Maps: Bank, Kafe');
  if (!celular()) expect(await lugar()).toEqual(antes);
  await marcar('Bank');
  await expect(page.locator('.g-mhero h2')).toHaveText('Kafe');
  await expect(lista).toBeVisible();

  // trocar de mapa: marcar o outro e desmarcar o de antes; a linha de cada mapa só tem a caixinha
  await expect(lista.locator('li button')).toHaveCount(0);
  await marcar('Club');
  await expect(page).toHaveURL(/\/maps\/all\?mapa=Club%2CKafe$/);
  await marcar('Kafe');
  await expect(page.locator('.g-mhero h2')).toHaveText('Club');
  await fecharMapas(page);
  await expect(lista).toHaveCount(0);
  await expect(page).toHaveURL(/\/maps\?mapa=Club$/);

  // rolando, o mapa continua dito e dá para trocar dali; limpar volta para todos
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect(page.locator('.presa')).toContainText('Club');
  await page.evaluate(() => window.scrollTo(0, 0));
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  await page.locator(celular() ? 'dialog[open]' : '.f-pc').getByRole('button', { name: 'Clear Filters' }).click();
  await expect(page).toHaveURL(/\/maps\/all$/);
  await expect(page.locator('.g-mhero h2')).toHaveText('Competitive Pool');

  // um endereço que não combina com os mapas dele é corrigido, sem prender o "voltar"
  await page.goto('/strats');
  await expect(page.locator('.extremo').first()).toBeVisible();
  await page.goto('/maps?mapa=Bank,Kafe&p=30');
  await expect(page).toHaveURL(/\/maps\/all\?mapa=Bank,Kafe&p=30$/);
  await page.goto('/maps/all?mapa=Bank');
  await expect(page).toHaveURL(/\/maps\?mapa=Bank$/);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/strats$/);

  // só o filtro escolhe o mapa: nenhuma das telas tem outra lista deles
  for (const caminho of ['/maps', '/maps?mapa=Bank', '/strats', '/strats?mapa=Bank']) {
    await page.goto(caminho);
    await page.locator('main .cartao').first().waitFor();
    await expect(page.locator('main nav.seletor')).toHaveCount(0);
    await semSobraNaLargura(page);
  }
  expect(erros).toEqual([]);
});

test('Maps: vitórias, empates e derrotas abrem a VODs só com esses scrims, com os mesmos filtros', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/maps/all');
  await entrar(page, 'ana');
  const resultados = page.locator('.m-wdl .m-res');
  const linhas = page.locator('.vod-lista > li');
  const NOMES = [['wins', 'W'], ['draws', 'T'], ['losses', 'L']];
  for (const [caminho, mapa] of [['/maps/all', null], ['/maps/all?mapa=Bank,Kafe&p=30', /^(Bank|Kafe)$/], ['/maps?mapa=Bank&tiers=1', /^Bank$/]]) {
    await page.goto(caminho);
    await expect(resultados).toHaveCount(3);
    const numeros = (await resultados.locator('b').allTextContents()).map(Number);
    await expect(page.locator('.m-geral .anel')).toContainText(`${numeros.reduce((a, b) => a + b, 0)} scrims`);
    await semSobraNaLargura(page);
    for (const [i, [nome, resultado]] of NOMES.entries()) {
      await expect(resultados.nth(i)).toContainText(nome);
      if (!numeros[i]) {
        // sem nenhum, não há lista para abrir
        await expect(page.locator('.m-wdl li').nth(i).locator('a')).toHaveCount(0);
        continue;
      }
      await resultados.nth(i).click();
      await expect(page).toHaveURL(/\/vods\?/);
      await expect(page.locator('.vod-quantos')).toContainText(new RegExp(`^${numeros[i]} `));
      const mostrados = await linhas.count();
      expect(mostrados).toBeGreaterThan(0);
      await expect(linhas.locator(`.vod-res .res-${resultado}`)).toHaveCount(mostrados);
      if (mapa) for (const m of await linhas.locator('strong.vod-nome, .link-linha.vod-nome').allTextContents()) expect(m.trim()).toMatch(mapa);
      await page.goBack();
      await expect(resultados).toHaveCount(3);
    }
  }
  expect(erros).toEqual([]);
});

test('Maps: com vários mapas, os mesmos quadros da tela de um, com o nome do mapa em cada linha', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/maps?mapa=Bank');
  await entrar(page, 'ana');
  const cartoes = page.locator('.g-mapa > *');
  const titulosDe = async () => Promise.all((await cartoes.all()).map((c) => c.locator('h2, h3').first().evaluate((e) => document.createTreeWalker(e, NodeFilter.SHOW_TEXT).nextNode().data.trim())));
  await expect(page.locator('.g-mhero h2')).toHaveText('Bank');
  const deUm = await titulosDe();
  const numerosDe = async () => (await page.locator('.g-kpis .kpi').allTextContents()).map((x) => x.match(/(\d+) of (\d+)/).slice(1).map(Number));
  const doBank = await numerosDe();
  await expect(page.locator('.capa img')).toHaveCount(1);

  // os mesmos quadros, na mesma ordem
  await page.goto('/maps/all?mapa=Bank,Kafe');
  await expect(page.locator('.g-mhero h2')).toHaveText('Bank, Kafe');
  const deVarios = await titulosDe();
  expect(deVarios.slice(1)).toEqual(deUm.slice(1));
  await expect(page.locator('.capa img')).toHaveCount(2);

  // os números são a soma dos dois mapas
  const juntos = await numerosDe();
  await page.goto('/maps?mapa=Kafe');
  await expect(page.locator('.g-mhero h2')).toHaveText('Kafe');
  const doKafe = await numerosDe();
  expect(juntos).toEqual(doBank.map(([w, n], i) => [w + doKafe[i][0], n + doKafe[i][1]]));

  // cada linha diz de que mapa é: o scrim, o melhor e o pior bomb, os bombs e os rounds perdidos
  await page.goto('/maps/all');
  await expect(page.locator('.capa img')).toHaveCount(9);
  const mapas = (await page.locator('.g-rank .rk-nome strong').allTextContents()).join('|');
  await expect(page.locator('.m-ult small')).toHaveText(Array(5).fill(new RegExp(`^(${mapas})$`)));
  // e abre os rounds dele, do 1 ao último, com a logo do adversário ao lado do nome
  const scrims = page.locator('.m-ult a.m-scrim');
  await expect(scrims).toHaveCount(5);
  await expect(scrims.locator('img.time-logo')).toHaveCount(5);
  for (const n of [0, 4]) {
    const scrim = scrims.nth(n);
    const [contra, mapa, dia] = [await scrim.locator('.m-adv > span').textContent(), await scrim.locator('small').textContent(), await scrim.locator('.m-dia').textContent()];
    await scrim.click();
    const rounds = page.locator('.lista.rounds li');
    await expect(rounds.first().locator('.c-round')).toHaveText('R1');
    for (const [coluna, texto] of [['.c-map strong', mapa], ['.c-data .d', dia], ['.c-data .adv', contra]]) expect([...new Set(await rounds.locator(coluna).allTextContents())], coluna).toEqual([texto]);
    await page.goBack();
    await expect(scrims).toHaveCount(5);
  }
  await expect(page.locator('.dq-lado')).toHaveText(Array(4).fill(new RegExp(`^(${mapas}), \\d+ of \\d+ rounds$`)));
  await expect(page.locator('.g-perd .p-meio strong').first()).toHaveText(new RegExp(`^(${mapas})( / .+)?$`));

  // em cada lado, os bombs mais jogados primeiro; os outros num botão; o nome abre os jogadores dele ali mesmo, só naquele lado
  const bombs = page.locator('.b-lado.atk .bombs > li');
  const daDefesa = page.locator('.b-lado.def .bombs > li').filter({ visible: true });
  const aVista = bombs.filter({ visible: true });
  await expect(aVista).toHaveCount(celular() ? 3 : 5);
  // com a lista ou um bomb aberto, o cartão da capa fica do tamanho que estava; e cada foto cabe na fileira dela
  const altos = (seletor) => page.locator(seletor).evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)));
  const [antes] = await altos('.a-mhero');
  expect(await altos('.mosaico .thumb.grande')).toEqual((await altos('.mosaico > div')).flatMap((h) => Array(3).fill(h)));
  const osTodos = page.locator('.b-lado.atk').getByRole('button', { name: /^All \d+ Bombsites$/ });
  await osTodos.click();
  expect(await altos('.a-mhero')).toEqual([antes]);
  const total = await bombs.count();
  expect(total).toBeGreaterThan(20);
  await expect(aVista).toHaveCount(total);
  await expect(daDefesa).toHaveCount(celular() ? 3 : 5);
  const jogados = (await bombs.locator('.b-rounds').allTextContents()).map(Number);
  expect(jogados).toEqual([...jogados].sort((a, b) => b - a));
  await page.getByRole('button', { name: 'Fewer Bombsites' }).click();
  await expect(aVista).toHaveCount(celular() ? 3 : 5);
  await expect(osTodos).toBeInViewport();
  await bombs.locator('.link-linha').first().click();
  expect(await altos('.a-mhero')).toEqual([antes]);
  await expect(page.locator('.b-mais .numeros').first()).toBeVisible();
  await expect(page.locator('.b-lado.def .b-mais')).toHaveCount(0);
  const foraDaLinha = await page.locator('.b-mais .rolagem').evaluateAll((es) => es.map((e) => e.scrollWidth - e.clientWidth));
  expect(Math.max(...foraDaLinha)).toBeLessThanOrEqual(0);
  await semSobraNaLargura(page);

  // "All Rounds" leva os mapas marcados
  await page.goto('/maps/all?mapa=Bank,Kafe');
  await page.locator('.g-perd a.link').click();
  await expect(page).toHaveURL(/\/rounds\?mapa=Bank%2CKafe$/);
  expect(erros).toEqual([]);
});

test('Maps: ao lado da capa, todos os mapas por winrate; o marcado continua aceso e os outros se apagam, com os mesmos números; os bombs embaixo, na largura toda', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/maps/all');
  await entrar(page, 'ana');
  const linhas = page.locator('.g-rank ol > li');
  const nomes = () => linhas.locator('.rk-nome strong').allTextContents();
  const lido = async () => (await linhas.allTextContents()).map((x) => x.replace(/\s+/g, ' '));
  const forca = () => linhas.evaluateAll((es) => es.map((e) => Number(getComputedStyle(e).opacity)));
  const caixa = (seletor) => page.locator(seletor).evaluate((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; });
  await expect(linhas).toHaveCount(9);
  const [antes, deInicio] = [await lido(), await nomes()];
  expect(new Set(await forca())).toEqual(new Set([1]));
  await expect(page.locator('.g-rank [aria-current]')).toHaveCount(0);

  // no computador, o ranking acaba junto com a capa, e os bombs vão embaixo dos dois, de ponta a ponta; no celular, um embaixo do outro
  const [capa, rank, bombs, grade] = [await caixa('.a-mhero'), await caixa('.g-rank'), await caixa('.g-bombs'), await caixa('.g-mapa')];
  if (celular()) expect([capa.bottom < rank.top, rank.bottom < bombs.top]).toEqual([true, true]);
  else {
    expect(rank.left).toBeGreaterThan(capa.right);
    expect(Math.abs(rank.bottom - capa.bottom)).toBeLessThan(1.5);
    expect(bombs.top).toBeGreaterThan(capa.bottom);
    expect([Math.round(bombs.left), Math.round(bombs.right)]).toEqual([Math.round(grade.left), Math.round(grade.right)]);
  }

  // tocar num mapa marca ele no filtro; nenhum sai da lista, da ordem ou muda de número
  const linha = (nome) => linhas.filter({ has: page.getByText(nome, { exact: true }) });
  await linha('Kafe').locator('a').click();
  await expect(page).toHaveURL(/\/maps\?mapa=Kafe$/);
  await expect(page.locator('.g-mhero h2')).toHaveText('Kafe');
  await expect(linhas).toHaveCount(9);
  expect(await lido()).toEqual(antes);
  await page.mouse.move(2, 2);
  const acesos = async () => {
    const [f, n] = [await forca(), await nomes()];
    return n.filter((_, i) => f[i] === 1);
  };
  await expect.poll(acesos).toEqual(['Kafe']);
  await expect.poll(async () => Math.max(...(await forca()).filter((o) => o < 1))).toBeLessThanOrEqual(0.5);
  await expect(page.locator('.g-rank [aria-current=true]')).toHaveCount(1);
  await expect(page.locator('.m-geral .anel')).toContainText(await linha('Kafe').locator('.rk-pct').textContent());

  // a rolagem fica onde está, e o "voltar" acende só o mapa de antes
  await linha('Kafe').scrollIntoViewIfNeeded();
  const altura = () => linha('Kafe').evaluate((e) => Math.round(e.getBoundingClientRect().top));
  const naTela = await altura();
  await linha('Club').locator('a').click();
  await expect(page.locator('.g-mhero h2')).toHaveText('Club');
  expect(Math.abs((await altura()) - naTela)).toBeLessThan(4);
  await page.goBack();
  await expect(page.locator('.g-mhero h2')).toHaveText('Kafe');
  await page.mouse.move(2, 2);
  await expect.poll(acesos).toEqual(['Kafe']);

  // com dois marcados, os dois acesos; tocar no único marcado volta para todos
  await page.goto('/maps/all?mapa=Bank,Kafe');
  await expect(linhas).toHaveCount(9);
  expect(await lido()).toEqual(antes);
  expect((await acesos()).sort()).toEqual(['Bank', 'Kafe']);
  await linha('Bank').locator('a').click();
  await expect(page).toHaveURL(/\/maps\?mapa=Bank$/);
  await linha('Bank').locator('a').click();
  await expect(page).toHaveURL(/\/maps\/all$/);
  await expect(page.locator('.g-rank [aria-current]')).toHaveCount(0);

  // cada seta ordena pela coluna dela, e a do lado não atrapalha a dos bombs
  const seta = (nome) => page.locator('.g-rank .rk-titulos').getByRole('button', { name: nome });
  const numeros = async (seletor) => (await linhas.locator(seletor).allTextContents()).map(parseFloat);
  const desce = (l) => [...l].sort((a, b) => b - a);
  await expect(seta(/^Overall Winrate, Highest winrate first$/)).toBeVisible();
  // o título diz que número é: por extenso em cada um ou, no celular, nos botões em cima dos três
  const titulos = () => page.locator('.g-rank .rk-titulos').evaluate((e) => e.innerText.split(/\s+/).join(' '));
  expect(await titulos()).toBe(celular() ? 'Winrate OPK With OPK/OPD Map Scrims ATK DEF Overall' : 'Map Scrims Attack Winrate Attack OPK Defense Winrate Defense OPK Overall Winrate Overall OPK Winrate With OPK Winrate With OPD');
  expect(await numeros('.rk-pct')).toEqual(desce(await numeros('.rk-pct')));
  await seta(/^Map/).click();
  expect(await nomes()).toEqual([...deInicio].sort((a, b) => a.localeCompare(b)));
  await expect(page).toHaveURL(/ordm=mapa\.asc/);
  for (const [nome, coluna] of [[/^Attack Winrate/, '.rk-lado.atk b'], [/^Defense Winrate/, '.rk-lado.def b']]) {
    await seta(nome).click();
    const valores = await numeros(coluna);
    expect(valores).toEqual(desce(valores));
    await seta(nome).click();
    expect(await numeros(coluna)).toEqual(desce(valores).reverse());
  }
  await expect(page.locator('.b-lado.atk .b-titulos .descending')).toHaveText(/Rounds/);
  await page.reload();
  await expect(seta(/^Defense Winrate, Lowest winrate first$/)).toBeVisible();

  // o OPK de cada mapa: a porcentagem e, embaixo, quantos. No celular ele troca de lugar com o winrate, e a ordem passa para o OPK do mesmo lado
  const opk = (qual) => linhas.locator(`.o-${qual}`);
  const trocarPara = (nome) => page.locator('.rk-troca label').filter({ hasText: new RegExp(`^${nome}$`) }).click();
  if (celular()) {
    await expect(opk('defOpk').first()).toBeHidden();
    await trocarPara('OPK');
    await expect(page).toHaveURL(/ordm=defOpk\.asc/);
    await expect(linhas.locator('.rk-win').first()).toBeHidden();
    expect(await titulos()).toBe('Winrate OPK With OPK/OPD Map Scrims ATK DEF Overall');
  } else await seta(/^Defense OPK/).click();
  await expect(seta(/^Defense OPK, (Lowest|Highest) OPK percentage first$/)).toBeVisible();
  for (const [nome, qual] of [[/^Attack OPK/, 'atkOpk'], [/^Defense OPK/, 'defOpk'], [/^Overall OPK/, 'opk']]) {
    await seta(nome).click();
    const valores = await numeros(`.o-${qual} b`);
    expect(valores).toEqual(expect.arrayContaining([expect.any(Number)]));
    const [primeira, segunda] = [valores[0], valores[1]];
    const invertida = await seta(nome).getAttribute('class');
    expect(invertida === 'ascending' ? primeira <= segunda : primeira >= segunda).toBe(true);
    for (const texto of await opk(qual).locator('small').allTextContents()) expect(texto).toMatch(/^\d+ OPK$/);
  }
  // o total de cada mapa é a soma dos dois lados, e a porcentagem sai dele
  for (const l of await linhas.all()) {
    const [a, d, t] = await Promise.all(['atkOpk', 'defOpk', 'opk'].map(async (q) => (await l.locator(`.o-${q}`).getAttribute('title')).match(/\d+/g).map(Number)));
    expect(t).toEqual([a[0] + d[0], a[1] + d[1]]);
    await expect(l.locator('.o-opk b')).toHaveText(`${Math.round((100 * t[0]) / (t[0] + t[1]))}%`);
  }
  if (celular()) {
    // na ordem do nome, continuam à vista os números escolhidos, também depois de recarregar; e o botão volta ao winrate do mesmo lado
    await seta(/^Map/).click();
    await expect(opk('opk').first()).toBeVisible();
    await page.reload();
    await expect(seta(/^Map, A to Z$/)).toBeVisible();
    await expect(opk('opk').first()).toBeVisible();
    await trocarPara('Winrate');
    await expect(opk('opk').first()).toBeHidden();
    await expect(page).toHaveURL(/\/maps\/all\?ordm=mapa\.asc$/);
    await trocarPara('OPK');
    await expect(opk('opk').first()).toBeVisible();
    await seta(/^Overall OPK/).click();
    await expect(page).toHaveURL(/\/maps\/all\?ordm=opk\.desc$/);
    await trocarPara('Winrate');
    await expect(page).toHaveURL(/\/maps\/all$/);
    await expect(seta(/^Overall Winrate, Highest winrate first$/)).toBeVisible();
    // o winrate com OPK e com OPD, no terceiro botão: a ordem passa para o com OPK; de volta, para o total
    await trocarPara('With OPK/OPD');
    await expect(page).toHaveURL(/\/maps\/all\?ordm=comOpk\.desc$/);
    await expect(linhas.locator(':is(.rk-win, .rk-opk)').first()).toBeHidden();
    expect(await titulos()).toBe('Winrate OPK With OPK/OPD Map Scrims Winrate With OPK Winrate With OPD');
    await seta(/^Scrims/).click();
    await expect(page).toHaveURL(/ordm=scrims\.desc&num=duelo$|num=duelo&ordm=scrims\.desc$/);
    await expect(opk('comOpd').first()).toBeVisible();
    await seta(/^Winrate With OPD/).click();
    await trocarPara('OPK');
    await expect(page).toHaveURL(/\/maps\/all\?ordm=opk\.desc$/);
    await trocarPara('With OPK/OPD');
  }
  // o winrate dos rounds com OPK, ou com OPD: a porcentagem e, embaixo, os ganhos e os perdidos de que ela saiu
  for (const [nome, qual] of [[/^Winrate With OPK/, 'comOpk'], [/^Winrate With OPD/, 'comOpd']]) {
    await seta(nome).click();
    await expect(page).toHaveURL(new RegExp(`ordm=${qual}\\.`));
    if ((await seta(nome).getAttribute('class')) === 'ascending') await seta(nome).click();
    const [valores, pares] = [await numeros(`.o-${qual} b`), await opk(qual).locator('.par').allTextContents()];
    expect(valores).toEqual(desce(valores));
    pares.forEach((x, i) => {
      const [w, l] = x.match(/\d+/g).map(Number);
      expect(valores[i]).toBe(Math.round((100 * w) / (w + l)));
    });
  }

  // o marcado sem nenhum scrim no filtro: embaixo do aviso, a lista continua, e dá para trocar de mapa dali
  await page.goto('/maps/all?p=7');
  await expect(linhas).toHaveCount(9);
  const vazio = (await linhas.filter({ hasText: '0 scrims' }).locator('.rk-nome strong').allTextContents())[0];
  expect(vazio).toBeTruthy();
  expect((await nomes()).at(-1)).toBe(vazio);
  await page.goto(`/maps?mapa=${vazio}&p=7`);
  await expect(page.getByRole('heading', { name: 'No Scrims On This Map With These Filters' })).toBeVisible();
  expect(await acesos()).toHaveLength(1);
  await expect(page.locator('.g-rank [aria-current=true] strong')).toHaveText(vazio);
  await expect(linha(vazio).locator('.rk-pct')).toHaveText('-');
  // os dois no meio da página, um embaixo do outro
  const [doAviso, daLista, daPagina] = await Promise.all(['.cartao.vazio', '.g-rank', '.g-sem'].map((s) => page.locator(s).boundingBox()));
  expect(daLista.y).toBeGreaterThan(doAviso.y + doAviso.height);
  for (const c of [doAviso, daLista]) expect(Math.abs(c.x + c.width / 2 - (daPagina.x + daPagina.width / 2))).toBeLessThan(2);
  expect(daLista.width).toBeGreaterThan(Math.min(daPagina.width, 860) - 2);
  // a lista sai de baixo do dedo: a página volta ao alto, no nome do mapa tocado
  await linhas.locator('a').last().click();
  await expect(page.locator('.g-mhero h2')).toBeInViewport();

  // com o meio da tela (o celular em modo computador), a linha clicada fica embaixo do mouse mesmo quando os quadros de cima encolhem
  if (!celular()) {
    const { width, height } = page.viewportSize();
    await page.setViewportSize({ width: 980, height });
    await page.goto('/maps/all?p=7');
    await expect(linhas).toHaveCount(9);
    for (const nome of await linhas.locator('a strong').allTextContents()) {
      await linha(nome).locator('a').click();
      await expect(page.locator('.g-mhero h2')).toHaveText(nome);
      await expect.poll(acesos).toEqual([nome]);
      await linha(nome).locator('a').click();
      await expect(page.locator('.g-rank [aria-current=true]')).toHaveCount(0);
    }
    await page.setViewportSize({ width, height });
  }

  // "All Maps" traz os de fora do pool
  await page.goto('/maps/all?fora=1');
  await expect(linhas).toHaveCount(10);
  await page.goto('/maps?mapa=Consulate');
  await expect(linhas).toHaveCount(10);
  await expect.poll(async () => page.locator('.g-rank [aria-current=true] strong').textContent()).toBe('Consulate');
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('os bombs: uma lista por lado, com as setas de mapa, bomb, rounds e winrate, e a de um lado não mexe na do outro; e cada quadradinho diz qual round é', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  const lados = Object.fromEntries(
    ['atk', 'def'].map((lado) => {
      const quadro = page.locator(`.b-lado.${lado}`);
      const linhas = quadro.locator('.bombs > li');
      return [lado, { quadro, linhas, aVista: linhas.filter({ visible: true }), setas: quadro.locator('.b-titulos').getByRole('button'), titulo: (nome) => quadro.locator('.b-titulos').getByRole('button', { name: new RegExp(`^${nome}`) }) }];
    }),
  );
  /** As linhas de um lado, na ordem da tela. O winrate sai do W / L escrito (a porcentagem é arredondada); sem round, null. */
  const ler = (lado) =>
    lados[lado].linhas.evaluateAll((lis) =>
      lis.map((li) => {
        const [w, l] = li.querySelector('.b-win small').textContent.split('/').map(Number);
        const [bomb, mapa] = [li.querySelector('.b-nome').firstChild.textContent, li.querySelector('.b-nome > span')?.textContent ?? ''];
        return { chave: `${bomb}|${mapa}`, bomb, mapa, rounds: Number(li.querySelector('.b-rounds').textContent), win: w + l > 0 ? w / (w + l) : null };
      }),
    );
  const crescente = (valores) => [...valores].sort((a, b) => (typeof a === 'string' ? a.localeCompare(b) : a - b));
  /** A coluna está em ordem, com os que não têm winrate no fim. */
  const emOrdem = async (lado, coluna, sobe) => {
    const todos = (await ler(lado)).map((x) => x[coluna]);
    const com = todos.filter((x) => x !== null);
    expect(new Set(com).size).toBeGreaterThan(1);
    expect(todos, `${lado} ${coluna}`).toEqual([...(sobe ? crescente(com) : crescente(com).reverse()), ...Array(todos.length - com.length).fill(null)]);
  };
  const abrirListas = async () => {
    if (celular()) for (const { quadro } of Object.values(lados)) await quadro.locator('.abre').click();
  };

  // com um mapa só, a foto dele em todas as linhas, e sem a seta de mapa, que não teria o que ordenar. Começa pelos mais jogados
  await page.goto('/maps?mapa=Bank');
  await abrirListas();
  for (const lado of ['atk', 'def']) {
    const { linhas, setas, titulo } = lados[lado];
    await expect(setas).toHaveText(['Bombsite', 'Rounds', 'Winrate']);
    const quantos = await linhas.count();
    expect(quantos).toBeGreaterThan(2);
    await expect(linhas.locator('img.thumb[src*="bank" i]').filter({ visible: true })).toHaveCount(quantos);
    await expect(titulo('Rounds')).toHaveAccessibleName('Rounds, Most rounds first');
    await emOrdem(lado, 'rounds', false);
  }

  // cada seta: o 1º toque ordena, o 2º inverte; o outro lado fica igual. Fica no endereço, um nome por lado, e recarregar não perde
  for (const [lado, outro, nome, noEndereco] of [['atk', 'def', 'Attack', 'ord'], ['def', 'atk', 'Defense', 'ordd']]) {
    const { titulo, quadro } = lados[lado];
    await expect(quadro).toHaveAccessibleName(nome);
    const doOutro = await ler(outro);
    // no computador os dois ficam lado a lado: as linhas do outro também não mudam de lugar
    const lugares = () => lados[outro].linhas.evaluateAll((lis) => lis.map((li) => Math.round(li.getBoundingClientRect().top + scrollY)));
    const antes = await lugares();
    const passos = [['Winrate', 'win', 'winrate', false, 'Highest winrate first'], ['Winrate', 'win', 'winrate', true, 'Lowest winrate first'], ['Bombsite', 'bomb', 'bomb', true, 'A to Z'], ['Bombsite', 'bomb', 'bomb', false, 'Z to A'], ['Rounds', 'rounds', 'rounds', false, 'Most rounds first'], ['Rounds', 'rounds', 'rounds', true, 'Fewest rounds first']];
    for (const [seta, coluna, id, sobe, sentido] of passos) {
      await titulo(seta).click();
      await expect(titulo(seta)).toHaveAccessibleName(`${seta}, ${sentido}`);
      await emOrdem(lado, coluna, sobe);
      expect(await ler(outro)).toEqual(doOutro);
      if (!celular()) expect(await lugares()).toEqual(antes);
      await expect(lados[outro].titulo('Rounds')).toHaveAccessibleName('Rounds, Most rounds first');
      if (sentido === 'Most rounds first') await expect(page).not.toHaveURL(/[?&]ordd?=/);
      else await expect(page).toHaveURL(new RegExp(`[?&]${noEndereco}=${id}\\.${sobe ? 'asc' : 'desc'}$`));
    }
    await page.reload();
    await abrirListas();
    await expect(titulo('Rounds')).toHaveAccessibleName('Rounds, Fewest rounds first');
    await emOrdem(lado, 'rounds', true);
    await titulo('Rounds').click();
    await expect(page).not.toHaveURL(/[?&]ordd?=/);
  }
  // a ordem por mapa de um endereço da tela de vários não vale nesta
  await page.goto('/maps?mapa=Bank&ord=mapa.desc');
  await abrirListas();
  await expect(lados.atk.titulo('Rounds')).toHaveAccessibleName('Rounds, Most rounds first');

  // com todos os mapas, as linhas que aparecem são as primeiras de todas naquela ordem; o bomb aberto continua à vista
  await page.goto('/maps/all');
  const primeiras = celular() ? 3 : 5;
  const { atk, def } = lados;
  for (const { setas, aVista } of [atk, def]) {
    await expect(setas).toHaveText(['Map', 'Bombsite', 'Rounds', 'Winrate']);
    await expect(aVista).toHaveCount(primeiras);
  }
  const aberto = atk.aVista.first().locator('.link-linha');
  const nomeDoAberto = await aberto.getAttribute('aria-label');
  await aberto.click();
  await atk.titulo('Winrate').click();
  await emOrdem('atk', 'win', false);
  await expect(atk.quadro.locator('.bombs > li:has(.b-mais)').filter({ visible: true }).locator('.link-linha')).toHaveAttribute('aria-label', nomeDoAberto);
  await atk.quadro.locator('.link-linha[aria-expanded="true"]').click();
  // os dois lados ordenados ao mesmo tempo, cada um do seu jeito
  await def.titulo('Map').click();
  await expect(def.titulo('Map')).toHaveAccessibleName('Map, A to Z');
  await expect(page).toHaveURL(/[?&]ord=winrate\.desc&ordd=mapa\.asc$/);
  await emOrdem('atk', 'win', false);
  await emOrdem('def', 'mapa', true);
  // no mesmo mapa, os mais jogados em cima
  const daDefesa = await ler('def');
  for (const [k, x] of daDefesa.slice(1).entries()) if (x.mapa === daDefesa[k].mapa) expect(daDefesa[k].rounds).toBeGreaterThanOrEqual(x.rounds);
  await def.titulo('Map').click();
  await expect(def.titulo('Map')).toHaveAccessibleName('Map, Z to A');
  await emOrdem('def', 'mapa', false);
  await atk.quadro.getByRole('button', { name: /^All \d+ Bombsites$/ }).click();
  await expect(atk.aVista).toHaveCount(await atk.linhas.count());
  await expect(def.aVista).toHaveCount(primeiras);
  await semSobraNaLargura(page);

  // tocar na setinha é tocar no título dela: um botão não cobre o do lado, na tela em que a lista é estreita também
  const inteira = page.viewportSize();
  for (const width of celular() ? [inteira.width, 360, 320] : [inteira.width, 1200]) {
    await page.setViewportSize({ ...inteira, width });
    const cobertas = await page.locator('.b-titulos').evaluateAll((titulos) =>
      titulos.flatMap((x) => {
        x.scrollIntoView({ block: 'center' });
        return [...x.querySelectorAll('button')].flatMap((b) => {
          const seta = b.querySelector('.ic').getBoundingClientRect();
          return [seta.left + 1, seta.right - 1].filter((cx) => document.elementFromPoint(cx, (seta.top + seta.bottom) / 2)?.closest('button') !== b).map(() => b.textContent);
        });
      }),
    );
    expect(cobertas, `${width}`).toEqual([]);
  }
  await page.setViewportSize(inteira);

  // cada título fica em cima da coluna que ele ordena, com a seta junto da palavra
  const fora = await page.locator('.b-lado').evaluateAll((quadros) =>
    quadros.flatMap((q) => {
      const caixa = (e) => e.getBoundingClientRect();
      const meio = (e) => (caixa(e).left + caixa(e).right) / 2;
      const li = q.querySelector('.bombs > li');
      const palavra = (id) => q.querySelector(`.ct-${id} button > span`);
      const setas = [...q.querySelectorAll('.b-titulos button')].map((b) => Math.max(0, caixa(b.querySelector('.ic')).left - caixa(b.querySelector('span')).right - 4));
      return [caixa(palavra('mapa')).left - caixa(li.querySelector('.thumb')).left, caixa(palavra('bomb')).left - caixa(li.querySelector('.b-nome')).left, meio(palavra('rounds')) - meio(li.querySelector('.b-rounds')), meio(palavra('winrate')) - meio(li.querySelector('.b-win b')), ...setas];
    }),
  );
  expect(fora).toHaveLength(16);
  expect(fora.every((x) => Math.abs(x) <= 1.5), `${fora}`).toBe(true);
  // no computador, os dois lados começam na mesma altura; no celular, a defesa vem embaixo do ataque
  const alturas = await page.locator('.b-lado > h3, .b-lado .b-titulos').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().top)));
  if (celular()) expect(alturas).toEqual(crescente(alturas));
  else expect(alturas.slice(2)).toEqual(alturas.slice(0, 2));

  // os números de cada lista são os daquele lado: os mesmos rounds da aba Rounds (só o tier 1: a de lá tem também os sem tier, que não contam)
  await page.goto('/maps?mapa=Bank&tiers=1');
  await expect(atk.linhas.first()).toBeAttached();
  const [doAtaque, daOutra] = [await ler('atk'), await ler('def')];
  expect(doAtaque).not.toEqual(daOutra);
  for (const [lado, { bomb, rounds, win }] of [['atk', doAtaque[0]], ['def', daOutra[0]]]) {
    await page.goto(`/rounds?mapa=Bank&tiers=1&lado=${lado}&bomb=${encodeURIComponent(`(Bank) ${bomb}`)}`);
    const jogados = page.locator('.lista.rounds li');
    await expect(jogados).toHaveCount(rounds);
    const resultados = (await jogados.locator('.c-res').allTextContents()).map((x) => x.trim()[0]);
    const [w, l] = ['W', 'L'].map((x) => resultados.filter((y) => y === x).length);
    expect(w / (w + l), `${lado} ${bomb}`).toBeCloseTo(win, 5);
  }

  // com outro filtro, o bomb aberto pode ficar sem nenhum round neste lado: a tabela dele fecha, porque não haveria botão para isso
  await page.goto('/maps?mapa=Bank');
  await abrirListas();
  const dias = await page.evaluate(async () => {
    const { tabelas } = await (await fetch('/api/dados')).json();
    return [...new Set(tabelas.mapas.linhas.filter((l) => l[4] === 'Bank').map((l) => l[1]))].map((d) => d.split('/')).map(([m, d, a]) => `20${a}-${m}-${d}`);
  });
  await atk.linhas.last().locator('.link-linha').click();
  await expect(atk.quadro.locator('.b-mais')).toHaveCount(1);
  const { chave: doAberto } = (await ler('atk')).at(-1);
  const irPara = (busca) => page.evaluate((b) => { history.replaceState(null, '', `/maps?mapa=Bank${b}`); dispatchEvent(new Event('endereco-mudou')); }, busca);
  let semRound = false;
  for (const dia of dias) {
    await irPara(`&de=${dia}&ate=${dia}`);
    await page.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))));
    if ((await ler('atk')).find((x) => x.chave === doAberto)?.rounds !== 0) continue;
    semRound = true;
    await expect(atk.quadro.locator('.b-mais')).toHaveCount(0);
    break;
  }
  expect(semRound).toBe(true);
  await irPara('');
  await expect(atk.quadro.locator('.b-mais')).toHaveCount(1);

  // o quadradinho: o resultado e o número do round, contra quem, quando e a strat. Os mesmos da lista de rounds
  await page.goto('/maps?mapa=Bank');
  const destaque = page.locator('.b-lado.atk .dq').first();
  const bomb = await destaque.locator('strong').textContent();
  const quadrados = destaque.locator('.quadrados i');
  await destaque.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))));
  const balao = page.locator('body > .dica:not(.explica-dica)');
  const lidos = [];
  for (const [i, q] of (await quadrados.all()).entries()) {
    await (celular() ? q.tap() : q.hover());
    await expect(q).toHaveClass(/\bativo\b/);
    await expect(destaque.locator('.quadrados i.ativo')).toHaveCount(1);
    const linhasDoBalao = await balao.locator('b, span').allTextContents();
    expect(linhasDoBalao[0].startsWith((await q.getAttribute('class')).includes('w') ? 'Win, Round ' : 'Loss, Round '), `quadradinho ${i}: ${linhasDoBalao}`).toBe(true);
    lidos.push(linhasDoBalao);
  }
  if (!celular()) {
    await page.mouse.move(5, 5);
    await expect(balao).toHaveCount(0);
    await expect(page.locator('.quadrados i.ativo')).toHaveCount(0);
  }
  await page.goto(`/rounds?mapa=Bank&lado=atk&bomb=${encodeURIComponent(`(Bank) ${bomb}`)}`);
  const rounds = page.locator('.lista.rounds li');
  // a lista tem também os que não entram nas contas (sem tier)
  await expect.poll(() => rounds.count()).toBeGreaterThanOrEqual(lidos.length);
  const daLista = await rounds.evaluateAll((lis) => lis.map((li) => { const x = (s) => li.querySelector(s)?.textContent.trim() ?? ''; return [x('.c-round').slice(1), x('.c-data .adv'), x('.c-data .d'), x('.c-strat')]; }));
  const doBalao = lidos.map(([a, contra, dia, strat = '']) => [a.split(' ').at(-1), contra, dia, strat.replace('Strat: ', '')]);
  const chave = (x) => x.slice(0, 3).join('|');
  expect(new Set(doBalao.map(chave)).size).toBe(lidos.length);
  expect(doBalao.some(([, , , strat]) => strat)).toBe(true);
  for (const x of doBalao) {
    const naLista = daLista.find((y) => chave(y) === chave(x));
    expect(naLista, chave(x)).toBeTruthy();
    expect(naLista[3]).toContain(x[3]);
  }
  expect(erros).toEqual([]);
});

test('os mapas: o pool competitivo é o padrão, "All maps" soma o Consulate, e dá para marcar vários', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/maps/all');
  await entrar(page, 'ana');
  const titulos = page.locator('.g-rank .rk-nome strong');
  await expect(titulos.first()).toBeVisible();
  const doPool = await titulos.allTextContents();
  expect(doPool).not.toContain('Consulate');
  const scrims = await contagemDeScrims(page);

  const abrir = async () => {
    if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
    await page.locator(celular() ? 'dialog[open]' : '.f-pc').getByRole('button', { name: /^Maps:/ }).click();
  };
  const fechar = () => (celular() ? page.locator('dialog[open]').getByRole('button', { name: 'Close' }).click() : page.keyboard.press('Escape'));

  await abrir();
  await expect(page.getByRole('button', { name: 'Competitive Pool', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'All Maps', exact: true }).click();
  if (celular()) await fechar();
  await expect(page).toHaveURL(/[?&]fora=1/);
  await expect(titulos).toHaveCount(doPool.length + 1);
  expect((await titulos.allTextContents()).toSorted()).toEqual([...doPool, 'Consulate'].toSorted());
  expect(await contagemDeScrims(page)).not.toBe(scrims);

  // vai junto para as outras telas, e voltar para o pool tira
  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await menu.getByRole('link', { name: 'Home', exact: true }).click();
  await menu.getByRole('link', { name: 'Maps', exact: true }).click();
  await expect(page).toHaveURL(/\/maps\/all\?fora=1/);
  await expect(page.locator('main')).toContainText('Consulate');
  await page.goto('/maps');
  await expect(page.locator('.g-mhero h2')).toHaveText('Competitive Pool');
  await expect(page.locator('main')).not.toContainText('Consulate');
  await page.goto('/maps?mapa=Consulate');
  await expect(page.locator('.g-mhero h2')).toHaveText('Consulate');

  // dois mapas escolhidos na lista de rounds: só rounds deles
  await page.goto('/rounds');
  await expect(page.locator('.lista.rounds li').first()).toBeVisible();
  await abrir();
  const [a, b] = [doPool[0], doPool[1]].toSorted();
  await page.getByRole('checkbox', { name: a, exact: true }).check();
  await page.getByRole('checkbox', { name: b, exact: true }).check();
  await semSobraNaLargura(page);
  await fechar();
  await expect(page).toHaveURL(new RegExp(`[?&]mapa=${a}(,|%2C)${b}`));
  await page.reload();
  for (const texto of await page.locator('.lista.rounds li').allTextContents()) expect(texto.includes(a) || texto.includes(b)).toBe(true);
  expect(erros).toEqual([]);
});

test('dois adversários ao mesmo tempo, em todas as telas', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/maps/all');
  await entrar(page, 'ana');
  const tudo = somaDosScrims(await contagemDeScrims(page));
  const onde = page.locator(celular() ? 'dialog[open]' : '.f-pc');
  const abrir = async () => {
    if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
    await onde.getByRole('button', { name: /^Opponent:/ }).click();
  };
  const fechar = () => (celular() ? page.getByRole('button', { name: 'Show Results' }).click() : page.keyboard.press('Escape'));

  // marcar não fecha a lista: dá para marcar o segundo em seguida
  await abrir();
  const nomes = (await onde.locator('.adv-listas ul').last().locator('.cx-nome').allTextContents()).slice(0, 2);
  const caixa = (nome) => onde.locator('.adv-listas ul').last().getByRole('checkbox', { name: nome, exact: true });
  await caixa(nomes[0]).check();
  const um = somaDosScrims(await contagemDeScrims(page));
  await caixa(nomes[1]).check();
  await semSobraNaLargura(page);
  const dois = somaDosScrims(await contagemDeScrims(page));
  await caixa(nomes[0]).uncheck();
  const outro = somaDosScrims(await contagemDeScrims(page));
  await caixa(nomes[0]).check();
  expect(um + outro).toBe(dois);
  expect(dois).toBeLessThan(tudo);
  await expect(onde.getByRole('button', { name: /^Opponent:/ })).toContainText(nomes[0]);
  await fechar();
  expect(new URL(page.url()).searchParams.getAll('nome').sort()).toEqual([...nomes].sort());

  // recarregar guarda, e vale nas outras telas; a busca de VODs, que tem os filtros das colunas, só leva adiante
  await page.reload();
  expect(somaDosScrims(await contagemDeScrims(page))).toBe(dois);
  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await menu.getByRole('link', { name: 'VODs', exact: true }).click();
  await expect(page.locator('.vod .vod-adv').first()).toBeVisible();
  expect((await page.locator('.vod .vod-adv').allTextContents()).some((nome) => !nomes.includes(nome))).toBe(true);
  await menu.getByRole('link', { name: 'Rounds', exact: true }).click();
  await expect(page.locator('.lista.rounds li').first()).toBeVisible();
  expect(new URL(page.url()).searchParams.getAll('nome')).toHaveLength(2);
  for (const texto of await page.locator('.lista.rounds li').allTextContents()) expect(nomes.some((n) => texto.includes(n))).toBe(true);

  // "All opponents" desmarca todos
  await page.goto(`/maps/all?adv=1&nome=${encodeURIComponent(nomes[0])}`);
  await abrir();
  await expect(caixa(nomes[0])).toBeChecked();
  await onde.getByRole('button', { name: 'All Opponents', exact: true }).click();
  await expect(page).not.toHaveURL(/nome=/);
  expect(somaDosScrims(await contagemDeScrims(page))).toBe(tudo);
  expect(erros).toEqual([]);
});

test('as logos dos times da liga filtram os VODs como a caixinha do adversário', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/vods');
  await entrar(page, 'ana');
  const quantos = page.locator('.vod-quantos');
  await expect(quantos).toHaveText('81 scrims');
  const times = page.getByRole('group', { name: 'Filter by NAL team' });
  await expect(times.getByRole('button')).toHaveCount(9);
  await expect.poll(() => times.locator('img').evaluateAll((es) => es.filter((e) => !e.complete || e.naturalWidth === 0).map((e) => e.src))).toEqual([]);
  // só os times com scrim (nos dados inventados, dois) podem ser tocados
  await expect(times.getByRole('button', { disabled: false })).toHaveCount(2);
  const time = (nome) => times.getByRole('button', { name: nome, exact: true });
  const adversarios = async () => [...new Set(await page.locator('.vod-lista .vod-adv').allTextContents())].sort();

  await time('M80').click();
  await expect(time('M80')).toHaveAttribute('aria-pressed', 'true');
  await expect(quantos).not.toHaveText('81 scrims');
  expect(await adversarios()).toEqual(['M80']);
  await expect(page.locator('.vod-adv .time-logo').first()).toHaveAttribute('src', '/times/m80.webp');
  const soM80 = Number((await quantos.textContent()).split(' ')[0]);
  await time('Cloud9').click();
  await expect(quantos).not.toHaveText(`${soM80} scrims`);
  await expect.poll(adversarios).toEqual(['Cloud9', 'M80']);
  await expect(page.locator('.vod-filtrados')).toContainText('Opponent: M80, Cloud9');
  // a caixinha da coluna e a logo são a mesma escolha
  await abrirColuna(page, 'Opponent');
  await expect(page.locator('.col-lista').getByRole('checkbox', { name: /^Cloud9\b/ })).toBeChecked();
  await page.locator('.col-lista').getByRole('checkbox', { name: /^Cloud9\b/ }).uncheck();
  await fecharColuna(page);
  await expect(time('Cloud9')).toHaveAttribute('aria-pressed', 'false');
  await expect(quantos).toHaveText(`${soM80} scrims`);
  await expect(page).toHaveURL(/[?&]vadv=m80(&|$)/);
  await page.reload();
  await expect(time('M80')).toHaveAttribute('aria-pressed', 'true');
  await time('M80').click();
  await expect(quantos).toHaveText('81 scrims');
  // time que ninguém conhece fica com o escudo do jogo
  const desconhecido = page.locator('.vod-adv', { hasText: 'Polvo Gaming' }).first().locator('.time-logo');
  await expect(desconhecido).toHaveAttribute('src', '/times/generica.webp');
  await desconhecido.scrollIntoViewIfNeeded();
  await expect.poll(() => page.locator('.vod-adv .time-logo').evaluateAll((es) => es.every((e) => e.complete && e.naturalWidth > 0))).toBe(true);
  if (!celular()) {
    // o mapa fica perto do nome do adversário, e a logo do ban é maior que a letra
    const { vao, ban } = await page.locator('.vod').first().evaluate((e) => ({
      vao: e.querySelector('.thumb').getBoundingClientRect().left - e.querySelector('.vod-adv > span').getBoundingClientRect().right,
      ban: e.querySelector('.vod-bans :is(.op-logo, .op-ic)').getBoundingClientRect().width,
    }));
    expect(vao).toBeLessThan(120);
    expect(ban).toBeGreaterThanOrEqual(26);
  }
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('ganhos e perdidos: verde e vermelho, também nas colunas de ataque e defesa; placar de VOD de uma cor só', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/vods');
  await entrar(page, 'ana');
  const cores = (seletor) =>
    page.locator(seletor).evaluateAll((es) => [...new Set(es.map((e) => [e.querySelector('.ganhos'), e.querySelector('.perdidos')].map((x) => getComputedStyle(x).color).join(' ')))]);
  const VERDE_E_VERMELHO = ['rgb(7, 112, 76) rgb(184, 39, 52)'];
  // nenhum "12 / 7" escrito fora desse jeito nas tabelas
  const soltos = () => page.locator('table td, .vod-linha > span').evaluateAll((es) => es.filter((e) => /^\d+ ?[/\u2013] ?\d+$/.test(e.textContent.trim()) && !e.querySelector('.par, .plc')).map((e) => e.textContent));
  // na busca de VODs, cada placar é de uma cor só: verde ganho, vermelho perdido, cinza empate
  await page.locator('.vod-lista + .mais button').click();
  await expect(page.locator('.vod-lista > li')).toHaveCount(60);
  // no celular, com uma linha aberta: o placar de cada metade também
  if (celular()) await page.locator('.vod-abre').first().click();
  expect(await page.locator('.bans-metade .plc').count()).toBe(celular() ? 2 : 0);
  const placares = await page.locator('.vod-lista .plc').evaluateAll((es) => es.map((e) => [e.textContent, getComputedStyle(e).color, e.childElementCount]));
  expect(placares.length).toBeGreaterThan(80);
  const vistas = new Set();
  for (const [texto, cor, partes] of placares) {
    const [nos, eles] = texto.split('\u2013').map(Number);
    expect(cor, texto).toBe(nos > eles ? 'rgb(7, 112, 76)' : nos < eles ? 'rgb(184, 39, 52)' : 'rgb(92, 103, 128)');
    expect(partes).toBe(0);
    vistas.add(cor);
  }
  expect(vistas.size).toBe(3);
  expect(await soltos()).toEqual([]);
  await page.goto('/strats');
  await expect(page.locator('.tab-strats .par').first()).toBeAttached();
  expect(await cores('.tab-strats .par')).toEqual(VERDE_E_VERMELHO);
  expect(await soltos()).toEqual([]);
  // no bloco escuro de Maps, os tons claros da mesma cor
  await page.goto('/maps?mapa=Bank');
  await expect(page.locator('.m-ult .par').first()).toBeAttached();
  expect(await cores('.m-ult .par')).toEqual(['rgb(79, 233, 166) rgb(255, 151, 160)']);
  // no winrate com OPK e com OPD, os dois lados também: a cor do lado fica só no nome dele
  expect(await page.locator('.g-duelos .par').count()).toBe(6);
  expect(await cores('.g-duelos .par')).toEqual(VERDE_E_VERMELHO);
  await page.goto('/maps/all');
  await expect(page.locator('.g-duelos .par')).toHaveCount(6);
  expect(await cores('.g-duelos .par')).toEqual(VERDE_E_VERMELHO);
  // na lista de todos os mapas, o winrate com OPK e com OPD
  for (const onde of ['.g-rank .o-comOpk .par', '.g-rank .o-comOpd .par']) {
    await expect(page.locator(onde).first()).toBeAttached();
    expect(await cores(onde), onde).toEqual(VERDE_E_VERMELHO);
  }
  expect(erros).toEqual([]);
});

test('passar o mouse numa cor diz a porcentagem dela: as barras e o anel; no celular, o toque', async ({ page }) => {
  await page.goto('/maps/all');
  await entrar(page, 'ana');
  const balao = page.locator('body > .dica:not(.explica-dica)');
  // 5 px acima da cor: a faixa que recebe o mouse é mais alta que a barra
  const apontar = async (parte) => {
    const { x, y, width } = await parte.boundingBox();
    await (celular() ? page.touchscreen.tap(x + width / 2, y + 2) : page.mouse.move(x + width / 2, y - 5));
    await expect(balao).toBeVisible();
    return balao.textContent();
  };
  const partesDe = async (barra) => {
    // no meio da tela: no celular a barra do menu cobre o pé
    await barra.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    // rolar fecha o balão, e o aviso da rolagem só chega no quadro seguinte: sem esperar, ele podia vir depois do toque
    await page.evaluate(() => new Promise((pronto) => requestAnimationFrame(() => requestAnimationFrame(pronto))));
    const textos = [];
    for (const parte of await barra.locator('.parte').all()) textos.push(await apontar(parte));
    return textos;
  };

  // na lista de mapas, a mesma conta do placar da linha; no celular a linha não tem essa barra
  const linhas = page.locator('.g-rank li:has(.wdl-barra .parte)');
  await expect(page.locator('.g-rank li').first()).toBeVisible();
  if (!celular()) {
    expect(await linhas.count()).toBeGreaterThan(5);
    for (const linha of await linhas.all()) {
      const [w, d, l] = (await linha.locator('.rk-ved').textContent()).match(/\d+/g).map(Number);
      const certas = [['Win', w], ['Draw', d], ['Loss', l]].filter(([, n]) => n > 0).map(([nome, n]) => `${nome}: ${((100 * n) / (w + d + l)).toFixed(1)}%`);
      expect(await partesDe(linha.locator('.wdl-barra'))).toEqual(certas);
    }
    // rolar fecha o balão; mexer na mesma cor traz de volta. Fora da barra, some
    const verde = linhas.first().locator('.parte').first();
    await verde.scrollIntoViewIfNeeded();
    const texto = await apontar(verde);
    await page.mouse.wheel(0, -3);
    await expect(balao).toHaveCount(0);
    expect(await apontar(verde)).toBe(texto);
    await expect(linhas.first().locator('i.apagada')).not.toHaveCount(0);
    await page.mouse.move(5, 5);
    await expect(balao).toHaveCount(0);
    await expect(page.locator('i.apagada')).toHaveCount(0);

    // a barra que sai da tela embaixo do mouse leva o balão junto
    const daLista = page.locator('.g-rank ol .parte').first();
    await daLista.scrollIntoViewIfNeeded();
    await apontar(daLista);
    await page.getByRole('link', { name: 'Home', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.g-rank')).toHaveCount(0);
    await expect(balao).toHaveCount(0);
  }

  // o anel, em Maps: cada cor pelo ângulo; no meio, nada
  await page.goto('/maps/all');
  const anel = page.locator('.m-geral .anel');
  await expect(anel).toBeVisible();
  await anel.scrollIntoViewIfNeeded();
  const [w, d, l] = (await page.locator('.m-wdl b').allTextContents()).map(Number);
  const { x, y, width } = await anel.boundingBox();
  const noAnel = async (parteDaVolta, raio = 0.45) => {
    const angulo = parteDaVolta * 2 * Math.PI;
    const ponto = [x + width * (0.5 + raio * Math.sin(angulo)), y + width * (0.5 - raio * Math.cos(angulo))];
    await (celular() ? page.touchscreen.tap(...ponto) : page.mouse.move(...ponto));
  };
  const total = w + d + l;
  // ao lado, o resultado daquela cor fica pintado com ela, e os outros dois clareiam
  const aoLado = () => page.locator('.m-wdl .m-res').evaluateAll((es) => es.map((e) => [getComputedStyle(e).opacity, getComputedStyle(e).backgroundColor]));
  const semMouse = await aoLado();
  expect(semMouse.map(([opacidade]) => opacidade)).toEqual(['1', '1', '1']);
  // o balão não passa do anel: ao lado está o número que a cor acende
  const resultados = (await page.locator('.m-wdl .m-res').first().boundingBox()).x;
  for (const parte of [0.04, 0.12, 0.2, 0.28]) {
    await noAnel(parte);
    await expect(balao).toBeVisible();
    const caixa = await balao.boundingBox();
    expect(caixa.x + caixa.width, `${parte} da volta`).toBeLessThanOrEqual(resultados);
  }
  await noAnel(0, 0);
  await expect(balao).toHaveCount(0);
  for (const [i, [nome, n, meio]] of [['Win', w, w / 2], ['Draw', d, w + d / 2], ['Loss', l, w + d + l / 2]].entries()) {
    await noAnel(meio / total);
    await expect(balao).toHaveText(`${nome}: ${((100 * n) / total).toFixed(1)}%`);
    await expect(anel.locator('.arco.apagado')).toHaveCount(2);
    const cor = await anel.locator('.arco:not(.apagado, .trilha)').evaluate((e) => getComputedStyle(e).stroke);
    await expect.poll(aoLado).toEqual(semMouse.map(([, fundo], j) => (j === i ? ['1', cor] : ['0.4', fundo])));
  }
  await noAnel(0, 0);
  await expect(balao).toHaveCount(0);
  await expect(anel.locator('.arco.apagado')).toHaveCount(0);
  await expect.poll(aoLado).toEqual(semMouse);

  // a situação do round, em Players: o balão diz a parte de cada cor nas kills e nas mortes que a legenda conta
  await page.goto('/players?jogador=Pipoca');
  const situacao = page.locator('.g-sit');
  if (celular()) await situacao.locator('.cab').tap();
  await expect(situacao.locator('.sit-tres li')).toHaveCount(3);
  const daLegenda = await situacao.locator('.sit-tres li').evaluateAll((lis) => lis.map((li) => [li.querySelector('span').textContent, ...li.querySelector('small:last-child').textContent.match(/\d+/g).map(Number)]));
  const partesCertas = [1, 2].map((qual) => {
    const soma = daLegenda.reduce((t, linha) => t + linha[qual], 0);
    return daLegenda.filter((linha) => linha[qual] > 0).map((linha) => `${linha[0]}: ${Math.round((100 * linha[qual]) / soma)}%`);
  });
  // celular lento: o "dedo saiu" de um toque chegava depois do clique e fechava o balão que ele tinha acabado de abrir
  const lento = celular() && (await page.context().newCDPSession(page));
  if (lento) await lento.send('Emulation.setCPUThrottlingRate', { rate: 5 });
  for (let vez = 0; vez < (lento ? 5 : 1); vez++) for (const qual of [0, 1]) expect(await partesDe(situacao.locator('.sit-barra').nth(qual))).toEqual(partesCertas[qual]);
  if (lento) await lento.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  await semSobraNaLargura(page);

  // o primeiro duelo de cada round tem os nomes da planilha: OPK e OPD
  await page.goto('/rounds');
  await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
  const nomes = new Set(await page.locator('.lista.rounds .duelo-tag').allTextContents());
  expect([...nomes].toSorted()).toEqual(['OPD', 'OPK']);
  for (const tela of ['/rounds', '/players?jogador=Pipoca']) {
    await page.goto(tela);
    await expect(page.locator('main .principal').first()).toBeVisible();
    expect(await page.locator('main').textContent()).not.toMatch(/First (Kill|Death)/);
  }
});

test('Rounds é uma lista só: o link guardado da lista de duelos, que saiu, abre a de rounds com os mesmos filtros', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await page.goto('/rounds/duels?p=30&mapa=Bank&lado=atk');
  await expect(page).toHaveURL(/\/rounds\?p=30&mapa=Bank&lado=atk$/);
  await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
  await expect(page.locator('main .troca')).toHaveCount(0);
  await expect(page.locator('main').getByText('Duels', { exact: true })).toHaveCount(0);
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('todo operador citado vem com a imagem dele: bans, tabela completa e resumo', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  /** As imagens apareceram de verdade: nenhum endereço que não existe. */
  const carregadas = (imagens) => expect.poll(() => imagens.evaluateAll((is) => is.length > 0 && is.every((i) => i.complete && i.naturalWidth > 0))).toBe(true);

  // os bans de um round e quem cada um jogou
  await page.goto('/rounds');
  await page.locator('a.abre-round').first().click();
  const dadosDoRound = page.locator('.um-dados');
  if (celular()) await dadosDoRound.locator('.cab').tap();
  const bans = dadosDoRound.locator('.um-bans .operador');
  await expect(bans).toHaveCount(6);
  await carregadas(bans.locator('img'));
  await expect(bans.locator('img')).toHaveCount(6);
  await carregadas(dadosDoRound.locator('td .operador img'));
  await semSobraNaLargura(page);

  // a tabela completa: começa no último round jogado, e não nas linhas prontas dos próximos; só a sigla que não existe ("leg") fica nas letras
  await page.goto('/rounds/table?aba=rounds');
  const tabela = page.locator('.crua');
  await expect(tabela.locator('tbody tr')).toHaveCount(50);
  await expect(tabela.locator('tbody tr').first().locator('td').first()).not.toBeEmpty();
  const celulas = await tabela.evaluate((e) => {
    const titulos = [...e.querySelectorAll('th')].map((th) => th.textContent);
    const deOperador = titulos.flatMap((nome, i) => (/^Ban \d|OP$/.test(nome) ? [i] : []));
    const lidas = [...e.querySelectorAll('tbody tr')].flatMap((tr) => deOperador.map((i) => tr.cells[i])).filter((td) => td.textContent);
    return { colunas: deOperador.length, lidas: lidas.length, semImagem: [...new Set(lidas.filter((td) => !td.querySelector('.op-logo')).map((td) => td.textContent.toLowerCase()))] };
  });
  expect(celulas.colunas).toBe(11);
  expect(celulas.lidas).toBeGreaterThan(300);
  expect(celulas.semImagem.filter((v) => !v.includes('leg'))).toEqual([]);

  // o jogador, no filtro dos goals: a foto em cada opção e no que está escolhido
  await page.goto('/goals');
  // no celular a lista já vem aberta na folha
  const doFiltro = page.locator('.f-pc button[aria-label^="Players: "]');
  await (celular() ? page.locator('.bt-filtro') : doFiltro).click();
  await expect(page.locator('.varios:visible li .avatar')).toHaveCount(5);
  await page.locator('.varios:visible').getByRole('checkbox', { name: 'Pipoca' }).check();
  if (!celular()) await expect(doFiltro.locator('.avatar')).toHaveCount(1);
  else {
    await page.getByRole('button', { name: 'Show Results' }).click();
    await expect(page.locator('.f-ativos .avatar')).toHaveCount(1);
    // o resumo do quadro fechado, em Players
    await page.goto('/players?jogador=Pipoca');
    await carregadas(page.locator('.g-ops .resumo img'));
    await expect(page.locator('.g-ops .resumo img')).toHaveCount(2);
  }
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('números no meio da coluna, bem embaixo do título, em todas as tabelas', async ({ page }) => {
  await page.goto('/');
  await entrar(page, 'ana');
  let vistas = 0;
  for (const caminho of ['/', '/maps?mapa=Bank', '/maps/all', '/strats', '/players', '/rounds/table']) {
    await page.goto(caminho);
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page.locator('main section').first()).toBeVisible();
    // no celular os cartões de baixo começam fechados
    if (celular()) {
      await page.evaluate(() => document.querySelectorAll('.dobra-cx:not(:checked)').forEach((x) => x.click()));
      await expect(page.locator('.dobra-cx:not(:checked)')).toHaveCount(0);
    }
    const { medidas, tortas } = await page.evaluate(() => {
      const meio = (el) => {
        const g = document.createRange();
        g.selectNodeContents(el);
        const q = g.getBoundingClientRect();
        return q.left + q.width / 2;
      };
      const tortas = [];
      let medidas = 0;
      for (const tabela of document.querySelectorAll('table')) {
        const titulos = [...(tabela.tHead?.rows[0]?.cells ?? [])];
        for (const linha of tabela.querySelectorAll(':scope > tbody > tr, :scope > tfoot > tr')) {
          if (linha.cells.length !== titulos.length || !linha.checkVisibility()) continue;
          [...linha.cells].forEach((celula, i) => {
            const texto = celula.textContent.trim();
            if (i === 0 || celula.querySelector('.celula-barra') || !celula.checkVisibility() || !/^[\d.,:%/ -]+$/.test(texto)) return;
            medidas += 1;
            const titulo = titulos[i].querySelector('button')?.firstChild ?? titulos[i];
            const fora = meio(celula) - meio(titulo);
            if (Math.abs(fora) > 1.5) tortas.push(`${titulos[i].textContent}: "${texto}" a ${fora.toFixed(1)} px do meio`);
          });
        }
      }
      return { medidas, tortas: [...new Set(tortas)].slice(0, 5) };
    });
    expect(tortas, caminho).toEqual([]);
    vistas += medidas;
  }
  expect(vistas).toBeGreaterThan(150);
});

test('placar com dois dígitos fica numa linha só', async ({ page }) => {
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  await page.goto('/vods');
  await expect(page.locator('.vod').first()).toBeVisible();
  const linhas = (alvo) => alvo.evaluate((e) => {
    e.textContent = '12\u201310';
    const trecho = document.createRange();
    trecho.selectNodeContents(e);
    return new Set([...trecho.getClientRects()].map((r) => Math.round(r.top))).size;
  });
  expect(await linhas(page.locator('.vod-res .u-placar').first())).toBe(1);
  // os placares de ataque e de defesa têm a letra do tamanho da do resultado (no celular eles ficam dentro da linha aberta)
  if (!celular()) {
    const letra = (onde) => page.locator(`${onde} .u-placar`).first().evaluate((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).fontWeight, getComputedStyle(e).fontFamily]);
    for (const onde of ['.vod-atk', '.vod-def']) expect(await letra(onde), onde).toEqual(await letra('.vod-res'));
  }
  await semSobraNaLargura(page);
  await page.goto('/maps?mapa=Bank');
  await expect(page.locator('.g-mhero')).toBeVisible();
  expect(await linhas(page.locator('.m-ult b').first())).toBe(1);
});

test('o nome do adversário nunca sai cortado: "DarkZero AC" inteiro, numa linha só, em toda largura', async ({ page }) => {
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  await page.goto('/vods');
  await expect(page.locator('.vod').first()).toBeVisible();
  const tamanho = page.viewportSize();
  for (const width of celular() ? [430, 390, 360, 320] : [1920, 1440, 1280, 1279, 1000, 900]) {
    await page.setViewportSize({ width, height: tamanho.height });
    const nome = await page.locator('.vod-lista .vod-adv > span').first().evaluate((e) => {
      e.textContent = 'DarkZero AC';
      const trecho = document.createRange();
      trecho.selectNodeContents(e);
      const partes = [...trecho.getClientRects()];
      return { linhas: new Set(partes.map((r) => Math.round(r.top))).size, passa: Math.max(...partes.map((r) => r.right)) - e.getBoundingClientRect().right };
    });
    expect(nome.linhas, `${width} px`).toBe(1);
    expect(nome.passa, `${width} px`).toBeLessThanOrEqual(1);
    await semSobraNaLargura(page);
  }
  await page.setViewportSize(tamanho);
});

test('a aba Strats com nomes compridos: colunas no mesmo lugar, seta longe do título seguinte, e strat sem primeiro duelo no fim nos dois sentidos', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  // rounds: 0 adversário, 14 strat, 17 OPK ou OPD
  const NOMES = ['Kitchen Freezer Take With Rotate', 'Hawt Breach GO GO GO', 'Small Tower Direct'];
  await page.route('**/api/dados', async (rota) => {
    const resposta = await rota.fetch();
    const dados = await resposta.json();
    const strats = new Map();
    dados.tabelas.rounds.linhas.slice(1).forEach((r) => {
      if (!strats.has(r[14])) strats.set(r[14], strats.size);
      const n = strats.get(r[14]);
      r[0] = 'Spacestation Gaming Academy';
      if (n < 3) r[14] = NOMES[n];
      if (n === 1) r[17] = '';
    });
    await rota.fulfill({ response: resposta, json: dados });
  });
  const tamanho = page.viewportSize();
  for (const width of celular() ? [320, 390, 440] : [900, 1339, 1366, 1440, 1600, 1920]) {
    await page.setViewportSize({ width, height: tamanho.height });
    await page.goto('/strats');
    await expect(page.locator('.lista-do-lado.def .strat-bt').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    // em cada quadro: o meio de cada título a partir da borda, e a distância da seta até o título seguinte da mesma linha
    const medir = (alvo) => page.locator(alvo).evaluateAll((quadros) => quadros.map((q) => {
      const caixa = (no) => { const g = document.createRange(); g.selectNodeContents(no); return g.getBoundingClientRect(); };
      const ths = [...q.querySelectorAll('.tab-strats > thead > tr > th')].filter((h) => h.getBoundingClientRect().width > 1);
      const textos = ths.map((h) => caixa(h.querySelector('button').firstChild));
      const i = ths.findIndex((h) => h.hasAttribute('aria-sort'));
      const seta = ths[i].querySelector('.chev path, .chev polyline').getBoundingClientRect();
      const seguinte = textos[i + 1];
      const naMesmaLinha = seguinte && seta.top < seguinte.bottom - 3 && seta.bottom > seguinte.top + 3;
      return { meios: textos.map((t) => Math.round((t.left + t.right) / 2 - q.getBoundingClientRect().left)), seta: seta.width, folga: naMesmaLinha ? seguinte.left - seta.right : 99, rola: Math.max(...[...q.querySelectorAll('.rolagem')].map((e) => e.scrollWidth - e.clientWidth)) };
    }));
    const primeiros = { '.extremo': await medir('.extremo'), '.lista-do-lado': await medir('.lista-do-lado') };
    for (const titulo of ['Played', 'Wins', 'Losses', 'Winrate', 'OPK / OPD']) {
      for (const [alvo, primeiro] of Object.entries(primeiros)) {
        for (const lado of ['atk', 'def']) await page.locator(`${alvo}.${lado}`).last().getByRole('button', { name: titulo, exact: true }).click();
        const agora = await medir(alvo);
        for (const q of agora) {
          expect(q.meios, `${alvo} ${titulo} ${width}`).toEqual(primeiro[0].meios);
          expect(q.seta, `${alvo} ${titulo} ${width}`).toBeGreaterThan(0);
          expect(q.folga, `${alvo} ${titulo} ${width}`).toBeGreaterThan(4.5);
          expect(q.rola, `${alvo} ${titulo} ${width}`).toBeLessThanOrEqual(0);
        }
      }
    }
    await semSobraNaLargura(page);
    // strat aberta: o nome comprido do adversário quebra, sem passar por baixo do botão do vídeo nem alargar o quadro
    await page.locator('.extremo.bom.atk .strat-bt').first().click();
    await expect(page.locator('.strat-rounds li').first()).toBeVisible();
    const folgas = await page.locator('.strat-rounds li').evaluateAll((lis) => lis.map((li) => { const g = document.createRange(); g.selectNodeContents(li.querySelector('.s-adv')); return (li.querySelector('.ver') ?? li).getBoundingClientRect()[li.querySelector('.ver') ? 'left' : 'right'] - g.getBoundingClientRect().right; }));
    expect(Math.min(...folgas), String(width)).toBeGreaterThanOrEqual(0);
    expect(await page.locator('.extremo.bom.atk .rolagem:has(> .tab-strats)').evaluate((e) => e.scrollWidth - e.clientWidth), String(width)).toBeLessThanOrEqual(0);
    expect(await page.locator('.strat-dentro .numeros th[scope="row"]').first().evaluate((e) => getComputedStyle(e).boxShadow)).toBe('none');
  }
  // abrir uma strat da lista não mexe nas colunas, e as linhas continuam indo até a borda do quadro
  for (const [width, busca] of celular() ? [[390, ''], [768, '?lado=atk'], [820, '?lado=atk']] : [[1200, ''], [1440, ''], [1600, ''], [1024, '?lado=atk'], [1440, '?lado=atk'], [1024, '?mapa=Bank&lado=atk']]) {
    await page.setViewportSize({ width, height: tamanho.height });
    await page.goto(`/strats${busca}`);
    const lista = page.locator('.lista-do-lado.atk');
    await expect(lista.locator('.strat-bt').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const colunas = () => lista.evaluate((q) => {
      const borda = q.querySelector('.rolagem').getBoundingClientRect().right;
      const titulos = [...q.querySelectorAll('.tab-strats > thead > tr > th')].map((h) => Math.round(h.getBoundingClientRect().left));
      return [...titulos, ...[...q.querySelectorAll('.tab-strats > tbody > tr:not(.detalhe)')].slice(0, 3).map((r) => Math.round(borda - r.getBoundingClientRect().right))];
    });
    const fechada = await colunas();
    expect(fechada.slice(-3)).toEqual([0, 0, 0]);
    await lista.locator('.strat-bt').nth(1).click();
    await expect(page.locator('.strat-dentro')).toHaveCount(1);
    expect(await colunas(), `${width} ${busca}`).toEqual(fechada);
    // e a tabela de jogadores de dentro cabe inteira
    expect(await page.locator('.strat-dentro .numeros-area').evaluateAll((l) => Math.max(...l.map((e) => e.scrollWidth - e.clientWidth))), `${width} ${busca}`).toBeLessThanOrEqual(0);
  }
  // o K/D só entra onde cabe: a ordem por ele, onde ele não entra, volta para Played
  await page.goto('/strats?ord=kd.desc');
  await expect(page.locator('.lista-do-lado.atk th[aria-sort]')).toHaveText('Played');
  // sem nenhum primeiro duelo não há porcentagem: fica no fim do maior para o menor e do menor para o maior
  for (const sentido of ['desc', 'asc']) {
    await page.goto(`/strats?ordd=duelos.${sentido}`);
    const mais = page.locator('.lista-do-lado.def').getByRole('button', { name: 'Show More' });
    await expect(page.locator('.lista-do-lado.def .strat-bt').first()).toBeVisible();
    while (await mais.count()) await mais.click();
    const lidos = await page.locator('.lista-do-lado.def .tab-strats > tbody > tr > td.c-duelos').allTextContents();
    const semConta = lidos.filter((x) => !x.includes('%')).length;
    expect(semConta).toBeGreaterThan(0);
    expect(lidos.slice(-semConta).every((x) => x === '0 / 0'), sentido).toBe(true);
  }
  await page.setViewportSize(tamanho);
  await page.unroute('**/api/dados');
  expect(erros).toEqual([]);
});

/** As melhores à esquerda das piores do mesmo lado, na mesma altura e do mesmo tamanho; o ataque em cima da defesa. No celular, um embaixo do outro. */
async function estaoLadoALado(page) {
  await expect(page.locator('.extremo')).toHaveCount(4);
  const [bomAtk, ruimAtk, bomDef, ruimDef] = await page.locator('.extremo').evaluateAll((es) => es.map((e) => {
    const { left, right, top, bottom, width } = e.getBoundingClientRect();
    return { left, right, top, bottom, width, quem: ['bom', 'ruim', 'atk', 'def'].filter((c) => e.classList.contains(c)).join(' ') };
  }));
  expect([bomAtk, ruimAtk, bomDef, ruimDef].map((c) => c.quem)).toEqual(['bom atk', 'ruim atk', 'bom def', 'ruim def']);
  for (const [bom, ruim] of [[bomAtk, ruimAtk], [bomDef, ruimDef]]) {
    expect(ruim.width).toBeCloseTo(bom.width, 0);
    if (celular()) expect(ruim.top).toBeGreaterThan(bom.bottom);
    else {
      expect(ruim.top).toBeCloseTo(bom.top, 0);
      expect(ruim.left).toBeGreaterThan(bom.right);
    }
  }
  expect(bomDef.left).toBeCloseTo(bomAtk.left, 0);
  expect(Math.min(bomDef.top, ruimDef.top)).toBeGreaterThan(Math.max(bomAtk.bottom, ruimAtk.bottom));
}

test('a aba Strats: as melhores e as piores, achar uma strat, ver os jogadores e os rounds dela, e voltar de um round para o mesmo lugar', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();

  await page.goto('/strats');
  const linhas = page.locator('.lista-de-strats .strat-bt');
  // ataque e defesa nunca no mesmo quadro: com todos os mapas, as melhores e as piores de cada lado
  await expect(page.locator('.extremo h2')).toHaveText(['Best Attack Strats', 'Worst Attack Strats', 'Best Defense Strats', 'Worst Defense Strats']);
  await estaoLadoALado(page);
  await expect(page.locator('.lista-do-lado h3')).toHaveText(['Attack Strats', 'Defense Strats']);
  await expect(page.locator('.extremo.bom.atk thead th')).toHaveText(['Strat', 'Played', 'Wins', 'Losses', 'Winrate', 'OPK / OPD']);
  const dosExtremos = async (qual) => (await page.locator(`.extremo.${qual} td.p b`).allTextContents()).map((x) => parseFloat(x));
  for (const lado of ['atk', 'def']) {
    const [boas, ruins] = [await dosExtremos(`bom.${lado}`), await dosExtremos(`ruim.${lado}`)];
    expect(boas.length).toBeGreaterThan(2);
    expect(ruins.length).toBeGreaterThan(2);
    expect(boas).toEqual([...boas].sort((a, b) => b - a));
    expect(ruins).toEqual([...ruins].sort((a, b) => a - b));
    expect(boas.at(-1)).toBeGreaterThanOrEqual(50); // 50,4% aparece como 50%
    expect(ruins.at(-1)).toBeLessThanOrEqual(50);
  }
  // Played, Wins, Losses, Winrate e OPK / OPD com a porcentagem de cada um, nas mesmas colunas em todas as tabelas da aba
  const linhasDe = (quadro) => page.locator(`${quadro} .tab-strats > tbody > tr:not(.detalhe)`).evaluateAll((trs) => trs.map((tr) => ['c-vezes', 'c-w', 'c-l', 'p', 'c-duelos'].map((c) => tr.querySelector(`td.${c}`).textContent.trim())));
  for (const quadro of ['.extremo.bom.atk', '.extremo.ruim.atk', '.extremo.bom.def', '.extremo.ruim.def', '.lista-do-lado.atk', '.lista-do-lado.def']) {
    const lidas = await linhasDe(quadro);
    expect(lidas.length, quadro).toBeGreaterThan(2);
    for (const [vezes, w, l, pct, duelos] of lidas) {
      expect(+w + +l).toBeLessThanOrEqual(+vezes);
      expect(pct).toBe(+w + +l ? `${Math.round((100 * +w) / (+w + +l))}%` : '-');
      const [, opk, doOpk, opd, doOpd] = /^(\d+)(?: \((\d+)%\))? \/ (\d+)(?: \((\d+)%\))?$/.exec(duelos);
      const n = +opk + +opd;
      expect([doOpk, doOpd], duelos).toEqual(n ? [`${Math.round((100 * +opk) / n)}`, `${100 - Math.round((100 * +opk) / n)}`] : [undefined, undefined]);
    }
  }
  // nas listas, o ataque à esquerda e a defesa à direita, na mesma altura
  const canto = async (alvo) => page.locator(alvo).evaluate((e) => [e.getBoundingClientRect().left, e.getBoundingClientRect().top].map(Math.round));
  if (!celular()) {
    const [atk, def] = [await canto('.lista-do-lado.atk'), await canto('.lista-do-lado.def')];
    expect(atk[0]).toBeLessThan(def[0]);
    expect(atk[1]).toBe(def[1]);
  }
  // as mais feitas primeiro; tocar em Winrate ordena por ele
  const vezes = async (lado) => (await page.locator(`.lista-do-lado.${lado} td.c-vezes`).allTextContents()).map(Number);
  for (const lado of ['atk', 'def']) {
    const mais = await vezes(lado);
    expect(mais.length).toBeGreaterThan(5);
    expect(mais).toEqual([...mais].sort((a, b) => b - a));
  }
  // cada tabela tem a sua ordem, e "Show More" de uma não mexe na outra
  await page.locator('.lista-do-lado.atk').getByRole('button', { name: 'Winrate', exact: true }).click();
  const pcts = (await page.locator('.lista-do-lado.atk .tab-strats > tbody > tr > td.p b').allTextContents()).map((x) => parseFloat(x));
  expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
  await expect(page.locator('.lista-do-lado.def th[aria-sort="descending"]')).toContainText('Played');
  // Wins e Losses ordenam, e OPK / OPD vai pela porcentagem de OPK
  for (const [titulo, classe, numero] of [['Wins', 'c-w', Number], ['Losses', 'c-l', Number], ['OPK / OPD', 'c-duelos', (x) => +(/\((\d+)%/.exec(x)?.[1] ?? -1)]]) {
    await page.locator('.lista-do-lado.def').getByRole('button', { name: titulo, exact: true }).click();
    await expect(page.locator('.lista-do-lado.def th[aria-sort="descending"]')).toContainText(titulo);
    const lidos = (await page.locator(`.lista-do-lado.def .tab-strats > tbody > tr > td.${classe}`).allTextContents()).map(numero);
    expect(lidos).toEqual([...lidos].sort((a, b) => b - a));
  }
  await page.locator('.lista-do-lado.def').getByRole('button', { name: 'Played', exact: true }).click();
  await page.locator('.lista-do-lado.def').getByRole('button', { name: 'Show More' }).click();
  await expect(page.locator('.lista-do-lado.def .strat-bt')).toHaveCount(50);
  await expect(page.locator('.lista-do-lado.atk .strat-bt')).toHaveCount(25);
  await semSobraNaLargura(page);

  // uma das melhores ou das piores abre ali mesmo, com os jogadores e os rounds dela, sem abrir na lista; só uma por vez
  await expect(page).toHaveURL(/[?&]ord=winrate\.desc/);
  const abertas = page.locator('.strat-bt[aria-expanded="true"]');
  // os campos da tabela de "All", menos o Trade D%, que só existe em Players; no celular em três partes, para nenhum ficar escondido para o lado
  const partes = celular() ? 3 : 1;
  const temTudo = async (onde) => {
    await expect(page.locator('.strat-dentro')).toHaveCount(1);
    await expect(page.locator(`${onde} .strat-dentro .numeros tbody tr`)).toHaveCount(5 * partes);
    // o objetivo é plant no ataque e defuse na defesa
    const objetivo = (await page.locator(`${onde} .strat-dentro`).evaluate((e) => e.closest('.atk, .def').classList.contains('def'))) ? 'Defuses' : 'Plants';
    expect(await page.locator(`${onde} .strat-dentro .numeros thead .n`).allTextContents()).toEqual(['Rating', 'K/D', 'KPR', 'SRV', 'KOST', 'OPK', 'OPD', 'OPK Conv.', 'OPK Round Conv.', '1vX', objetivo]);
    // o K/D traz as kills e as mortes na mesma coluna, e cada linha tem o retrato do jogador
    for (const texto of await page.locator(`${onde} .strat-dentro .numeros`).first().locator('tbody td:nth-child(3)').allTextContents()) {
      const [, kd, k, m] = /^([\d.]+) \((\d+) \/ (\d+)\)$/.exec(texto) ?? [];
      expect(kd, texto).toBe((k / (Number(m) || 1)).toFixed(2));
    }
    await expect(page.locator(`${onde} .strat-dentro .numeros tbody .avatar`)).toHaveCount(5 * partes);
    // do maior Rating para o menor
    const ratings = (await page.locator(`${onde} .strat-dentro .numeros`).first().locator('tbody td:nth-child(2)').allTextContents()).map(Number);
    expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
    await semSobraNaLargura(page);
    // nem o quadro nem a tabela dos jogadores rolam para o lado, e ela não sai do cartão
    const sobras = await page.locator(`${onde} .rolagem`).evaluateAll((es) => es.map((e) => e.scrollWidth - e.clientWidth));
    expect(sobras.length).toBeGreaterThan(1);
    expect(Math.max(...sobras)).toBeLessThanOrEqual(0);
    const fora = await page.locator(`${onde} .strat-dentro .rolagem`).first().evaluate((e) => e.closest('section').getBoundingClientRect().left - e.getBoundingClientRect().left);
    expect(fora).toBeLessThan(0);
  };
  for (const quadro of ['.extremo.ruim.atk', '.extremo.bom.def']) {
    const linha = page.locator(`${quadro} .strat-bt`).nth(1);
    const vezesDela = Number(await page.locator(`${quadro} td.c-vezes`).nth(1).textContent());
    await linha.scrollIntoViewIfNeeded();
    const antes = (await linha.boundingBox()).y;
    await linha.click();
    await expect(abertas).toHaveCount(1);
    await expect(linha).toHaveAttribute('aria-expanded', 'true');
    await temTudo(quadro);
    // a linha tocada não sai do lugar, e os rounds são os dela
    expect(Math.abs((await linha.boundingBox()).y - antes)).toBeLessThan(3);
    await expect(page.locator('.strat-rounds li')).toHaveCount(Math.min(vezesDela, 6));
    await estaoLadoALado(page);
  }
  const nomeEmCima = (await page.locator('.extremo.bom.def .strat-bt[aria-expanded="true"] b').textContent()).trim();
  await page.locator('.extremo .strat-rounds a:not(.ver)').first().click();
  await expect(page.locator('main')).toContainText(nomeEmCima);
  await page.locator('.voltar', { hasText: 'Strats' }).click();
  await expect(page.locator('.extremo.bom.def .strat-bt[aria-expanded="true"] b')).toHaveText(nomeEmCima);
  await expect(page.locator('.extremo .strat-rounds a:not(.ver)').first()).toBeInViewport();
  await expect(abertas).toHaveCount(1);

  // na lista, a mesma coisa: abrir uma ali fecha a de cima
  await page.locator('.lista-do-lado.atk .strat-bt').first().click();
  await expect(page.locator('.lista-do-lado.atk .strat-bt[aria-expanded="true"]')).toBeInViewport();
  await expect(abertas).toHaveCount(1);
  await temTudo('.lista-de-strats');
  await expect(page).toHaveURL(/[?&]ver=/);
  const nome = (await page.locator('.lista-de-strats .strat-bt[aria-expanded="true"] b').textContent()).trim();
  await page.locator('.strat-rounds a:not(.ver)').first().click();
  await expect(page.locator('.um-destaque')).toBeVisible();
  await expect(page.locator('main')).toContainText(nome);
  // o "voltar" do round leva para Strats, com a mesma strat aberta e no mesmo lugar da tela
  await page.locator('.voltar', { hasText: 'Strats' }).click();
  await expect(page).toHaveURL(/\/strats\?/);
  await expect(page.locator('.lista-de-strats .strat-bt[aria-expanded="true"] b')).toHaveText(nome);
  await expect(page.locator('.strat-rounds a:not(.ver)').first()).toBeInViewport();
  // a ordem escolhida continua
  await expect(page.locator('.lista-do-lado.atk th[aria-sort="descending"]')).toContainText('Winrate');

  // procurar, e o lado
  await page.locator('.lista-de-strats .strat-bt[aria-expanded="true"]').click();
  await expect(page.locator('.strat-dentro')).toHaveCount(0);
  await page.getByRole('searchbox').fill(`${nome} bank`);
  await expect(page.locator('.lista-do-lado.atk .strat-bt b').first()).toHaveText(nome);
  await page.getByRole('searchbox').fill('nada com este nome');
  await expect(linhas).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]q=nada/);
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.lista-do-lado.atk th[aria-sort="descending"]')).toContainText('Winrate');
  // com um lado escolhido, só os quadros dele, com as mesmas strats que ele tinha ao lado do outro
  const doQuadro = async (alvo) => (await page.locator(`${alvo} .strat-bt`).allTextContents()).map((x) => x.trim());
  const [ataqueAntes, defesaAntes] = [await doQuadro('.extremo.bom.atk'), await doQuadro('.extremo.bom.def')];
  expect(ataqueAntes).not.toEqual(defesaAntes);
  await page.locator('.lado-seg:visible label', { hasText: 'Defense' }).click();
  await expect(page).toHaveURL(/[?&]lado=def(&|$)/);
  await expect(page.locator('.extremo h2')).toHaveText(['Best Defense Strats', 'Worst Defense Strats']);
  await expect(page.locator('.lista-do-lado h3')).toHaveText(['Defense Strats']);
  expect((await doQuadro('.extremo.bom.def')).slice(0, defesaAntes.length)).toEqual(defesaAntes);

  // num mapa só, as melhores, as piores e a lista dele, cada linha com a foto do mapa e o nome do bomb; o lado escolhido fica
  await marcarMapas(page, 'Bank');
  await expect(page).toHaveURL(/\/strats\?.*lado=def.*mapa=Bank/);
  await expect(page.locator('.lista-de-strats h2')).toHaveText('Bank');
  await expect(page.locator('.extremo h2')).toHaveText(['Best Defense Strats', 'Worst Defense Strats']);
  await expect(page.locator('.lista-do-lado h3')).toHaveText(['Defense Strats']);
  for (const quadro of ['.extremo.bom.def', '.lista-do-lado.def']) {
    const quantas = await page.locator(`${quadro} .strat-bt`).count();
    expect(quantas).toBeGreaterThan(0);
    const fotos = page.locator(`${quadro} .strat-bt .thumb`);
    await expect(fotos).toHaveCount(quantas);
    await expect(fotos.first()).toBeVisible();
    expect((await page.locator(`${quadro} .strat-bt small`).allTextContents()).filter((x) => x.includes('Bank'))).toEqual([]);
  }
  await semSobraNaLargura(page);
  // uma das piores do mapa abre ali em cima, e não na lista
  await page.locator('.extremo.ruim.def .strat-bt').first().click();
  await expect(abertas).toHaveCount(1);
  await expect(page.locator('.extremo.ruim.def .strat-dentro')).toHaveCount(1);
  await page.locator('.extremo.ruim.def .strat-bt').first().click();
  await expect(page.locator('.strat-dentro')).toHaveCount(0);
  // nenhuma strat com rounds bastantes: uma linha no lugar dos quadros vazios, e a lista continua
  for (const mapa of ['Bank', 'Border', 'Kafe']) {
    await page.goto(`/strats?mapa=${mapa}&p=7`);
    await page.locator('.lado-seg:visible').waitFor();
    const comStrat = await page.locator('.extremo .strat-bt').count();
    await expect(page.locator('.sem-extremos')).toHaveCount(comStrat || !(await page.locator('.lista-do-lado').count()) ? 0 : 1);
    await expect(page.locator('.extremo')).toHaveCount(comStrat ? 4 : 0);
  }
  await page.goto('/strats?lado=def&mapa=Bank');
  await expect(page.locator('.extremo')).toHaveCount(2);
  await marcarMapas(page, 'Bank');
  await expect(page.locator('.extremo')).toHaveCount(2);
  await expect(page.locator('.do-lado.atk')).toHaveCount(0);
  // mais de um mapa no filtro: as melhores e as piores só deles
  await page.goto('/strats');
  await marcarMapas(page, 'Bank', 'Kafe');
  await expect(page.locator('.lista-de-strats h2')).toHaveText('Bank, Kafe');
  await expect(page.locator('.extremo')).toHaveCount(4);
  const deQuais = (await page.locator('.extremo .strat-bt small').allTextContents()).map((x) => x.split(',')[0]);
  expect(deQuais.length).toBeGreaterThan(1);
  expect(deQuais.filter((m) => m !== 'Bank' && m !== 'Kafe')).toEqual([]);
  expect(erros).toEqual([]);
});

test('OPK Conversion ao lado da OPK Round Conversion, e o balão que explica cada conta: mouse, teclado e toque', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  await page.goto('/players?jogador=todos');
  const tabela = page.locator('.g-todos table');
  await expect(tabela).toBeVisible();

  // as duas lado a lado, nesta ordem; a primeira é OPK / (OPK + OPD) da própria linha, também na do time
  const titulos = (await tabela.locator('thead th').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ').trim());
  const i = titulos.indexOf('OPK');
  expect(titulos.slice(i, i + 4)).toEqual(['OPK', 'OPD', 'OPK Conversion', 'OPK Round Conversion']);
  const linhas = await tabela.locator('tbody tr, tfoot tr').evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((c) => c.textContent.trim())));
  expect(linhas).toHaveLength(6);
  for (const l of linhas) {
    const [opk, opd] = [Number(l[i]), Number(l[i + 1])];
    expect(opk + opd).toBeGreaterThan(0);
    expect(l[i + 2], l[0]).toBe(`${Math.round((opk / (opk + opd)) * 100)}%`);
  }
  // a outra é a conta de cada jogador: na linha do time fica vazia
  expect(linhas.map((l) => l[i + 3] !== '')).toEqual([true, true, true, true, true, false]);

  const balao = page.locator('.explica-dica:visible');
  const EXPLICA = {
    KOST: 'Percentage of rounds with a kill, an objective, survival or a traded death.',
    'Trade D%': 'Percentage of deaths where a teammate killed the same opponent within 7 seconds.',
    'OPK Conversion': 'Percentage of first duels (OPK + OPD) won.',
    'OPK Round Conversion': 'Percentage of rounds the team won when the player got the OPK.',
  };
  /** As duas das tags, que só existem na tela de um jogador. */
  const DAS_TAGS = {
    'Winrate With\u00a0OPK': EXPLICA['OPK Round Conversion'],
    'Winrate With\u00a0OPD': 'Percentage of rounds the team won when the player had the first death (OPD).',
  };
  /** Um balão só, com o nome por extenso e a explicação em uma frase, inteiro dentro da tela. */
  const explica = async (nome) => {
    await expect(balao).toHaveCount(1);
    await expect(balao.locator('strong')).toHaveText(nome);
    await expect(balao.locator('p')).toHaveText([EXPLICA[nome] ?? DAS_TAGS[nome]]);
    const fora = await balao.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return Math.max(-r.left, -r.top, r.right - window.innerWidth, r.bottom - window.innerHeight, e.scrollWidth - e.clientWidth);
    });
    expect(fora).toBeLessThanOrEqual(0);
  };
  const titulo = (nome) => tabela.getByRole('button', { name: nome, exact: true });
  const ajuda = (nome) => tabela.locator('th', { has: page.getByRole('button', { name: nome, exact: true }) }).locator('.explica-ajuda');
  const ordenadaPor = (nome) => expect(tabela.locator('th[aria-sort="descending"], th[aria-sort="ascending"]')).toContainText(nome);
  await expect(balao).toHaveCount(0);

  if (celular()) {
    // o "i" abre a explicação e não mexe na ordem; outro "i" troca de balão; tocar fora fecha
    for (const nome of Object.keys(EXPLICA)) {
      await ajuda(nome).scrollIntoViewIfNeeded();
      await ajuda(nome).tap();
      await explica(nome);
      await ordenadaPor('Rating');
    }
    await page.locator('main h1').tap();
    await expect(balao).toHaveCount(0);
    // errar o "i" por pouco, para o lado do nome, também explica em vez de ordenar
    const sinal = await ajuda('OPK Round Conversion').locator('svg').boundingBox();
    await page.touchscreen.tap(sinal.x - 6, sinal.y + sinal.height / 2);
    await explica('OPK Round Conversion');
    await ordenadaPor('Rating');
    await page.locator('main h1').tap();
    await expect(balao).toHaveCount(0);
    // tocar no nome ordena, sem balão na frente dos números
    await titulo('OPK Conversion').tap();
    await ordenadaPor('OPK Conversion');
    await expect(balao).toHaveCount(0);
  } else {
    for (const nome of Object.keys(EXPLICA)) {
      await titulo(nome).hover();
      await explica(nome);
    }
    // o balão não atrapalha o clique: o que está embaixo dele continua recebendo o mouse, e sair do título o fecha
    await titulo('OPK Conversion').hover();
    await explica('OPK Conversion');
    const meio = await balao.evaluate((e) => {
      const { left, top, width, height } = e.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      return { x, y, segura: e.contains(document.elementFromPoint(x, y)) };
    });
    expect(meio.segura).toBe(false);
    await page.mouse.move(meio.x, meio.y, { steps: 12 });
    await expect(balao).toHaveCount(0);
    // o clique no título continua ordenando, da maior para a menor
    await titulo('OPK Conversion').click();
    await ordenadaPor('OPK Conversion');
    const pcts = (await tabela.locator(`tbody td:nth-child(${i + 3})`).allTextContents()).map((v) => parseFloat(v));
    expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
    await page.mouse.move(5, 5);
    await expect(balao).toHaveCount(0);
  }

  // pelo teclado (também no celular, com um teclado ligado): chegar no título abre, ir para o próximo troca, Esc fecha
  for (const [antes, nome] of [['SRV', 'KOST'], ['KOST', 'Trade D%'], ['OPD', 'OPK Conversion'], ['OPK Conversion', 'OPK Round Conversion']]) {
    await titulo(antes).focus();
    await page.keyboard.press('Tab');
    await expect(titulo(nome)).toBeFocused();
    await explica(nome);
    // o leitor de tela lê a explicação junto com o título
    expect(await titulo(nome).evaluate((e) => document.getElementById(e.getAttribute('aria-describedby')).textContent)).toBe(await balao.textContent());
  }
  await page.keyboard.press('Escape');
  await expect(balao).toHaveCount(0);
  // aberto pelo teclado, some quando a tela rola até o título sair dela
  const tela = page.viewportSize();
  await page.setViewportSize({ width: tela.width, height: 480 });
  await page.keyboard.press('Shift+Tab');
  await explica('OPK Conversion');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(titulo('OPK Conversion')).not.toBeInViewport();
  await expect(balao).toHaveCount(0);
  await page.setViewportSize(tela);

  // onde o nome é o título de um número, o mesmo balão: no cartão do jogador, nos mapas e em Rounds
  const abrir = async (alvo, nome) => {
    await alvo.scrollIntoViewIfNeeded();
    if (celular()) await alvo.tap();
    else await alvo.hover();
    await explica(nome);
    if (celular()) await alvo.tap();
    else await page.mouse.move(5, 5);
    await expect(balao).toHaveCount(0);
  };
  await page.goto('/players');
  const umJogador = page.locator('nav.seletor.jogadores a').nth(1);
  // no celular, com o dedo: um clique deixaria o mouse parado ali, e a página rolaria até o título ficar embaixo dele
  await (celular() ? umJogador.tap() : umJogador.click());
  await expect(page.locator('.jh-rating')).toBeVisible();
  for (const [n, nome] of ['KOST', 'OPK Conversion'].entries()) await abrir(page.locator('.jh-faixa .explica button').nth(n), nome);
  for (const [n, nome] of Object.keys(DAS_TAGS).entries()) await abrir(page.locator('.jg-tags .explica button').nth(n), nome);
  // a comparação com o time não explica a escala (pedido do analista)
  await expect(page.locator('main')).not.toContainText('best on the team');
  // o Rating não tem explicação (pedido do analista)
  await expect(page.locator('.jh-rating .explica')).toHaveCount(0);
  if (celular()) await page.evaluate(() => document.querySelectorAll('.dobra-cx:not(:checked)').forEach((x) => x.click()));
  await abrir(page.locator(celular() ? '.compara .explica button' : '.radar-explica button'), 'OPK Conversion');
  await page.goto('/rounds');
  await abrir(page.locator('.bd-lados .explica button'), 'OPK Conversion');
  await page.goto('/maps/all');
  await abrir(page.locator('.kpi.duelo .explica button'), 'OPK Conversion');

  // na tabela de um bomb, as duas colunas de novo, com o nome curto no título e o inteiro no balão; nada rola para o lado
  await page.goto('/maps?mapa=Bank');
  await abrir(page.locator('.kpi.duelo .explica button'), 'OPK Conversion');
  if (celular()) await page.evaluate(() => document.querySelectorAll('.dobra-cx:not(:checked)').forEach((x) => x.click()));
  const umBomb = page.locator('.g-bombs .link-linha').first();
  await (celular() ? umBomb.tap() : umBomb.click());
  const doBomb = page.locator('.b-mais');
  const curtos = (await doBomb.locator('.numeros thead .n').allTextContents()).map((x) => x.trim());
  expect(curtos.slice(curtos.indexOf('OPD'), curtos.indexOf('OPD') + 3)).toEqual(['OPD', 'OPK Conv.', 'OPK Round Conv.']);
  await abrir(doBomb.locator('.numeros .explica.opk button'), 'OPK Conversion');
  await abrir(doBomb.locator('.numeros .explica.round button'), 'OPK Round Conversion');
  // o balão de um título não tampa o sinal de ajuda dos outros, também com a tabela inteira numa tela média
  const tampados = (e) => {
    const b = e.getBoundingClientRect();
    return [...document.querySelectorAll('.b-mais thead .explica .ajuda')].filter((x) => {
      const q = x.getBoundingClientRect();
      return q.right > b.left && q.left < b.right && q.bottom > b.top && q.top < b.bottom;
    }).length;
  };
  for (const width of [tela.width, 768]) {
    await page.setViewportSize({ width, height: tela.height });
    // até 899 px os quadros vêm fechados
    if (width < 900) await page.evaluate(() => document.querySelectorAll('.dobra-cx:not(:checked)').forEach((x) => x.click()));
    // o Trade D% só existe em Players (pedido do analista)
    await expect(doBomb.locator('.numeros .explica.troca')).toHaveCount(0);
    for (const nome of ['KOST']) {
      const alvo = doBomb.locator('.numeros .explica.kost button');
      await alvo.scrollIntoViewIfNeeded();
      if (celular()) await alvo.tap();
      else await alvo.hover();
      await explica(nome);
      expect(await balao.evaluate(tampados), `${nome} em ${width}`).toBe(0);
      if (celular()) await alvo.tap();
      else await page.mouse.move(5, 5);
      await expect(balao).toHaveCount(0);
    }
  }
  await page.setViewportSize(tela);
  const sobras = await page.locator('.b-mais .rolagem').evaluateAll((es) => es.map((e) => e.scrollWidth - e.clientWidth));
  expect(Math.max(...sobras)).toBeLessThanOrEqual(0);
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('escolher um mapa e um jogador, e o site lembrar o jogador', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();

  // o mapa escolhido vai para o endereço e os blocos fechados abrem com um toque
  await page.goto('/maps');
  const mapa = 'Border';
  await marcarMapas(page, mapa);
  await expect(page).toHaveURL(new RegExp(`[?&]mapa=${mapa}(&|$)`));
  await expect(page.locator('.g-mhero h2')).toHaveText(mapa);
  await expect(page.locator('.g-duelos')).toBeVisible();
  await semSobraNaLargura(page);
  // o melhor e o pior bomb de cada lado, em cima da lista dele: o ataque à esquerda da defesa e, no celular, em cima dela
  await expect(page.locator('.b-lado.atk .dq-rot')).toHaveText(['Best On Attack', 'Worst On Attack']);
  await expect(page.locator('.b-lado.def .dq-rot')).toHaveText(['Best On Defense', 'Worst On Defense']);
  const [ataque, defesa] = await Promise.all(['atk', 'def'].map((lado) => page.locator(`.b-lado.${lado}`).boundingBox()));
  if (celular()) expect(ataque.y + ataque.height).toBeLessThanOrEqual(defesa.y);
  else expect(ataque.x + ataque.width).toBeLessThanOrEqual(defesa.x);
  // os bans: ataque à esquerda e defesa à direita, os nossos em cima e os deles embaixo; o top 5 de cada, do mais para o menos banido
  if (celular()) await page.locator('.g-bans .cab label').click();
  await expect(page.locator('.ban-coluna h3')).toHaveText(['Attack', 'Defense']);
  const caixas = await Promise.all([0, 1, 2, 3].map((n) => page.locator('.ban-lista').nth(n).boundingBox()));
  await expect(page.locator('.ban-lista h4')).toHaveText(['100T Bans', 'Enemy Bans', '100T Bans', 'Enemy Bans']);
  for (const [cima, embaixo] of [[0, 1], [2, 3]]) {
    expect(Math.abs(caixas[cima].x - caixas[embaixo].x)).toBeLessThan(1);
    expect(caixas[embaixo].y).toBeGreaterThan(caixas[cima].y + caixas[cima].height - 1);
  }
  for (const [atk, def] of [[0, 2], [1, 3]]) {
    expect(Math.abs(caixas[atk].y - caixas[def].y)).toBeLessThan(1);
    expect(caixas[def].x).toBeGreaterThan(caixas[atk].x + caixas[atk].width - 1);
  }
  for (const n of [0, 1, 2, 3]) await expect(page.locator('.ban-lista').nth(n).locator('li')).toHaveCount(5);
  // o botão mostra todos sem esticar o cartão ao lado, e volta para o top 5 com ele ainda à vista
  await page.getByRole('button', { name: 'Show All', exact: true }).click();
  const pcts = (await page.locator('.ban-lista').first().locator('li b').allTextContents()).map((x) => parseFloat(x));
  expect(pcts.length).toBeGreaterThan(5);
  expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
  expect(Math.min(...pcts)).toBeGreaterThan(0);
  await semSobraNaLargura(page);
  await page.getByRole('button', { name: 'Show Top 5' }).click();
  await expect(page.locator('.ban-lista').first().locator('li')).toHaveCount(5);
  await expect(page.locator('.ban-todos')).toBeInViewport();
  if (!celular()) {
    const tamanho = page.viewportSize();
    for (const width of [1100, tamanho.width]) {
      await page.setViewportSize({ width, height: tamanho.height });
      const antes = (await page.locator('.g-perd').boundingBox()).height;
      await page.locator('.ban-todos').click();
      expect((await page.locator('.g-perd').boundingBox()).height, `${width} px`).toBeLessThanOrEqual(antes + 1);
      await page.locator('.ban-todos').click();
    }
  }
  // o menu leva a Players com todos os mapas (o mapa não vai junto, só tiers, adversários e datas); lá, a tabela dos cinco também abre num mapa só
  await page.locator(celular() ? 'nav.barra' : 'header nav.menu').getByRole('link', { name: 'Players', exact: true }).click();
  await expect(page).toHaveURL(/\/players$/);
  await expect(page.locator('.g-todos table')).toBeVisible();
  const todosOsMapas = await page.locator('.g-todos table').innerText();
  await page.goto(`/players?mapa=${mapa}`);
  await expect(page.locator('.g-todos table')).toBeVisible();
  await expect.poll(() => page.locator('.g-todos table').innerText()).not.toBe(todosOsMapas);

  // "All" é a primeira opção, e é o que abre sem jogador ligado à conta nem escolhido antes: a tabela com os cinco
  await page.evaluate(() => localStorage.removeItem('jogador'));
  await page.goto('/players');
  const opcoes = page.locator('nav.seletor.jogadores a');
  await expect(opcoes.first()).toHaveText('All');
  await expect(opcoes.first()).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.g-jogador')).toHaveCount(0);
  await expect(page.locator('.g-todos tbody tr')).toHaveCount(5);
  await expect(page.locator('.g-todos tfoot')).toContainText('Team');
  await expect(opcoes.first().locator('img')).toHaveAttribute('src', /100t/);
  // o que é do time todo fica em "All": o winrate dos rounds e quem ficou por último, os cinco lado a lado
  await expect(page.locator('.g-todos')).toContainText(/Team Round Winrate \d+%/);
  await expect(page.locator('.g-ultimo tbody tr')).toHaveCount(5);
  await expect(page.locator('.g-ultimo')).toContainText(/Team: \d+ of \d+ rounds won with 1 or 0 players left/);
  // as três pizzas do primeiro duelo: os mesmos números da tabela, a parte de cada um e a mesma cor para o mesmo jogador
  const coluna = async (titulo) => {
    const n = (await page.locator('.g-todos thead th').allInnerTexts()).findIndex((x) => x.trim() === titulo);
    return (await page.locator(`.g-todos tbody tr > :nth-child(${n + 1})`).allInnerTexts()).map(Number);
  };
  // sem foto, o retrato é um desenho com as iniciais: o nome é o último pedaço
  const quem = await page.locator('.g-todos tbody a').evaluateAll((as) => as.map((a) => a.querySelector('span:last-of-type').textContent.trim()));
  const pizzas = page.locator('.g-pizza');
  await expect(pizzas.locator('h2')).toHaveText(['OPK And OPD', 'OPK By Player', 'OPD By Player']);
  const naTabela = { opk: await coluna('OPK'), opd: await coluna('OPD') };
  const soma = (xs) => xs.reduce((s, x) => s + x, 0);
  await expect(pizzas.first().locator('.pizza-leg b')).toHaveText([soma(naTabela.opk), soma(naTabela.opd)].map(String));
  const linhasDe = (n) => pizzas.nth(n).locator('.pizza-leg li').evaluateAll((ls) => ls.map((l) => [l.querySelector('.nome-do-mapa span:last-of-type').textContent.trim(), Number(l.querySelector('b').textContent), l.className]));
  for (const [n, numeros] of [[1, naTabela.opk], [2, naTabela.opd]]) {
    const linhas = await linhasDe(n);
    expect(new Map(linhas.map(([nome, v]) => [nome, v]))).toEqual(new Map(quem.map((nome, i) => [nome, numeros[i]])));
    expect(new Set(linhas.map(([, , cor]) => cor)).size).toBe(5);
    const partes = linhas.filter(([, v]) => v > 0).map(([, v]) => `${Math.round((v / soma(numeros)) * 100)}%`);
    await expect(pizzas.nth(n).locator('.fatia text')).toHaveText(partes);
  }
  expect((await linhasDe(1)).map(([nome, , cor]) => [nome, cor])).toEqual((await linhasDe(2)).map(([nome, , cor]) => [nome, cor]));
  // cada um tem a mesma cor na faixa de jogadores e nas pizzas
  const naFaixa = await opcoes.evaluateAll((as) => as.slice(1).map((a) => [a.querySelector('span:last-of-type').textContent.trim(), a.className]));
  expect(new Map(naFaixa)).toEqual(new Map((await linhasDe(1)).map(([nome, , cor]) => [nome, cor])));
  // o operador mais usado de cada lado, ataque antes: os dois do cartão de cada jogador
  await expect(page.locator('.g-todos th.c-op')).toHaveText(['Most Used Attacker', 'Most Used Defender']);
  const operadoresDe = new Map(await page.locator('.g-todos tbody tr').evaluateAll((ls) => ls.map((l) => [l.querySelector('a span:last-of-type').textContent.trim(), [...l.querySelectorAll('.c-op')].map((c) => c.textContent.trim())])));
  for (const [nome, cor] of naFaixa) {
    await opcoes.filter({ hasText: nome }).click();
    const cartao = page.locator('.g-jhero');
    await expect(cartao.locator('h2')).toHaveText(nome);
    await expect(cartao).toHaveClass(new RegExp(`\\b${cor}\\b`));
    expect(await cartao.locator('.jh-ops .operador').allTextContents()).toEqual(operadoresDe.get(nome));
    const fundo = (l) => l.evaluate((e) => getComputedStyle(e).backgroundImage);
    expect(await fundo(page.locator('nav.seletor.jogadores a[aria-current]'))).toBe(await fundo(cartao));
  }
  await opcoes.first().click();
  // o nome na tabela abre o jogador, e a tabela não fica mais no fim da tela dele; "All" volta para ela, com o lado escolhido
  const daTabela = page.locator('.g-todos tbody a').first();
  const primeiro = (await daTabela.locator('span').last().textContent()).trim();
  await daTabela.click();
  await expect(page.locator('.g-jogador h2').first()).toHaveText(primeiro);
  await expect(page.locator('.g-todos, .g-ultimo, .g-pizza')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText('Team Round Winrate');
  await page.locator('.lado-seg:visible label', { hasText: 'Defense' }).click();
  await opcoes.first().click();
  await expect(page).toHaveURL(/[?&]jogador=todos(&|$)/);
  await expect(page).toHaveURL(/[?&]lado=def(&|$)/);
  await expect(page.locator('.g-todos table')).toBeVisible();
  await expect(page.locator('.g-todos th.c-op')).toHaveText(['Most Used Defender']);
  // a ordem por uma coluna que saiu volta para o Rating, com a seta no título
  await page.locator('.g-todos th.c-op button').click();
  await expect(page.locator('.g-todos th.c-op')).toHaveAttribute('aria-sort', 'ascending');
  await page.locator('.lado-seg:visible label', { hasText: 'Attack' }).click();
  await expect(page.locator('.g-todos th.c-op')).toHaveText(['Most Used Attacker']);
  await expect(page.locator('.g-todos th[aria-sort]')).toHaveText('Rating');
  await page.locator('.lado-seg:visible label', { hasText: 'Defense' }).click();
  await expect(page.locator('.g-jogador')).toHaveCount(0);
  await semSobraNaLargura(page);
  // e fica lembrada, como um jogador
  await page.goto('/players');
  await expect(page.locator('.g-todos table')).toBeVisible();
  const chip = opcoes.nth(2);
  const nome = (await chip.locator('span').last().textContent()).trim();
  await chip.click();
  await expect(page.locator('.g-jogador h2').first()).toHaveText(nome);
  await page.locator('.lado-seg:visible label', { hasText: 'Attack' }).click();
  await expect(page).toHaveURL(/[?&]lado=atk(&|$)/);
  await expect(page.locator('.g-jogador')).toHaveAttribute('data-lado', 'atk');
  await semSobraNaLargura(page);
  // voltando sem nada no endereço, abre no mesmo jogador
  await page.goto('/players');
  await expect(page.locator('.g-jogador h2').first()).toHaveText(nome);
  expect(erros).toEqual([]);
});

// pedido do analista: ao lado do cartão, as tags empilhadas e o Rating em cada mapa; a comparação com o time embaixo do cartão; sem o quadro First Duels; e, no cartão, OPK / OPD no lugar do Trade D%
test('a tela de um jogador: o cartão com KPR e OPK / OPD, as tags empilhadas e o Rating por mapa lado a lado, e os mapas não marcados ficam apagados', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await page.goto('/players?jogador=Pipoca');
  const cartao = page.locator('.g-jhero');
  await expect(cartao.locator('h2')).toHaveText('Pipoca');
  // a ordem do teclado e do leitor de tela é a que se vê
  await expect(cartao.locator('.jh-faixa dt')).toHaveText(['K/D', 'KPR', 'KOST', 'OPK / OPD', 'Survival', 'Objectives']);
  const lugares = await cartao.locator('.jh-faixa > div').evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).map(({ x, y }) => ({ x, y })));
  expect([...lugares].sort((a, b) => (Math.abs(a.y - b.y) > 2 ? a.y - b.y : a.x - b.x))).toEqual(lugares);
  await expect(cartao.locator('.dividida')).toHaveCount(0);
  if (celular()) await page.evaluate(() => document.querySelectorAll('.dobra-cx:not(:checked)').forEach((x) => x.click()));

  // o lugar de cada quadro: no computador, ao lado; no celular, um embaixo do outro
  const caixa = (nome) => page.locator(nome).boundingBox();
  const [doCartao, tags, porMapa, tempo, comparado] = await Promise.all(['.g-jhero', '.jg-tags', '.g-pormapa', '.g-tempo', '.g-radar'].map(caixa));
  if (celular()) {
    const alturas = [doCartao, tags, porMapa, tempo, comparado].map((x) => x.y);
    expect(alturas).toEqual(alturas.toSorted((a, b) => a - b));
  } else {
    for (const [esquerda, direita] of [[doCartao, tags], [tags, porMapa], [tempo, comparado]]) {
      expect(Math.abs(esquerda.y - direita.y)).toBeLessThan(1);
      expect(Math.abs(esquerda.height - direita.height)).toBeLessThan(1);
      expect(direita.x).toBeGreaterThan(esquerda.x + esquerda.width);
    }
  }

  // o First Duels saiu: os números dele ficam no cartão e nas tags
  await expect(page.getByRole('heading', { name: 'First Duels' })).toHaveCount(0);
  await expect(page.locator('.g-jogador > *')).toHaveCount(10);

  // OPK / OPD do cartão, com a OPK Conversion embaixo
  const [opk, opd] = (await cartao.locator('.jh-duelos dd').first().textContent()).split(' / ').map(Number);
  expect(Math.min(opk, opd)).toBeGreaterThan(0);
  await expect(cartao.locator('.jh-duelos .sub b')).toHaveText(`${Math.round((opk / (opk + opd)) * 100)}%`);

  // KPR: o mesmo da comparação com o time
  const kpr = await cartao.locator('.jh-faixa > div').nth(1).locator('dd').first().textContent();
  await expect(page.locator(celular() ? '.compara' : '.radar')).toContainText(kpr);

  // as tags, empilhadas entre o cartão e o Rating By Map (no celular, duas em cada linha): o winrate com o OPK e com o OPD dele e o Rating em cada lado
  const tag = page.locator('.jg-tags .kpi');
  await expect(tag.locator('h2')).toHaveText(['Winrate With OPK', 'Winrate With OPD', 'Attack Rating', 'Defense Rating']);
  const naTela = await tag.evaluateAll((xs) => xs.map((x) => x.getBoundingClientRect()).map(({ x, y }) => [Math.round(x), Math.round(y)]));
  expect([new Set(naTela.map(([x]) => x)).size, new Set(naTela.map(([, y]) => y)).size]).toEqual(celular() ? [2, 2] : [1, 4]);
  await expect(tag.locator('> p')).toHaveText([new RegExp(`^\\d+ of ${opk} rounds$`), new RegExp(`^\\d+ of ${opd} rounds$`), /vs team$/, /vs team$/]);
  for (const [i, n] of [opk, opd].entries()) {
    const ganhos = parseInt(await tag.locator('> p').nth(i).textContent(), 10);
    await expect(tag.locator('.num').nth(i)).toHaveText(`${Math.round((ganhos / n) * 100)}%`);
  }
  await expect(tag.locator('.faisca')).toHaveCount(4);
  // com um lado escolhido, o Rating dele é o do cartão, e a tag do outro lado continua igual, apagada
  const ratings = await tag.locator('.num').allTextContents();
  for (const [n, lado] of [[2, 'atk'], [3, 'def']]) {
    await page.goto(`/players?jogador=Pipoca&lado=${lado}`);
    await expect(cartao.locator('.jh-rating .num')).toHaveText(ratings[n]);
    expect((await tag.locator('.num').allTextContents()).slice(2)).toEqual(ratings.slice(2));
    await expect(page.locator('.jg-tags .kpi.apagado h2')).toHaveText(lado === 'atk' ? 'Defense Rating' : 'Attack Rating');
  }
  await page.goto('/players?jogador=Pipoca');
  await expect(cartao.locator('h2')).toHaveText('Pipoca');
  await expect(page.locator('.jg-tags .kpi.apagado')).toHaveCount(0);
  if (celular()) await page.evaluate(() => document.querySelectorAll('.dobra-cx:not(:checked)').forEach((x) => x.click()));

  // a lista: todos os mapas com o Rating no ataque, na defesa e no total, do maior total para o menor
  const quadro = page.locator('.g-pormapa');
  await expect(quadro.locator('h2')).toContainText('Rating By Map');
  await expect(quadro).not.toContainText('K/D');
  await expect(quadro.locator('.pm-titulos button')).toHaveText(['Map', 'Attack Rating', 'Defense Rating', 'Overall Rating']);
  const naLista = () => quadro.locator('li').evaluateAll((ls) => ls.map((l) => ({ mapa: l.querySelector('strong').textContent, ...Object.fromEntries(['atk', 'def', 'geral'].map((x) => [x, l.querySelector(`.pm-num.${x} b`).textContent])), apagado: l.classList.contains('apagado') })));
  const todos = await naLista();
  expect(todos.length).toBeGreaterThan(4);
  const valores = (lista, x) => lista.map((m) => m[x]).filter((v) => v !== '-').map(Number);
  const doMaior = (lista, x) => expect(valores(lista, x)).toEqual(valores(lista, x).toSorted((a, b) => b - a));
  doMaior(todos, 'geral');
  expect(todos.some((m) => m.apagado)).toBe(false);

  // cada título ordena, o segundo toque inverte, e quem não tem o Rating daquele lado fica no fim
  const seta = (nome) => quadro.locator('.pm-titulos button', { hasText: nome });
  const tocar = (nome) => (celular() ? seta(nome).tap() : seta(nome).click());
  await expect(seta('Overall Rating')).toHaveClass('descending');
  for (const [nome, x] of [['Attack Rating', 'atk'], ['Defense Rating', 'def']]) {
    await tocar(nome);
    await expect(seta(nome)).toHaveClass('descending');
    await expect(seta(nome)).toHaveAccessibleName(`${nome}, Highest Rating first`);
    const agora = await naLista();
    doMaior(agora, x);
    const semRating = agora.map((m) => m[x] === '-');
    expect(semRating).toEqual(semRating.toSorted());
    expect(agora.map((m) => m.mapa).toSorted()).toEqual(todos.map((m) => m.mapa).toSorted());
  }
  await tocar('Defense Rating');
  await expect(seta('Defense Rating')).toHaveClass('ascending');
  expect(valores(await naLista(), 'def')).toEqual(valores(todos, 'def').toSorted((a, b) => a - b));
  // a ordem acompanha de um jogador para o outro e quando a página recarrega
  await tocar('Attack Rating');
  await page.locator('nav.seletor.jogadores a').nth(2).click();
  await expect(cartao.locator('h2')).not.toHaveText('Pipoca');
  await expect(seta('Attack Rating')).toHaveClass('descending');
  await page.reload();
  await expect(seta('Attack Rating')).toHaveClass('descending');
  doMaior(await naLista(), 'atk');

  // com um mapa no filtro, a lista é a mesma, os outros apagados, e os três números dele são os do cartão no total e em cada lado
  const { mapa, geral } = todos[2];
  await page.goto(`/players?jogador=Pipoca&mapa=${mapa}`);
  await expect(cartao.locator('.jh-rating .num')).toHaveText(geral);
  expect(await naLista()).toEqual(todos.map((m) => ({ ...m, apagado: m.mapa !== mapa })));
  await expect(quadro.locator('[aria-current]')).toHaveText([new RegExp(`^${mapa}`)]);
  await semSobraNaLargura(page);
  for (const x of ['atk', 'def']) {
    await page.goto(`/players?jogador=Pipoca&mapa=${mapa}&lado=${x}`);
    await expect(cartao.locator('.jh-rating .num')).toHaveText(todos[2][x]);
    // com um lado, a lista começa por ele, e os outros Ratings continuam ali
    const comLado = await naLista();
    doMaior(comLado, x);
    expect(comLado.find((m) => m.mapa === mapa)).toEqual({ ...todos[2], apagado: false });
  }
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('os nomes dos jogadores ficam todos à vista e o round aberto diz o que é cada coluna', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();

  // nenhum nome escondido fora da tela (no celular eles quebram em linhas)
  await page.goto('/players');
  const nomes = page.locator('nav.seletor.jogadores a');
  await expect(nomes).toHaveCount(6);
  for (const nome of await nomes.all()) await expect(nome).toBeInViewport({ ratio: 1 });
  await semSobraNaLargura(page);

  // no round aberto o "5v5" e a hora têm título, também no celular
  await page.goto('/rounds');
  await page.locator('.lista.rounds a.abre-round').nth(2).click();
  await expect(page.locator('.um-destaque')).toBeVisible();
  await expect(page.locator('.um-tempo .cab-lista .c-hora')).toHaveText('Clock');
  await expect(page.locator('.um-tempo .cab-lista .c-hora')).toBeVisible();
  await expect(page.locator('.um-tempo .cab-lista .c-sit')).toBeVisible();
  // o título fica na mesma coluna das linhas
  const bordas = await page.locator('.um-tempo li.lt .c-sit').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().left)));
  if (!celular()) expect(new Set(bordas).size).toBe(1);
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

test('quem é removido cai sozinho, sem tocar em nada', async ({ page }) => {
  const login = usuario('removido');
  const chefe = await comoChefe();
  await fetch(`${SITE}/api/cadastro`, {
    method: 'POST',
    headers: { Origin: SITE, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nome: 'Rita Removida', papel: 'player', login, senha: SENHA }),
  });
  await chefe.aceitar(login);

  await page.clock.install();
  await page.goto('/');
  await entrar(page, login);
  await expect(page.locator('.g-home')).toBeVisible();

  const { usuarios } = await chefe.pedir('/api/admin/usuarios');
  await chefe.pedir(`/api/admin/usuarios/${usuarios.find((u) => u.login === login).id}/remover`, {});
  // a tela pergunta sozinha de tempos em tempos se há dado novo; a resposta já vem sem sessão
  await page.clock.fastForward('03:00');
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  await expect(page.locator('.g-home')).toHaveCount(0);
});

/** O administrador numa janela à parte, com o mesmo tamanho de tela. */
async function abrirDeAdministrador(browser, login = 'chefe') {
  const { viewport, deviceScaleFactor, isMobile, hasTouch } = test.info().project.use;
  const contexto = await browser.newContext({ baseURL: SITE, viewport, deviceScaleFactor, isMobile, hasTouch });
  const pagina = await contexto.newPage();
  const erros = vigiar(pagina);
  await pagina.goto('/');
  await entrar(pagina, login);
  await expect(pagina.locator('.g-home')).toBeVisible();
  await pagina.goto('/people');
  await expect(pagina.getByRole('heading', { level: 1, name: 'People' })).toBeVisible();
  return { contexto, pagina, erros };
}

const membro = (pagina, login) => pagina.locator('.pe-membro').filter({ has: pagina.locator('summary small', { hasText: login }) });

test('"Updated" segue o relógio do aparelho; em português só o alto da tela muda para dia/mês', async ({ browser }) => {
  const { viewport, deviceScaleFactor, isMobile, hasTouch } = test.info().project.use;
  const vistos = [];
  for (const timezoneId of ['America/Sao_Paulo', 'America/Los_Angeles']) {
    const contexto = await browser.newContext({ baseURL: SITE, viewport, deviceScaleFactor, isMobile, hasTouch, timezoneId });
    const pagina = await contexto.newPage();
    const erros = vigiar(pagina);
    await pagina.goto('/maps/all');
    await entrar(pagina, 'ana');
    await expect(pagina.locator('.m-wdl')).toBeVisible();
    const { conferidaEm } = await pagina.evaluate(() => fetch('/api/dados/situacao').then((r) => r.json()));
    const partes = new Intl.DateTimeFormat('en-US', { timeZone: timezoneId, hourCycle: 'h23', year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(conferidaEm);
    const { month, day, year, hour, minute } = Object.fromEntries(partes.map((x) => [x.type, x.value]));
    vistos.push(hour);
    // perto da meia-noite "hoje" pode virar no meio do teste, e aí a hora sai de propósito
    const selo = (texto) => pagina.getByText(texto).filter({ visible: true });
    await expect(selo(new RegExp(`^Updated ${month}/${day}/${year}( ${hour}:${minute})?$`))).toHaveCount(1);
    const [, ini, fim] = /(\d\d\/\d\d\/\d\d) to (\d\d\/\d\d\/\d\d)/.exec(await pagina.locator('.cabeca-t p').textContent());

    await pagina.getByRole('button', { name: 'BR', exact: true }).click();
    await expect(selo(new RegExp(`^Atualizado em ${day}/${month}/${year}( às ${hour}:${minute})?$`))).toHaveCount(1);
    const virar = (d) => d.replace(/^(\d\d)\/(\d\d)/, '$2/$1');
    await expect(pagina.getByText(`${virar(ini)} a ${virar(fim)}`)).toBeVisible();
    // no resto do site a data continua como na planilha: o mapa mais novo da lista é o fim do período
    await pagina.goto('/vods');
    await expect(pagina.getByText(`${virar(ini)} a ${virar(fim)}`)).toBeVisible();
    await expect(pagina.locator('.vod .vod-dia').first()).toHaveText(fim);
    await semSobraNaLargura(pagina);
    expect(erros).toEqual([]);
    await contexto.close();
  }
  expect(vistos[0]).not.toBe(vistos[1]);
});

test('o aviso de planilha parada: mês/dia em inglês, dia/mês em português, igual ao "Updated" de cima', async ({ page }) => {
  const erros = vigiar(page);
  // o relógio do aparelho duas horas na frente: a última notícia da planilha fica velha
  await page.clock.install({ time: Date.now() + 2 * 60 * 60 * 1000 });
  await page.goto('/');
  await entrar(page, 'chefe');
  await expect(page.locator('.g-home')).toBeVisible();
  const { conferidaEm } = await page.evaluate(() => fetch('/api/dados/situacao').then((r) => r.json()));
  const partes = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', hourCycle: 'h23', year: '2-digit', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(conferidaEm);
  const { month, day, year, hour, minute } = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  await expect(page.getByText(`No sheet update since ${month}/${day}/${year} ${hour}:${minute}`)).toBeVisible();
  await page.getByRole('button', { name: 'BR', exact: true }).click();
  await expect(page.getByText(`Planilha sem envio desde ${day}/${month}/${year} às ${hour}:${minute}`)).toBeVisible();
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
});

// pedido do analista (28/12): "não quero que aparece pra ninguem, só pra mim em algum lugar escondido na aba people"
test('os avisos da planilha só aparecem em People, fechados e só para o dono do site; a data da última atualização, para todos', async ({ page, browser }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  const chefe = await abrirDeAdministrador(browser);
  const telas = ['/', '/maps/all', '/maps?mapa=Villa', '/strats', '/players?jogador=Pipoca', '/players?jogador=todos', '/rounds', '/rounds/table'];
  // quantos rounds entraram numa conta não aparece para ninguém, nem para o administrador (pedido do analista)
  const contagem = /not counted|rounds without|rounds with (?:kills|clock|operators|opponent)|\d with (?:kills|clock|operators|opponent)|last alive unknown|\bfrom \d/i;
  const aviso = /team sheet|sheet warnings|not counted|without strat|without bomb|last alive unknown|in the sheet|no sheet update/i;
  for (const tela of telas) {
    for (const p of [page, chefe.pagina]) {
      await p.goto(tela);
      await expect(p.locator('.rodape-pagina')).toBeAttached();
      // os cartões e listas que o celular traz fechados também contam: vale o texto da página inteira
      await expect(p.locator('main'), tela).not.toContainText(contagem);
      await expect(p.locator('main'), tela).not.toContainText(aviso);
    }
    await expect(page.getByText(/^Updated /).filter({ visible: true }), tela).toHaveCount(1);
  }
  const vice = await abrirDeAdministrador(browser, 'vice');
  for (const p of [chefe.pagina, vice.pagina]) {
    await p.goto('/people');
    await expect(p.locator('.pe-dados .pe-chave')).toBeVisible();
  }
  const estranhos = chefe.pagina.locator('.pe-dados .pe-estranhos');
  await expect(estranhos.locator('li').first()).toBeHidden();
  const [, quantos] = /^Sheet Warnings \((\d+)\)$/.exec(await estranhos.locator('summary').textContent());
  await estranhos.locator('summary').click();
  await expect(estranhos.locator('li').first()).toBeVisible();
  await expect(estranhos.locator('li')).toHaveCount(Number(quantos));
  await semSobraNaLargura(chefe.pagina);
  // outro administrador vê o resto do quadro, e não os avisos
  await vice.pagina.waitForLoadState('networkidle');
  await expect(vice.pagina.locator('main')).not.toContainText('Sheet Warnings');
  await semSobraNaLargura(page);
  expect(erros).toEqual([]);
  for (const { erros: deles, contexto } of [chefe, vice]) {
    expect(deles).toEqual([]);
    await contexto.close();
  }
});

test('percurso completo: pedir acesso, aceitar, ligar ao jogador, ver o jogador, abrir um round, remover', async ({ page, browser }) => {
  const erros = vigiar(page);
  const login = usuario('percurso');
  await page.goto('/');
  await pedirAcesso(page, login);
  await expect(page.getByRole('heading', { name: 'Account Waiting For Approval' })).toBeVisible();

  // o administrador aceita pela tela e liga a conta a um jogador
  const chefe = await abrirDeAdministrador(browser);
  const pedido = chefe.pagina.locator('.pe-esperando li', { hasText: login });
  await pedido.getByRole('button', { name: 'Accept' }).click();
  await expect(pedido).toHaveCount(0);
  const linha = membro(chefe.pagina, login);
  await linha.locator('summary').click();
  await expect(linha.locator('.pe-papel')).toHaveText('Player');
  const escolha = linha.getByRole('combobox', { name: /^Player In The Sheet:/ });
  const jogador = (await escolha.locator('option').nth(3).textContent()).trim();
  await escolha.selectOption(jogador);
  await expect(linha.locator('summary small')).toContainText(jogador);
  await semSobraNaLargura(chefe.pagina);
  await expect(chefe.pagina.locator('.pe-registro li').first()).toContainText(jogador);

  // quem pediu entra sozinho; Players abre no jogador da conta
  await expect(page.locator('.g-home')).toBeVisible({ timeout: 40_000 });
  await page.reload();
  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await menu.getByRole('link', { name: 'Players', exact: true }).click();
  await expect(page.locator('.g-jogador h2').first()).toHaveText(jogador);

  // um round em dois toques, com as kills e o link do vídeo
  await menu.getByRole('link', { name: 'Rounds', exact: true }).click();
  await page.locator('.lista .abre-round').first().click();
  await expect(page).toHaveURL(/\/rounds\/round\?/);
  await expect(page.getByRole('heading', { name: 'Kills And Deaths' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Round data' })).toBeVisible();
  await expect(page.locator('.um-destaque a', { hasText: 'Watch Round' })).toHaveAttribute('href', /^https:\/\//);
  await semSobraNaLargura(page);

  // remover: a tela de quem saiu cai no próximo toque e o servidor não entrega mais nada
  await linha.getByRole('button', { name: 'Remove', exact: true }).click();
  await chefe.pagina.locator('dialog[open]').getByRole('button', { name: 'Remove' }).click();
  await expect(membro(chefe.pagina, login)).toHaveCount(0);
  expect(await situacaoDe(page, '/api/dados')).toBe(401);
  await menu.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  await expect(page.locator('.g-home')).toHaveCount(0);
  await entrar(page, login);
  await expect(page.locator('.g-home')).toHaveCount(0);

  expect(erros).toEqual([]);
  expect(chefe.erros).toEqual([]);
  await chefe.contexto.close();
});

test('pessoas: o dono não tem botão de bloquear nem de remover; link de senha e senha da planilha aparecem uma vez', async ({ browser }) => {
  const vice = await abrirDeAdministrador(browser, 'vice');
  const dono = membro(vice.pagina, 'chefe');
  await dono.locator('summary').click();
  await expect(dono.locator('.pe-papel')).toHaveText('Administrator');
  await expect(dono.getByRole('combobox', { name: /^Player In The Sheet:/ })).toBeVisible();
  await expect(dono.getByRole('combobox', { name: /^Role:/ })).toHaveCount(0);
  for (const nome of ['Block', 'Remove', 'Sign Out Everywhere', 'New Password Link']) {
    await expect(dono.getByRole('button', { name: nome, exact: true })).toHaveCount(0);
  }

  const ana = membro(vice.pagina, 'ana');
  await ana.locator('summary').click();
  await ana.getByRole('button', { name: 'New Password Link' }).click();
  const caixa = vice.pagina.locator('dialog[open]');
  await expect(caixa.locator('input.pe-segredo')).toHaveValue(new RegExp(`^${SITE}/nova-senha`));
  await caixa.getByRole('button', { name: 'Close' }).click();
  await expect(vice.pagina.locator('input.pe-segredo')).toHaveCount(0);

  // gerar outra senha da planilha pede confirmação
  await vice.pagina.getByRole('button', { name: 'Create New Key' }).click();
  await caixa.getByRole('button', { name: 'Cancel' }).click();
  await expect(vice.pagina.locator('input.pe-segredo')).toHaveCount(0);
  await semSobraNaLargura(vice.pagina);
  expect(vice.erros).toEqual([]);
  await vice.contexto.close();
});

test('player ou staff: escolher ao pedir acesso, o administrador ver e mudar, e a conta mostrar', async ({ page, browser }) => {
  const erros = vigiar(page);
  const login = usuario('comissao');
  await page.goto('/');
  // sem escolher a função o pedido não sai
  await page.getByRole('radio', { name: 'Request Access' }).check();
  await page.locator('input[name="nome"]').fill('Ivo Inventado');
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.getByRole('button', { name: 'Send Request' }).click();
  await expect(page.getByRole('alert')).toHaveText('Role: Player or Staff.');
  await semSobraNaLargura(page);
  await page.getByRole('radiogroup', { name: 'Role' }).getByRole('radio', { name: 'Staff' }).check();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Send Request' }).click();
  await expect(page.getByRole('heading', { name: 'Account Waiting For Approval' })).toBeVisible();

  const chefe = await abrirDeAdministrador(browser);
  const pedido = chefe.pagina.locator('.pe-esperando li', { hasText: login });
  await expect(pedido.getByRole('combobox', { name: /^Role:/ })).toHaveValue('staff');
  await semSobraNaLargura(chefe.pagina);
  await pedido.getByRole('button', { name: 'Accept' }).click();
  const linha = membro(chefe.pagina, login);
  await expect(linha.locator('.pe-papel')).toHaveText('Staff');
  await expect(page.locator('.g-home')).toBeVisible({ timeout: 40_000 });
  await page.goto('/account');
  await expect(page.locator('main')).toContainText('Staff');

  // staff não se liga a jogador; mudar para player abre a escolha do jogador
  await linha.locator('summary').click();
  const funcao = linha.getByRole('combobox', { name: /^Role:/ });
  await expect(linha.getByRole('combobox', { name: /^Player In The Sheet:/ })).toHaveCount(0);
  await funcao.selectOption('player');
  await expect(linha.locator('.pe-papel')).toHaveText('Player');
  await expect(linha.getByRole('combobox', { name: /^Player In The Sheet:/ })).toBeVisible();
  // virar administrador pede confirmação; cancelar não muda nada
  const caixa = chefe.pagina.locator('dialog[open]');
  await funcao.selectOption('admin');
  await caixa.getByRole('button', { name: 'Cancel' }).click();
  await expect(funcao).toHaveValue('player');
  await funcao.selectOption('admin');
  await caixa.getByRole('button', { name: 'Change Role' }).click();
  await expect(linha.locator('.pe-papel')).toHaveText('Administrator');
  await funcao.selectOption('staff');
  await caixa.getByRole('button', { name: 'Change Role' }).click();
  await expect(linha.locator('.pe-papel')).toHaveText('Staff');
  await semSobraNaLargura(chefe.pagina);

  await linha.getByRole('button', { name: 'Remove', exact: true }).click();
  await caixa.getByRole('button', { name: 'Remove' }).click();
  await expect(membro(chefe.pagina, login)).toHaveCount(0);
  expect(erros).toEqual([]);
  expect(chefe.erros).toEqual([]);
  await chefe.contexto.close();
});

test('o administrador esconde uma tela e um quadrado dos players: some na hora, e volta', async ({ page, browser }) => {
  const erros = vigiar(page);
  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await page.clock.install();
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(menu.getByRole('link')).toHaveCount(7);

  const chefe = await abrirDeAdministrador(browser);
  const chave = (item, papel = 'Player') => chefe.pagina.getByRole('switch', { name: `${item}: ${papel}`, exact: true });
  try {
    await chefe.pagina.locator('main').getByRole('link', { name: 'Visibility' }).click();
    await expect(chefe.pagina.getByRole('heading', { level: 1, name: 'Visibility' })).toBeVisible();
    await expect(chefe.pagina.getByRole('switch', { checked: false })).toHaveCount(0);
    for (const item of ['Players', 'Maps, Bans', 'Home, Side Winrate']) {
      await chave(item).click();
      await expect(chave(item)).toHaveAttribute('aria-checked', 'false');
    }
    // com a tela escondida, os quadrados dela ficam presos; o Staff continua vendo
    await expect(chave('Players, Duel Map')).toBeDisabled();
    await expect(chave('Players', 'Staff')).toHaveAttribute('aria-checked', 'true');
    await semSobraNaLargura(chefe.pagina);
    await chefe.pagina.reload();
    await expect(chefe.pagina.getByRole('switch', { checked: false })).toHaveCount(1 + 15 + 3);

    // a tela aberta da ana percebe sozinha, sem recarregar
    await page.clock.fastForward('03:00');
    await expect(menu.getByRole('link')).toHaveCount(6);
    await expect(menu.getByRole('link', { name: 'Players' })).toHaveCount(0);
    // Side Winrate escondido na Home: saem os dois cartões e os mapas a trabalhar, que mostram o winrate de cada lado; os outros dois
    // cartões continuam ao lado do gráfico, que passa a ser o de mapas
    await expect(page.locator('#maps-to-work-on')).toHaveCount(0);
    await expect(page.locator('#strats-to-work-on')).toBeVisible();
    await expect(page.locator('.hm-cartoes h2')).toHaveText([/^Map Winrate/, /^OPK Conversion/]);
    await expect(page.locator('.hm-tempo .legenda')).toContainText('Map Winrate');
    await semSobraNaLargura(page);

    // nem pelo endereço
    await page.goto('/players?jogador=Pipoca');
    await expect(page.getByRole('heading', { name: 'Page not available for this account' })).toBeVisible();
    await expect(page.locator('.g-jogador, .g-todos')).toHaveCount(0);
    await page.goto('/maps?mapa=Bank');
    await expect(page.locator('.g-mapa')).toBeVisible();
    await expect(page.locator('.g-bans')).toHaveCount(0);
    await semSobraNaLargura(page);
    // a página de escolher é só do administrador
    await page.goto('/visibility');
    await expect(page.getByRole('switch')).toHaveCount(0);
    expect(await situacaoDe(page, '/api/admin/visao')).toBe(403);

    // o administrador vê tudo, e o registro conta quem escondeu o quê
    await chefe.pagina.goto('/maps?mapa=Bank');
    await expect(chefe.pagina.locator('.g-bans')).toBeVisible();
    await chefe.pagina.goto('/people');
    await expect(chefe.pagina.locator('main')).toContainText('Maps, Bans');

    await chefe.pagina.goto('/visibility');
    for (const item of ['Players', 'Maps, Bans', 'Home, Side Winrate']) await chave(item).click();
    await expect(chefe.pagina.getByRole('switch', { checked: false })).toHaveCount(0);
    await page.goto('/players?jogador=Pipoca');
    await expect(page.locator('.g-jogador')).toBeVisible();
  } finally {
    // o banco é um só para todos os testes: tudo volta a ficar à vista
    const { pedir } = await comoChefe();
    const { escondidos } = await pedir('/api/admin/visao');
    for (const item of escondidos.player) await pedir('/api/admin/visao/mostrar', { papel: 'player', item });
  }
  expect(erros).toEqual([]);
  expect(chefe.erros).toEqual([]);
  await chefe.contexto.close();
});

test('bombs com caixinhas: marca quantos quiser, de um mapa ou de vários, em Rounds e Strats', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  const quantos = async () => Number(/of (\d+)/.exec(await page.locator('.lista.rounds .pe-lista span').textContent())[1]);
  const daUrl = () => new URL(page.url()).searchParams.get('bomb') ?? '';
  const botao = page.locator('button[aria-label^="Bombsite:"]:visible');
  const lista = page.locator('.varios:visible');
  const caixa = (nome, grupo = 'Bombsite') => lista.getByRole('group', { name: grupo, exact: true }).getByRole('checkbox', { name: nome, exact: true });
  const abrir = async (folha = celular()) => {
    if (folha) await page.locator('.bt-filtro:visible, .bt-mais:visible').first().click();
    await botao.click();
    await expect(lista).toBeVisible();
  };
  const fechar = async (folha = celular()) => {
    if (folha) await page.getByRole('button', { name: 'Show Results' }).click();
    else await page.keyboard.press('Escape');
    await expect(lista).toHaveCount(0);
  };
  /** O que está escrito nestas células, sem repetir, com a tela já carregada. */
  const escritos = async (celulas) => {
    await expect(celulas.first()).toBeVisible();
    return [...new Set((await celulas.allTextContents()).map((x) => x.trim()))].sort();
  };
  const nasLinhas = (celula) => escritos(page.locator(`.lista.rounds ol ${celula}`));

  // o link de um bomb só, como era, continua valendo
  await page.goto('/rounds?mapa=Bank');
  const doMapa = await quantos();
  await page.goto('/rounds?mapa=Bank&bomb=%28Bank%29+CEO');
  await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
  const doCeo = await quantos();
  expect(await nasLinhas('.c-bomb')).toEqual(['CEO']);
  await abrir();
  await expect(botao).toHaveText('CEO');
  await expect(caixa('CEO')).toBeChecked();
  // marcar outro soma os rounds dele; a lista continua aberta
  await caixa('Tellers').check();
  await expect(botao).toHaveText('CEO, Tellers');
  expect(daUrl()).toBe('(Bank) CEO,(Bank) Tellers');
  await caixa('CEO').uncheck();
  await expect(botao).toHaveText('Tellers');
  await fechar();
  const doTellers = await quantos();
  expect(await nasLinhas('.c-bomb')).toEqual(['Tellers']);
  await abrir();
  await caixa('CEO').check();
  await fechar();
  expect(await quantos()).toBe(doCeo + doTellers);
  expect(await nasLinhas('.c-bomb')).toEqual(['CEO', 'Tellers']);
  if (celular()) await expect(page.locator('.f-ativos')).toHaveText('Bank, CEO, Tellers');
  await abrir();
  await caixa('Basement').check();
  await expect(botao).toHaveText('3 Bombsites');
  // "All Bombsites" tira todos e fecha a lista
  await lista.getByRole('button', { name: 'All Bombsites' }).click();
  await expect(lista).toHaveCount(0);
  if (celular()) await page.getByRole('button', { name: 'Show Results' }).click();
  expect(daUrl()).toBe('');
  expect(await quantos()).toBe(doMapa);

  // sem um mapa só, os bombs ficam debaixo do nome de cada mapa, e marcar não mexe no filtro de mapas nem tira a lista do lugar
  await page.goto('/rounds');
  await abrir();
  await expect(lista.locator('h3').first()).toHaveText('Bank');
  const antes = await lista.boundingBox();
  await caixa('CEO', 'Bank').check();
  await expect(botao).toHaveText('Bank / CEO');
  if (!celular()) {
    const depois = await lista.boundingBox();
    expect([depois.x, depois.y]).toEqual([antes.x, antes.y]);
  }
  await caixa('Kitchen', 'Kafe').check();
  await expect(caixa('Kitchen', 'Villa')).not.toBeChecked();
  await expect(botao).toHaveText('2 Bombsites');
  await fechar();
  expect(new URL(page.url()).searchParams.get('mapa')).toBeNull();
  const dosDois = await quantos();
  await page.goto('/rounds?bomb=%28Kafe%29+Kitchen');
  expect(await nasLinhas('.c-map .nome strong')).toEqual(['Kafe']);
  expect(await quantos()).toBe(dosDois - doCeo);
  await semSobraNaLargura(page);

  // na faixa presa da janela estreita, o "More Filters" abre a folha, como o botão do celular: a lista abre à vista, e não atrás do pé
  await page.goto('/rounds?mapa=Bank&bomb=%28Bank%29+CEO');
  await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
  if (!celular()) {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.mouse.wheel(0, 700);
    await expect(page.locator('.f-pc .bt-mais')).toBeInViewport({ ratio: 1 });
  }
  await page.locator('.bt-filtro:visible, .bt-mais:visible').first().click();
  const folha = page.locator('dialog.folha[open]');
  await folha.locator('button[aria-label^="Bombsite:"]').click();
  await expect(folha.locator('.varios .adv-item').first()).toBeInViewport({ ratio: 1 });
  await folha.getByRole('checkbox', { name: 'Tellers', exact: true }).check();
  await expect(folha.getByRole('button', { name: 'Show Results' })).toBeInViewport();
  await fechar(true);
  await expect.poll(daUrl).toBe('(Bank) CEO,(Bank) Tellers');
  expect(await quantos()).toBe(doCeo + doTellers);
  if (!celular()) await page.setViewportSize({ width: 1440, height: 900 });

  // em Strats, com um mapa ou com vários: só as strats dos marcados. Os rounds sem bomb de uma strat se tiram pela lista
  const bombsDasStrats = () => escritos(page.locator('.lista-do-lado .strat-bt small'));
  await page.goto('/strats?mapa=Bank&lado=atk');
  await abrir();
  await caixa('CEO').check();
  await caixa('Tellers').check();
  await fechar();
  await expect.poll(daUrl).toBe('(Bank) CEO,(Bank) Tellers');
  expect(await bombsDasStrats()).toEqual(['CEO', 'Tellers']);
  await page.goto('/strats?mapa=Bank,Kafe');
  await abrir();
  await expect(lista.locator('h3')).toHaveText(['Bank', 'Kafe']);
  await caixa('CEO', 'Bank').check();
  await caixa('Kitchen', 'Kafe').check();
  await fechar();
  for (const onde of await bombsDasStrats()) expect(onde).toMatch(/Bank.*CEO|Kafe.*Kitchen/);
  await semSobraNaLargura(page);
  // sem mapa escolhido o filtro está lá do mesmo jeito, no lugar em que fica em Rounds
  await page.goto('/strats');
  await abrir();
  await expect(lista.locator('h3').first()).toHaveText('Bank');
  await fechar();

  // com a faixa presa no alto também: o que entra na fila ao marcar não tira a lista do lugar, e o clique seguinte não cai num round
  if (!celular()) {
    const tamanho = page.viewportSize();
    for (const width of [1366, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/rounds');
      await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
      await page.evaluate(() => window.scrollTo(0, 600));
      await expect(page.locator('.filtros.presa')).toBeVisible();
      await botao.click();
      const onde = await lista.boundingBox();
      for (const nome of ['Basement', 'CEO', 'Tellers']) {
        await caixa(nome, 'Bank').check();
        const agora = await lista.boundingBox();
        expect([nome, agora.x, agora.y]).toEqual([nome, onde.x, onde.y]);
      }
      await expect(botao).toHaveText('3 Bombsites');
      // fechada a lista, a faixa volta a ser uma linha só
      await page.keyboard.press('Escape');
      await expect(lista).toHaveCount(0);
      await expect.poll(async () => (await page.locator('.f-faixa').boundingBox()).height).toBeLessThan(70);
    }
    await page.setViewportSize(tamanho);
  } else {
    // limpar pela folha tira os bombs, o mapa e o lado
    await page.goto('/strats?mapa=Bank&lado=atk');
    await abrir(true);
    await caixa('CEO').check();
    await page.getByRole('button', { name: 'Clear Filters' }).click();
    await expect(botao).toHaveText('All Bombsites');
    await expect(page).not.toHaveURL(/mapa=|lado=|bomb=/);
  }
  expect(erros).toEqual([]);
});

test('da strat para os rounds dela: em Strats, na lista, no round aberto e na tabela, a setinha abre o botão que leva a Rounds já filtrado', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  const ir = page.locator('.ir-aos-rounds');
  const setas = page.locator('.strat-seta > button');
  const quantos = async () => Number(/of (\d+)/.exec(await page.locator('.lista.rounds .pe-lista span').textContent())[1]);
  /** Todas as linhas são da mesma strat, mapa, lado e bomb, e os filtros dizem isso. */
  const soDela = async ({ strat, mapa, lado }) => {
    await expect(page).toHaveURL(/\/rounds\?/);
    const p = new URL(page.url()).searchParams;
    expect([p.get('strat'), p.get('mapa')]).toEqual([strat, mapa]);
    if (lado) expect(p.get('lado')).toBe(lado);
    await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
    const nas = async (celula) => [...new Set((await page.locator(`.lista.rounds ol ${celula}`).allTextContents()).map((x) => x.trim()))];
    expect(await nas('.c-strat')).toEqual([strat]);
    expect(await nas('.c-map .nome strong')).toEqual([mapa]);
    expect(await nas('.c-bomb')).toHaveLength(1);
    // a lista já é a dela: a setinha não teria aonde levar
    await expect(setas).toHaveCount(0);
    if (celular()) await expect(page.locator('.f-ativos')).toContainText(strat);
    else await expect(page.getByLabel('Strat', { exact: true }).first()).toHaveValue(strat);
    await semSobraNaLargura(page);
  };

  // em Strats: a que abre mostra o botão no alto; os filtros comuns vão junto, e o "voltar" cai na mesma strat aberta
  await page.goto('/strats?mapa=Bank&tiers=123&de=2020-01-01');
  const linha = page.locator('.lista-do-lado.atk .strat-bt').first();
  const nome = (await linha.locator('b').textContent()).trim();
  const vezes = Number(await page.locator('.lista-do-lado.atk td.c-vezes').first().textContent());
  await expect(ir).toHaveCount(0);
  await linha.click();
  await expect(ir).toHaveText('Rounds With This Strat');
  await ir.click();
  await soDela({ strat: nome, mapa: 'Bank', lado: 'atk' });
  await expect(page).toHaveURL(/[?&]de=2020-01-01/);
  // os rounds ainda sem tier também aparecem em Rounds
  expect(await quantos()).toBeGreaterThanOrEqual(vezes);
  await page.goBack();
  await expect(page.locator('.lista-do-lado.atk .strat-bt[aria-expanded="true"] b')).toHaveText(nome);
  await expect(page.locator('.lista-do-lado.atk .strat-bt[aria-expanded="true"]')).toBeInViewport();

  // na tabela completa: o balão aparece inteiro por cima dela, fecha com Esc e ao rolar, e leva a Rounds
  await page.goto('/rounds/table');
  const naTabela = setas.nth(3);
  const daTabela = (await naTabela.textContent()).trim();
  const mapaDaTabela = (await naTabela.locator('xpath=ancestor::tr/td[4]').textContent()).trim();
  await naTabela.scrollIntoViewIfNeeded();
  await naTabela.click();
  await expect(ir).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(ir).toHaveCount(0);
  await expect(naTabela).toBeFocused();
  await naTabela.click();
  await expect(ir).toHaveCount(1);
  await page.locator('.crua').evaluate((e) => e.scrollBy(0, 60));
  await expect(ir).toHaveCount(0);
  // o tier não filtra essa aba, então não vai junto; o "voltar" cai na mesma linha da tabela
  await page.goto('/rounds/table?tiers=1');
  await expect(page.locator('.crua tbody tr')).toHaveCount(50);
  const longe = page.locator('.crua tbody tr').nth(40);
  const linhaDeLonge = await longe.textContent();
  await longe.locator('.strat-seta > button').click();
  await ir.click();
  await expect(page.locator('.lista.rounds ol li').first()).toBeVisible();
  await expect(page).not.toHaveURL(/tiers=/);
  await page.goBack();
  await expect(longe).toHaveText(linhaDeLonge);
  await expect(longe.locator('.strat-seta > button')).toBeInViewport();
  await page.goto('/rounds/table');
  await naTabela.click();
  await ir.click();
  await soDela({ strat: daTabela, mapa: mapaDaTabela });
  // os filtros valem também na tabela, e tirar todos volta à lista inteira
  const filtrados = await quantos();
  await page.locator('.pe-tabela a').click();
  await expect(page.locator('.crua tbody tr')).toHaveCount(Math.min(filtrados, 50));
  await page.goto('/rounds');
  expect(await quantos()).toBeGreaterThan(filtrados);

  // na lista, no celular também: o resto da linha continua abrindo o round, e o "voltar" devolve a lista no mesmo lugar
  await expect(page.locator('.lista.rounds ol .c-strat').first()).toBeVisible();
  await page.getByRole('button', { name: 'Show More' }).click();
  const la = page.locator('.lista.rounds ol li').nth(40);
  const daLista = (await la.locator('.c-strat').textContent()).trim();
  const mapaDela = (await la.locator('.c-map .nome strong').textContent()).trim();
  await la.locator('.strat-seta > button').click();
  await expect(page).toHaveURL(/\/rounds$/);
  await expect(ir).toBeInViewport({ ratio: 1 });
  // o balão fica por cima da linha de baixo, que também se toca
  await ir.click();
  await soDela({ strat: daLista, mapa: mapaDela });
  await page.goBack();
  await expect(page.locator('.lista.rounds ol li')).toHaveCount(50);
  await expect(la).toBeInViewport();
  await expect(ir).toHaveCount(0);

  // num round aberto
  await page.locator('.abre-round').first().click();
  await expect(page.locator('.um-destaque')).toBeVisible();
  const doRound = (await setas.textContent()).trim();
  await setas.click();
  await expect(ir).toBeInViewport({ ratio: 1 });
  await semSobraNaLargura(page);
  await ir.click();
  await soDela({ strat: doRound, mapa: new URL(page.url()).searchParams.get('mapa') });

  // o administrador esconde cada um por tipo de conta; sem a lista de rounds, nenhum dos dois teria aonde levar
  const { pedir } = await comoChefe();
  const mudar = (acao, item) => pedir(`/api/admin/visao/${acao}`, { papel: 'player', item });
  const ver = async (caminho, seletor) => {
    await page.goto(caminho);
    await expect(page.locator(seletor).first()).toBeVisible();
  };
  try {
    await mudar('esconder', 'strats.irParaRounds');
    await ver('/strats', '.extremo .strat-bt');
    await page.locator('.extremo.bom.atk .strat-bt').first().click();
    await expect(page.locator('.strat-dentro .strat-rounds li').first()).toBeVisible();
    await expect(ir).toHaveCount(0);
    await ver('/rounds/table', '.strat-seta > button');
    await mudar('esconder', 'rounds.setaDaStrat');
    await ver('/rounds/table', '.crua tbody tr');
    await expect(setas).toHaveCount(0);
    await mudar('mostrar', 'rounds.setaDaStrat');
    await mudar('mostrar', 'strats.irParaRounds');
    // só com o botão dentro, a strat ainda abre; sem a lista de rounds, nem o botão
    await mudar('esconder', 'strats.jogadores');
    await mudar('esconder', 'strats.rounds');
    await ver('/strats', '.extremo button.strat-bt');
    await page.locator('.extremo.bom.atk .strat-bt').first().click();
    await expect(ir).toHaveCount(1);
    await mudar('esconder', 'rounds.lista');
    await ver('/strats', '.extremo .strat-bt');
    await expect(page.locator('button.strat-bt')).toHaveCount(0);
    await ver('/rounds/table', '.crua tbody tr');
    await expect(setas).toHaveCount(0);
  } finally {
    const { escondidos } = await pedir('/api/admin/visao');
    for (const item of escondidos.player) await pedir('/api/admin/visao/mostrar', { papel: 'player', item });
  }
  expect(erros).toEqual([]);
});

test('a setinha das strats: o administrador tira dos players, e nenhuma strat abre, nem por link; o resto da tela fica', async ({ page, browser }) => {
  const erros = vigiar(page);
  const { pedir } = await comoChefe();
  await page.goto('/');
  await entrar(page, 'ana');
  await page.goto('/strats');
  const setas = page.locator('.strat-bt .chev');
  await expect(page.locator('.extremo.bom.atk .strat-bt[aria-expanded="false"]').first()).toBeVisible();
  await page.locator('.extremo.bom.atk .strat-bt').first().click();
  await expect(page.locator('.strat-dentro')).toHaveCount(1);
  const link = page.url();

  const chefe = await abrirDeAdministrador(browser);
  try {
    await chefe.pagina.goto('/visibility');
    const chave = (item, papel = 'Player') => chefe.pagina.getByRole('switch', { name: `Strats, ${item}: ${papel}`, exact: true });
    await chave('Open Strat (Arrow)').click();
    await expect(chave('Open Strat (Arrow)')).toHaveAttribute('aria-checked', 'false');
    // o que há dentro vai junto; o Staff continua abrindo
    for (const item of ['Players By Strat', 'Rounds By Strat', 'Button To Rounds']) await expect(chave(item)).toBeDisabled();
    await expect(chave('Open Strat (Arrow)', 'Staff')).toHaveAttribute('aria-checked', 'true');
    await expect(chave('Strat List')).toHaveAttribute('aria-checked', 'true');
    // o último pedido chegou ao servidor antes de a ana recarregar
    await expect.poll(async () => (await pedir('/api/admin/visao')).escondidos.player).toEqual(['strats.abrir']);

    await page.goto(link);
    await expect(page.locator('.extremo .strat-bt').first()).toBeVisible();
    await expect(page.locator('.lista-de-strats .strat-bt').first()).toBeVisible();
    await expect(setas).toHaveCount(0);
    await expect(page.locator('.strat-dentro, button.strat-bt')).toHaveCount(0);
    await semSobraNaLargura(page);

    // sem a lista, as melhores e as piores ainda abrem
    await pedir('/api/admin/visao/mostrar', { papel: 'player', item: 'strats.abrir' });
    await pedir('/api/admin/visao/esconder', { papel: 'player', item: 'strats.lista' });
    await page.goto('/strats');
    await expect(page.locator('.lista-de-strats')).toHaveCount(0);
    await page.locator('.extremo.ruim.def .strat-bt').first().click();
    await expect(page.locator('.extremo.ruim.def .strat-dentro .strat-rounds li').first()).toBeVisible();

    // o balão dos quadradinhos de Maps só diz a strat a quem vê a de cada round em outro lugar: a aba Strats fechada só dá as somas
    const doBalao = async () => {
      await page.goto('/maps?mapa=Bank');
      const quadrados = page.locator('.g-bombs .destaques .dq').first().locator('.quadrados i');
      await quadrados.first().evaluate((e) => e.scrollIntoView({ block: 'center' }));
      const lidos = [];
      for (const q of await quadrados.all()) {
        await (celular() ? q.tap() : q.hover());
        await expect(q).toHaveClass(/\bativo\b/);
        lidos.push(await page.locator('body > .dica:not(.explica-dica)').locator('b, span').allTextContents());
      }
      return lidos;
    };
    const comStrat = await doBalao();
    expect(comStrat.some((x) => x[3]?.startsWith('Strat: '))).toBe(true);
    for (const item of ['rounds', 'round', 'tabela', 'strats.abrir']) await pedir('/api/admin/visao/esconder', { papel: 'player', item });
    expect(await doBalao()).toEqual(comStrat.map((x) => x.slice(0, 3)));
    // quem só vê os rounds na tabela completa lê a strat lá, e no balão também
    await pedir('/api/admin/visao/mostrar', { papel: 'player', item: 'tabela' });
    for (const item of ['tabela.tracker', 'strats']) await pedir('/api/admin/visao/esconder', { papel: 'player', item });
    expect(await doBalao()).toEqual(comStrat);
  } finally {
    const { escondidos } = await pedir('/api/admin/visao');
    for (const item of escondidos.player) await pedir('/api/admin/visao/mostrar', { papel: 'player', item });
  }
  expect(erros).toEqual([]);
  expect(chefe.erros).toEqual([]);
  await chefe.contexto.close();
});

test('quadrado que volta só aparece com os números; e o que sobra na tela funciona', async ({ page, browser }) => {
  const erros = vigiar(page);
  const { pedir } = await comoChefe();
  const mudar = (acao, ...itens) => Promise.all(itens.map((item) => pedir(`/api/admin/visao/${acao}`, { papel: 'player', item })));
  try {
    await mudar('esconder', 'inicio', 'vods', 'mapas', 'strats', 'rounds.lista', 'round', 'tabela');
    const { escondidos } = await pedir('/api/admin/visao');
    // da tela Players sobra só a tabela do time
    const deUm = ['resumo', 'tags', 'comparado', 'tempo', 'mapaDeDuelos', 'operadores', 'porMapa', 'relogio', 'ganhos', 'situacao', 'duelosDoTime', 'opkDeCada', 'opdDeCada', 'ultimoVivo'].map((q) => `jogadores.${q}`);
    await mudar('esconder', ...deUm);
    expect(escondidos.player).toHaveLength(7);

    await page.clock.install();
    await page.goto('/');
    await entrar(page, 'ana');
    // a Home não abre: o site leva para a primeira tela que a conta vê, com os filtros que valem em todas
    await page.goto('/?p=30&nome=M80&adv=1');
    await expect(page).toHaveURL(/\/maps\/all\?|\/players\?/);
    expect(new URL(page.url()).searchParams.get('nome')).toBe('M80');

    // sem o ranking e sem o gráfico, os três números continuam do tamanho deles, e não esticam até o fim da capa
    await mudar('esconder', 'geral.ranking', 'geral.tempo');
    await page.goto('/maps/all');
    await expect(page.locator('.g-bombs')).toBeVisible();
    await expect(page.locator('.g-rank')).toHaveCount(0);
    for (const alto of await page.locator('.g-kpis .kpi').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().height))) expect(alto).toBeLessThan(220);
    // só sem o ranking, o gráfico vem antes dos bombs, também para quem anda com o Tab
    await mudar('mostrar', 'geral.tempo');
    await page.goto('/maps/all');
    await expect(page.locator('.g-graf ~ .g-bombs')).toHaveCount(1);
    // o winrate com OPK e com OPD some das caixas de cima e da lista de mapas; sem os três números, ficam só as caixas, no mesmo lugar
    await expect(page.locator('.g-numeros > .g-kpis + .g-duelos')).toHaveCount(1);
    await mudar('esconder', 'geral.numeros');
    await page.goto('/maps/all');
    await expect(page.locator('.g-numeros > .g-duelos:only-child')).toBeVisible();
    await mudar('mostrar', 'geral.numeros');
    // o ranking sem o OPK e sem o winrate com OPK e com OPD: só os winrates, nenhum botão para trocar, e um endereço na ordem do OPK cai na ordem de sempre
    await mudar('mostrar', 'geral.ranking');
    await mudar('esconder', 'geral.rankingOpk');
    await page.goto('/maps/all?ordm=opk.desc');
    await expect(page.getByRole('button', { name: /^Overall Winrate, Highest winrate first$/ })).toBeVisible();
    await expect(page.locator('.g-rank .rk-opk')).toHaveCount(0);
    await expect(page.locator('.g-rank .rk-duelo')).not.toHaveCount(0);
    expect((await page.locator('.rk-troca label').allTextContents()).join(' | ')).toBe('Winrate | With OPK/OPD');
    await mudar('esconder', 'geral.duelos');
    await page.goto('/maps/all?ordm=opk.desc');
    await expect(page.locator('.g-rank .rk-pct').first()).toBeVisible();
    await expect(page.locator('.g-rank :is(.rk-opk, .rk-duelo, .rk-troca)')).toHaveCount(0);
    await expect(page.locator('.g-duelos')).toHaveCount(0);
    await expect(page.locator('.g-rank .rk-titulos').getByRole('button', { name: 'Overall Winrate, Highest winrate first' })).toBeVisible();
    await mudar('mostrar', 'geral.rankingOpk', 'geral.duelos');

    // sem a tela de um mapa, a lista por winrate marca o mapa na que junta todos
    await page.goto('/maps/all');
    await page.locator('.g-rank a.rk-linha').filter({ hasText: 'Kafe' }).click();
    await expect(page).toHaveURL(/\/maps\/all\?mapa=Kafe$/);
    await expect(page.locator('.g-mhero h2')).toHaveText('Kafe');

    // com só uma das telas de Maps: a que junta os mapas continua nela com um mapa marcado...
    await page.goto('/maps/all?mapa=Bank');
    await expect(page.locator('.g-mhero h2')).toHaveText('Bank');
    await expect(page).toHaveURL(/\/maps\/all\?mapa=Bank$/);
    // ...e a de um mapa tem sempre um aberto, e a lista troca um pelo outro
    await mudar('mostrar', 'mapas');
    await mudar('esconder', 'geral');
    await page.goto('/maps');
    await expect(page).toHaveURL(/\/maps\?mapa=\w+$/);
    await expect(page.locator('.g-mhero h2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear Filters' })).toHaveCount(0);
    // o aberto não tem para onde desmarcar: a linha dele não é um link, e continua marcada
    await expect(page.locator('.g-rank span.linha-item[aria-current=true]')).toHaveCount(1);
    const umPorVez = await abrirMapas(page);
    await expect(umPorVez.getByRole('checkbox')).toHaveCount(0);
    await umPorVez.getByRole('button', { name: 'Kafe' }).click();
    await expect(page.locator('.g-mhero h2')).toHaveText('Kafe');
    // limpar os outros filtros não troca o mapa aberto
    await page.goto('/maps?mapa=Kafe&p=7');
    if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
    await page.locator(celular() ? 'dialog[open]' : '.f-pc').getByRole('button', { name: 'Clear Filters' }).click();
    await expect(page).toHaveURL(/\/maps\?mapa=Kafe$/);
    await mudar('mostrar', 'geral');
    await mudar('esconder', 'mapas');

    // o nome do jogador não é link quando a tela dele não tem o que mostrar
    await page.goto('/players');
    const tabela = page.locator('.g-todos');
    await expect(tabela.getByText('Pipoca').first()).toBeVisible();
    await expect(tabela.getByRole('link', { name: 'Pipoca' })).toHaveCount(0);

    // o operador mais usado aparece enquanto outro quadrado já mostra operadores (os de Maps); sem nenhum, some
    await expect(tabela.locator('thead th.c-op')).toHaveCount(2);
    await mudar('esconder', 'geral.operadores');
    await page.goto('/players');
    await expect(tabela.getByText('Pipoca').first()).toBeVisible();
    await expect(tabela.locator('.c-op')).toHaveCount(0);
    await expect(tabela.locator('thead th').last()).toHaveText('Objectives');
    await mudar('mostrar', 'geral.operadores');

    // "All" existe enquanto a conta vê algum quadrado do time, e mostra só o que ela vê; sem nenhum, o botão some
    await mudar('esconder', 'jogadores.todos');
    await mudar('mostrar', 'jogadores.ultimoVivo', 'jogadores.resumo');
    await page.goto('/players?jogador=todos');
    await expect(page.locator('.g-ultimo tbody tr')).toHaveCount(5);
    await expect(tabela).toHaveCount(0);
    await expect(page.locator('nav.seletor.jogadores a')).toHaveCount(6);
    // a pizza do time não diz quem fez cada um: ela vem com os números certos mesmo sem mais nada de cada jogador
    await mudar('esconder', 'jogadores.ultimoVivo', 'jogadores.resumo');
    await mudar('mostrar', 'jogadores.duelosDoTime');
    await page.goto('/players?jogador=todos');
    await expect(page.locator('.g-pizza h2')).toHaveText(['OPK And OPD']);
    for (const n of [0, 1]) await expect(page.locator('.g-pizza .pizza-leg b').nth(n)).toHaveText(/^[1-9]\d*$/);
    await mudar('mostrar', 'jogadores.resumo');
    await mudar('esconder', 'jogadores.duelosDoTime');
    await page.goto('/players?jogador=todos');
    await expect(page.locator('nav.seletor.jogadores a')).toHaveCount(5);
    await expect(page.locator('.g-ultimo, .g-todos')).toHaveCount(0);
    await mudar('esconder', 'jogadores.resumo');
    await mudar('mostrar', 'jogadores.todos');

    // sem a lista, o filtro que só escolhe o que ela mostra sai, e o endereço dele não muda os números
    await page.goto('/rounds');
    const faixa = page.locator('.banda .bd-num');
    const numeros = await faixa.innerText();
    await page.goto('/rounds?res=W');
    await expect(faixa).toHaveText(numeros.replace(/\s+/g, ' ').trim(), { useInnerText: true });
    await expect(page.getByText('Any Result')).toHaveCount(0);

    // o quadrado volta: enquanto os números não chegam (ou se não chegarem), ele não aparece zerado
    // os operadores: sem eles em nenhum outro quadrado, os dados que a conta tem não bastam, e a tela pede de novo
    await mudar('esconder', 'geral.operadores');
    await page.goto('/players');
    await expect(tabela).toBeVisible();
    let soltar;
    const espera = new Promise((r) => (soltar = r));
    let pedidos = 0;
    await page.route('**/api/dados', async (rota) => {
      pedidos++;
      if (pedidos === 1) return rota.fulfill({ status: 503, contentType: 'application/json', body: '{"erro":"indisponivel"}' });
      await espera;
      return rota.continue();
    });
    await mudar('mostrar', 'jogadores.operadores');
    for (const vez of [1, 2]) {
      await page.clock.fastForward('03:00');
      await expect.poll(() => pedidos).toBe(vez);
      await page.waitForTimeout(300);
      await expect(page.getByRole('link', { name: 'Pipoca' })).toHaveCount(0);
    }
    soltar();
    await page.getByRole('navigation', { name: 'Player' }).getByRole('link', { name: 'Pipoca' }).click();
    await expect(page.locator('.g-ops .ops tbody tr').first()).toBeAttached();
    await expect(page.locator('.g-ops .sem-grafico')).toHaveCount(0);
    await page.unroute('**/api/dados');
    await semSobraNaLargura(page);

    // conta sem nenhuma tela: nenhuma barra vazia
    await mudar('esconder', 'geral', 'jogadores', 'rounds', 'goals');
    await page.goto('/maps/all');
    await expect(page.getByRole('heading', { name: 'Page not available for this account' })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Main menu' })).toHaveCount(0);

    // na página do administrador: quadrado de tela escondida não muda às cegas, e o erro ao salvar aparece onde a pessoa está
    const chefe = await abrirDeAdministrador(browser);
    await chefe.pagina.goto('/visibility');
    const chave = (item) => chefe.pagina.getByRole('switch', { name: `${item}: Player`, exact: true });
    await expect(chave('Rounds, Round List')).toBeDisabled();
    await expect(chave('Players, Duel Map')).toBeDisabled();
    await expect(chave('Rounds')).toBeEnabled();
    await chefe.pagina.route('**/api/admin/visao/**', (rota) => rota.fulfill({ status: 429, contentType: 'application/json', body: '{"erro":"muitas_tentativas"}' }));
    const ultima = chefe.pagina.getByRole('switch').last();
    await ultima.scrollIntoViewIfNeeded();
    await ultima.click();
    await expect(chefe.pagina.getByRole('alert')).toBeInViewport();
    await chefe.contexto.close();
  } finally {
    const { escondidos } = await pedir('/api/admin/visao');
    await mudar('mostrar', ...escondidos.player);
  }
  expect(erros.filter((e) => !/status of 503/.test(e))).toEqual([]);
});

test('dados da conta: trocar a senha, sair de todos os aparelhos e entrar com a senha nova', async ({ page }) => {
  const erros = vigiar(page);
  const login = usuario('conta');
  const chefe = await comoChefe();
  await page.goto('/');
  await pedirAcesso(page, login);
  await expect(page.getByRole('heading', { name: 'Account Waiting For Approval' })).toBeVisible();
  await chefe.aceitar(login);
  await expect(page.locator('.g-home')).toBeVisible({ timeout: 40_000 });

  await page.locator('.conta').click();
  await page.getByRole('link', { name: 'Account Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Account Settings' })).toBeVisible();
  const nova = 'jacare verde 77 pedras';
  await page.locator('input[name="atual"]').fill('senha errada mesmo');
  await page.locator('input[name="nova"]').fill(nova);
  await page.getByRole('button', { name: 'Change Password' }).click();
  await expect(page.locator('.co-senha [role="alert"]')).toBeVisible();
  await page.locator('input[name="atual"]').fill(SENHA);
  await page.getByRole('button', { name: 'Change Password' }).click();
  await expect(page.locator('.co-senha [role="status"]')).toContainText('Password changed');
  await semSobraNaLargura(page);

  await page.getByRole('button', { name: 'All Devices' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Sign Out' }).click();
  await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
  await semOTime(page);
  expect(await situacaoDe(page, '/api/dados')).toBe(401);
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(nova);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByRole('button', { name: 'Sign In' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // a senha errada de propósito dá um 400 no console: é o esperado
  expect(erros.filter((e) => !/status of 40[0-9]/.test(e))).toEqual([]);
});

// ---------------------------------------------------------------- ver como Staff ou Player

const botaoVerComo = (page) => page.getByRole('button', { name: /^(View As|Ver Como): / });
async function verComo(page, papel) {
  await botaoVerComo(page).click();
  await page.locator('.vc-menu').getByRole('button', { name: papel, exact: true }).click();
  await expect(page.getByRole('button', { name: `View As: ${papel}`, exact: true })).toBeVisible();
  await expect(page.locator('.vc-menu')).toHaveCount(0);
}

test('ver como Staff ou Player: só o administrador tem o botão, o site aparece como o daquela conta, e nada é gravado', async ({ page, browser }) => {
  const erros = vigiar(page);
  const admin = await comoChefe();
  const staff = await admin.criar(usuario('comissao'), 'staff');
  const { goal } = await admin.pedir('/api/goals', { jogador: '-', privado: 'nao', lado: 'ambos', texto: 'Olhar o drone antes de entrar', prazo: '-', anexo: '-' });
  try {
    for (const item of ['jogadores', 'inicio.lados']) await admin.pedir('/api/admin/visao/esconder', { papel: 'player', item });

    // Staff e Player não têm o botão, nem com a escolha de um administrador guardada na aba
    for (const login of [staff, 'ana']) {
      const contexto = await browser.newContext({ ...test.info().project.use });
      await contexto.addInitScript(() => sessionStorage.setItem('ver-como', 'staff'));
      const outra = await contexto.newPage();
      await outra.goto('/');
      await entrar(outra, login);
      await expect(oMenu(outra).getByRole('link')).toHaveCount(login === 'ana' ? 6 : 7);
      await outra.reload();
      await expect(oMenu(outra).getByRole('link')).toHaveCount(login === 'ana' ? 6 : 7);
      await expect(outra.getByRole('button', { name: 'Dark Mode', exact: true })).toBeVisible();
      await expect(outra.locator('.vc, .vc-caixa')).toHaveCount(0);
      await expect(botaoVerComo(outra)).toHaveCount(0);
      await contexto.close();
    }

    await page.goto('/players');
    await entrar(page, 'chefe');
    await expect(page.getByRole('heading', { level: 1, name: 'Players' })).toBeVisible();
    // ao lado do claro / escuro, na mesma linha
    const [lua, olho] = await Promise.all([page.locator('.tema').first().boundingBox(), botaoVerComo(page).boundingBox()]);
    expect(olho.x - (lua.x + lua.width)).toBeGreaterThanOrEqual(2);
    expect(olho.x - (lua.x + lua.width)).toBeLessThanOrEqual(12);
    expect(Math.abs(olho.y + olho.height / 2 - (lua.y + lua.height / 2))).toBeLessThanOrEqual(1);

    // o menu diz a visão de agora, e fecha com Esc e com um toque fora
    await botaoVerComo(page).click();
    await expect(page.locator('.vc-menu button')).toHaveText(['Administrator', 'Staff', 'Player']);
    await expect(page.locator('.vc-menu [aria-current]')).toHaveText('Administrator');
    await semSobraNaLargura(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('.vc-menu')).toHaveCount(0);
    await expect(botaoVerComo(page)).toBeFocused();
    await botaoVerComo(page).click();
    await page.mouse.click(5, 400);
    await expect(page.locator('.vc-menu')).toHaveCount(0);

    // sem rede nada muda, e o menu diz por quê
    await page.route('**/api/eu', (rota) => rota.abort());
    await botaoVerComo(page).click();
    await page.locator('.vc-menu').getByRole('button', { name: 'Player' }).click();
    await expect(page.locator('.vc-menu').getByRole('alert')).toHaveText('No connection');
    await expect(page.getByRole('heading', { level: 1, name: 'Players' })).toBeVisible();
    await page.unroute('**/api/eu');
    await page.keyboard.press('Escape');

    // como Player: a tela que ele não abre dá lugar à primeira dele, sem a tela nem o quadrado escondidos
    await verComo(page, 'Player');
    await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
    await expect(botaoVerComo(page)).toBeFocused();
    await expect(oMenu(page).getByRole('link')).toHaveCount(6);
    await expect(page.locator('.hm-cartoes h2')).toHaveText([/^Map Winrate/, /^OPK Conversion/]);
    const contaDele = page.locator('.conta');
    await contaDele.click();
    await expect(page.locator('.conta-menu a')).toHaveText(['Account Settings']);
    await page.keyboard.press('Escape');

    // continua ao trocar de tela e ao recarregar; em outra aba, ele é ele mesmo
    await oMenu(page).getByRole('link', { name: 'Goals' }).click();
    await expect(cartao(page, 'Olhar o drone')).toBeVisible();
    await expect(cartao(page, 'Olhar o drone').locator('select')).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('button', { name: 'View As: Player', exact: true })).toBeVisible();
    await expect(oMenu(page).getByRole('link')).toHaveCount(6);
    const aba = await page.context().newPage();
    await aba.goto('/players');
    await expect(aba.getByRole('button', { name: 'View As: Administrator', exact: true })).toBeVisible();
    await expect(oMenu(aba).getByRole('link')).toHaveCount(7);
    await aba.close();

    // a janela abre como a do Player, e não grava
    await page.locator('.gl-criar').click();
    await expect(janelaDoGoal(page).getByText('View only. Switch back to Administrator to make changes.')).toBeVisible();
    await expect(janelaDoGoal(page).getByRole('button', { name: 'Create Goal' })).toBeDisabled();
    await janelaDoGoal(page).getByRole('button', { name: 'Cancel' }).click();

    // como Staff: tudo de volta menos o que é do administrador, e o progresso trocado volta ao que era
    await verComo(page, 'Staff');
    await expect(oMenu(page).getByRole('link')).toHaveCount(7);
    const progresso = cartao(page, 'Olhar o drone').locator('select');
    await progresso.selectOption('feito');
    await expect(page.locator('.gl-falha')).toContainText('View only');
    await expect(progresso).toHaveValue('novo');
    expect((await admin.pedir('/api/goals')).goals.find((g) => g.id === goal.id).progresso).toBe('novo');

    // de volta a ele mesmo; de uma tela que só ele abre, a visita começa na primeira tela
    await verComo(page, 'Administrator');
    await contaDele.click();
    await page.locator('.conta-menu').getByRole('link', { name: 'Visibility' }).click();
    await expect(page.getByRole('switch', { checked: false }).first()).toBeVisible();
    await verComo(page, 'Staff');
    await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();

    // sair acaba com a visita: quem entra de novo é o administrador
    await contaDele.click();
    await page.locator('.conta-menu').getByRole('button', { name: 'Sign Out' }).click();
    await entrar(page, 'chefe');
    await expect(page.getByRole('button', { name: 'View As: Administrator', exact: true })).toBeVisible();
    await expect(oMenu(page).getByRole('link')).toHaveCount(7);
  } finally {
    // o banco é um só para todos os testes: tudo volta ao que era
    const { escondidos } = await admin.pedir('/api/admin/visao');
    for (const item of escondidos.player) await admin.pedir('/api/admin/visao/mostrar', { papel: 'player', item });
    await admin.pedir(`/api/goals/${goal.id}/apagar`, {});
  }
  expect(erros.filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);
});

test('o topo do administrador, com o botão a mais, cabe em toda largura, nas duas línguas e em cada visão', async ({ page }) => {
  await page.goto('/');
  await entrar(page, 'chefe');
  await expect(page.locator('.g-home')).toBeVisible();
  for (const papel of ['Administrator', 'Player']) {
    if (papel === 'Player') {
      await page.getByRole('button', { name: 'EN', exact: true }).click();
      await verComo(page, papel);
    }
    for (const lingua of ['EN', 'BR']) {
      await page.getByRole('button', { name: lingua, exact: true }).click();
      for (const width of celular() ? [320, 349, 360, 375, 390, 414, 430, 480, 768] : [900, 940, 1024, 1100, 1160, 1240, 1366, 1440, 1499, 1500, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        const topo = await page.evaluate(() => {
          const lugar = (e) => e.getBoundingClientRect();
          const pecas = ['.topo .logo', 'header nav.menu a', '.idioma', '.tema', '.vc', '.conta'].flatMap((s) => (s === '.tema' ? [document.querySelector(s)] : [...document.querySelectorAll(s)])).filter((e) => e.checkVisibility());
          // abaixo de 350 px o nome do site sai de propósito, e fica só para o leitor de tela
          const aVista = (x) => x.textContent && lugar(x).width > 1 && !(x.closest('.marca-nome') && lugar(x.closest('.marca-nome')).width <= 1);
          return pecas.map((e) => ({ nome: e.className || e.textContent, de: lugar(e).left, ate: lugar(e).right, altura: lugar(e).height, cortado: [...e.querySelectorAll('span')].some((x) => aVista(x) && lugar(x).right > lugar(e).right + 1) }));
        });
        const onde = `${papel} ${lingua} ${width} px`;
        topo.forEach((p, i) => {
          expect(p.de, `${p.nome}, ${onde}`).toBeGreaterThanOrEqual(i ? topo[i - 1].ate - 0.5 : 0);
          expect(p.cortado, `${p.nome} inteiro, ${onde}`).toBe(false);
        });
        expect(topo.at(-1).ate, onde).toBeLessThanOrEqual(width - 8);
        const olho = topo.at(-2);
        expect(Math.min(olho.altura, olho.ate - olho.de), onde).toBeGreaterThanOrEqual(36);
        await expect(page.locator('.vc-nome')).toBeVisible({ visible: papel === 'Player' && width >= 1500 });
        await semSobraNaLargura(page);
      }
    }
  }
});

/** Um botão de verdade ao lado do EN | BR: mesma linha, colado nele, bom de tocar e inteiro dentro da tela. */
async function botaoDoTema(page, nome) {
  const botao = page.getByRole('button', { name: nome, exact: true });
  await expect(botao).toBeVisible();
  await expect(botao).toHaveAttribute('title', nome);
  const [b, lingua] = [await botao.boundingBox(), await page.locator('.idioma').first().boundingBox()];
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(36);
  expect(b.x - (lingua.x + lingua.width)).toBeGreaterThanOrEqual(2);
  expect(b.x - (lingua.x + lingua.width)).toBeLessThanOrEqual(12);
  expect(Math.abs(b.y + b.height / 2 - (lingua.y + lingua.height / 2))).toBeLessThanOrEqual(1);
  expect(b.x + b.width).toBeLessThanOrEqual(page.viewportSize().width - 4);
  await semSobraNaLargura(page);
  return botao;
}
const FUNDO = { claro: 'rgb(244, 246, 251)', escuro: 'rgb(14, 18, 32)' };
const tema = (page) =>
  page.evaluate(() => ({
    fundo: getComputedStyle(document.body).backgroundColor,
    esquema: getComputedStyle(document.documentElement).colorScheme,
    metas: ['color-scheme', 'theme-color'].map((n) => document.querySelector(`meta[name="${n}"]`).content),
  }));
const CLARO = { fundo: FUNDO.claro, esquema: 'light', metas: ['light', '#F4F6FB'] };
const ESCURO = { fundo: FUNDO.escuro, esquema: 'dark', metas: ['dark', '#0E1220'] };

test('claro e escuro: o botão ao lado do EN | BR, a escolha guardada antes e depois de entrar, sem clarão', async ({ browser }) => {
  // o aparelho no escuro não conta: o padrão do site é o claro
  const contexto = await browser.newContext({ ...test.info().project.use, colorScheme: 'dark' });
  // a cor do fundo assim que a página existe, antes de o site montar, e em cada quadro depois
  await contexto.addInitScript(() => {
    window.fundos = [];
    const olhar = () => {
      if (document.body) window.fundos.push(getComputedStyle(document.body).backgroundColor);
      if (performance.now() < 4000) requestAnimationFrame(olhar);
    };
    requestAnimationFrame(olhar);
  });
  const page = await contexto.newPage();
  const erros = vigiar(page);
  await page.goto('/');
  await expect(page.locator('.en-logo')).toBeVisible();
  expect(await tema(page)).toEqual(CLARO);
  await (await botaoDoTema(page, 'Dark Mode')).click();
  expect(await tema(page)).toEqual(ESCURO);

  // recarregar: escuro desde o primeiro quadro, ainda sem o site montado
  await page.reload();
  await expect(page.locator('.en-logo')).toBeVisible();
  expect(await tema(page)).toEqual(ESCURO);
  const fundos = await page.evaluate(() => window.fundos);
  expect(fundos.length).toBeGreaterThan(0);
  expect(new Set(fundos)).toEqual(new Set([FUNDO.escuro]));

  // sem o arquivo que marca o tema antes da pintura, o site ainda abre com a escolha guardada
  await page.route('**/tema.js', (rota) => rota.abort());
  await page.reload();
  await botaoDoTema(page, 'Light Mode');
  expect(await tema(page)).toEqual(ESCURO);
  await page.unroute('**/tema.js');
  expect(erros.splice(0).filter((e) => !/ERR_FAILED/.test(e))).toEqual([]);

  // entrar não muda o tema; o nome do botão segue a língua
  await botaoDoTema(page, 'Light Mode');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  expect(await tema(page)).toEqual(ESCURO);
  await expect(page.locator('.topo .marca')).toHaveAttribute('src', '/marca/100t-escuro.webp');
  // o papel sai no claro, com a logo de lá, e a tela volta ao que era
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('.topo .marca')).toHaveAttribute('src', '/marca/100t.webp');
  expect(await tema(page)).toEqual(CLARO);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('.topo .marca')).toHaveAttribute('src', '/marca/100t-escuro.webp');
  expect(await tema(page)).toEqual(ESCURO);
  await page.getByRole('button', { name: 'BR', exact: true }).click();
  await botaoDoTema(page, 'Modo Claro');

  // em outra aba aberta a troca aparece sozinha
  const outra = await contexto.newPage();
  await outra.goto('/maps');
  await expect(outra.locator('.topo .marca')).toBeVisible();
  expect(await tema(outra)).toEqual(ESCURO);
  await (await botaoDoTema(page, 'Modo Claro')).click();
  expect(await tema(page)).toEqual(CLARO);
  await expect.poll(() => tema(outra)).toEqual(CLARO);
  await expect(outra.getByRole('button', { name: 'Modo Escuro', exact: true })).toBeVisible();
  await expect(outra.locator('.topo .marca')).toHaveAttribute('src', '/marca/100t.webp');
  expect(erros).toEqual([]);
  await contexto.close();
});

test('o botão do tema cabe do celular mais estreito ao monitor, nas duas línguas', async ({ page }) => {
  await page.goto('/');
  const larguras = celular() ? [320, 360, 375, 390, 414] : [900, 1024, 1080, 1280, 1440];
  for (const lingua of ['EN', 'BR']) {
    await page.getByRole('button', { name: lingua, exact: true }).click();
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 800 });
      await botaoDoTema(page, lingua === 'EN' ? 'Dark Mode' : 'Modo Escuro');
    }
  }
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  for (const lingua of ['EN', 'BR']) {
    await page.getByRole('button', { name: lingua, exact: true }).click();
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 800 });
      await botaoDoTema(page, lingua === 'EN' ? 'Dark Mode' : 'Modo Escuro');
      // o que vem antes e depois na mesma linha continua inteiro: nada por cima de nada
      const [marca, idioma, botao, conta] = await Promise.all(['.topo .logo', '.idioma', '.tema', '.conta'].map((s) => page.locator(s).first().boundingBox()));
      expect(idioma.x).toBeGreaterThanOrEqual(marca.x + marca.width);
      expect(conta.x).toBeGreaterThanOrEqual(botao.x + botao.width);
      expect(conta.x + conta.width).toBeLessThanOrEqual(width - 8);
    }
    if (celular()) continue;
    // um nome comprido ao lado da foto encolhe com reticências, em vez de passar da margem
    await page.locator('.conta-nome').evaluate((e) => (e.firstChild.data = 'Maximiliano'));
    for (const width of [1240, 1280, 1320, 1380, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const conta = await page.locator('.conta').boundingBox();
      expect(conta.x + conta.width, `${lingua} ${width}`).toBeLessThanOrEqual(width - 24);
      await semSobraNaLargura(page);
    }
  }
});

// ---------------------------------------------------------------- Goals

const oMenu = (page) => page.locator(celular() ? 'nav.barra' : 'header nav.menu');

/** Entra já na tela dos goals. */
async function abrirGoals(page, login) {
  await page.goto('/goals');
  await entrar(page, login);
  await expect(page.locator('.gl-quadro')).toBeVisible();
}

const cartao = (page, texto) => page.locator('.gl-cartao', { hasText: texto });
/** O bloco do time ("Team Goals") ou a coluna de um jogador. */
const blocoDe = (page, nome) => page.getByRole('region', { name: nome, exact: true });
/** A janela de criar e editar. */
const janelaDoGoal = (page) => page.locator('dialog.gl-janela');

/** O dia daqui a n dias no aparelho de quem olha, como a pessoa escreve: "12/31/30". */
const daquiA = (page, dias) =>
  page.evaluate((n) => {
    const dia = new Date();
    dia.setDate(dia.getDate() + n);
    return [dia.getMonth() + 1, dia.getDate(), dia.getFullYear() % 100].map((x) => String(x).padStart(2, '0')).join('/');
  }, dias);

/** Preenche a janela. `prazo`: o dia escrito; null = "No Due Date". O que não vem fica como está. */
async function preencherGoal(page, { para, privado, lado, texto, prazo }) {
  const janela = janelaDoGoal(page);
  if (para) await janela.getByRole('radiogroup', { name: 'For' }).getByRole('radio', { name: para, exact: true }).check();
  if (privado !== undefined) await janela.getByRole('checkbox', { name: /^Private/ }).setChecked(privado);
  if (lado) await janela.getByRole('radiogroup', { name: 'Side' }).getByRole('radio', { name: lado, exact: true }).check();
  if (texto !== undefined) await janela.getByRole('textbox', { name: 'Goal', exact: true }).fill(texto);
  if (prazo === undefined) return;
  await janela.getByRole('checkbox', { name: 'No Due Date' }).setChecked(prazo === null);
  if (prazo !== null) await janela.getByRole('textbox', { name: 'Due Date' }).fill(prazo);
}

/** Apaga os goals com este texto: o banco é um só para todos os testes. */
async function apagarGoals(marca) {
  const { pedir } = await comoChefe();
  const { goals } = await pedir('/api/goals');
  for (const goal of goals) if (goal.texto.includes(marca)) await pedir(`/api/goals/${goal.id}/apagar`, {});
}

/** Os arquivos nascem no próprio navegador, na hora: uma imagem maior que o limite do site, um vídeo de 1,5 s e um PDF. */
async function fazerArquivos(page) {
  const [imagem, video] = await page.evaluate(async () => {
    const emBase64 = async (blob) => {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let texto = '';
      for (const b of bytes) texto += String.fromCharCode(b);
      return btoa(texto);
    };
    const quadro = document.createElement('canvas');
    const lapis = quadro.getContext('2d');
    [quadro.width, quadro.height] = [3000, 1500];
    lapis.fillStyle = '#2b6';
    lapis.fillRect(0, 0, 1500, 1500);
    const png = await new Promise((r) => quadro.toBlob(r, 'image/png'));

    [quadro.width, quadro.height] = [320, 180];
    const partes = [];
    const gravador = new MediaRecorder(quadro.captureStream(25), { mimeType: 'video/webm;codecs=vp8' });
    gravador.ondataavailable = (e) => partes.push(e.data);
    const acabou = new Promise((r) => (gravador.onstop = r));
    gravador.start(200);
    for (let n = 0; n < 45; n++) {
      lapis.fillStyle = `hsl(${n * 8} 80% 50%)`;
      lapis.fillRect(0, 0, 320, 180);
      await new Promise((r) => setTimeout(r, 33));
    }
    gravador.stop();
    await acabou;
    return [await emBase64(png), await emBase64(new Blob(partes))];
  });
  return {
    imagem: { name: 'Attack plan.png', mimeType: 'image/png', buffer: Buffer.from(imagem, 'base64') },
    video: { name: 'Clip of the round.webm', mimeType: 'video/webm', buffer: Buffer.from(video, 'base64') },
    pdf: { name: 'Guia de "utility" º1.pdf', mimeType: 'application/pdf', buffer: pdf('Utility guide') },
  };
}

/** Cola (Ctrl+V) ou solta (arrastando) um arquivo na janela. */
const largarNaJanela = (page, evento, { name, mimeType, buffer }) =>
  page.evaluate(
    ([tipo, nome, formato, base64]) => {
      const bytes = Uint8Array.from(atob(base64), (x) => x.charCodeAt(0));
      const dados = new DataTransfer();
      dados.items.add(new File([bytes], nome, { type: formato }));
      const alvo = document.querySelector('dialog.gl-janela textarea');
      if (tipo === 'colar') alvo.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dados }));
      else for (const nomeDoEvento of ['dragover', 'drop']) alvo.dispatchEvent(new DragEvent(nomeDoEvento, { bubbles: true, cancelable: true, dataTransfer: dados }));
    },
    [evento, name, mimeType, buffer.toString('base64')],
  );

test('goals: Staff cria com prazo e sem prazo, edita, troca o progresso e apaga; o que outra conta apagou avisa e sai da tela', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('quadro');
  await abrirGoals(page, await chefe.criar(usuario('goals'), 'staff'));
  const janela = janelaDoGoal(page);
  const timeTodo = blocoDe(page, 'Team Goals');
  try {
    // sem texto e sem data não salva, e diz o que falta
    await page.getByRole('button', { name: 'New Goal', exact: true }).first().click();
    await expect(janela.getByRole('heading', { name: 'New Goal' })).toBeVisible();
    await expect(janela.getByRole('radio', { name: 'Team' })).toBeChecked();
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela.getByRole('alert')).toHaveText(['Text missing.', 'Date missing. Set one or check No Due Date.']);
    await preencherGoal(page, { lado: 'Attack', texto: `${marca} um\n\n\ncom link https://exemplo.com/plano.`, prazo: '02/31/30' });
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela.getByRole('alert')).toHaveCount(1);
    const prazo = await daquiA(page, 5);
    await preencherGoal(page, { prazo });
    await expect(janela.getByRole('alert')).toHaveCount(0);
    await expect(janela.getByText('5 Days Left')).toBeVisible();
    await semSobraNaLargura(page);
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);
    const doTime = cartao(timeTodo, `${marca} um`);
    await expect(doTime).toContainText('Attack');
    await expect(doTime).toContainText(prazo);
    await expect(doTime).toContainText('5 Days Left');
    await expect(doTime.getByRole('combobox', { name: 'Progress' })).toHaveValue('novo');
    // o ponto que fecha a frase não entra no link
    await expect(doTime.getByRole('link')).toHaveAttribute('href', 'https://exemplo.com/plano');
    await expect(doTime.getByRole('link')).toHaveAttribute('rel', 'noopener noreferrer');
    await semSobraNaLargura(page);

    // o "+" da coluna abre a janela com o jogador já escolhido
    await blocoDe(page, 'Trovao').getByRole('button', { name: 'New Goal: Trovao' }).click();
    await expect(janela.getByRole('radio', { name: 'Trovao' })).toBeChecked();
    await preencherGoal(page, { lado: 'Defense', texto: `${marca} dois`, prazo: null });
    await expect(janela.getByRole('textbox', { name: 'Due Date' })).toBeDisabled();
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    const doTrovao = cartao(blocoDe(page, 'Trovao'), `${marca} dois`);
    await expect(doTrovao).toContainText('Defense');
    await expect(doTrovao).toContainText('No Due Date');

    // editar: a janela vem com o que estava lá, e o goal muda de coluna
    await doTrovao.getByRole('button', { name: 'Edit Goal' }).click();
    await expect(janela.getByRole('textbox', { name: 'Goal', exact: true })).toHaveValue(`${marca} dois`);
    await expect(janela.getByRole('checkbox', { name: 'No Due Date' })).toBeChecked();
    await expect(janela.getByRole('radio', { name: 'Defense' })).toBeChecked();
    await preencherGoal(page, { para: 'Marmota', lado: 'Both Sides', texto: `${marca} dois mudado`, prazo: await daquiA(page, 1) });
    await janela.getByRole('button', { name: 'Save' }).click();
    await expect(janela).toHaveCount(0);
    const daMarmota = cartao(blocoDe(page, 'Marmota'), `${marca} dois mudado`);
    await expect(daMarmota).toContainText('Both Sides');
    await expect(daMarmota).toContainText('Tomorrow');
    await expect(cartao(page, `${marca} dois`)).toHaveCount(1);

    // o progresso troca no próprio cartão e fica guardado; o feito vai para o fim, dobrado
    await daMarmota.getByRole('combobox', { name: 'Progress' }).selectOption('In Progress');
    await page.reload();
    await expect(daMarmota.getByRole('combobox', { name: 'Progress' })).toHaveValue('andando');
    await daMarmota.getByRole('combobox', { name: 'Progress' }).selectOption('Done');
    await expect(daMarmota).toBeHidden();
    await expect(blocoDe(page, 'Marmota')).toContainText('1 of 1 done');
    await blocoDe(page, 'Marmota').getByText('Done (1)').click();
    await expect(daMarmota).toBeVisible();
    await expect(daMarmota).not.toContainText('Tomorrow');

    // apagar pede confirmação, com o texto à vista
    const caixa = page.locator('dialog.janela[open]');
    await daMarmota.getByRole('button', { name: 'Delete Goal' }).click();
    await expect(caixa).toContainText(`${marca} dois mudado`);
    await caixa.getByRole('button', { name: 'Cancel' }).click();
    await expect(daMarmota).toBeVisible();
    await daMarmota.getByRole('button', { name: 'Delete Goal' }).click();
    await caixa.getByRole('button', { name: 'Delete Goal' }).click();
    await expect(cartao(page, `${marca} dois`)).toHaveCount(0);
    await page.reload();
    await expect(doTime).toBeVisible();
    await expect(cartao(page, `${marca} dois`)).toHaveCount(0);

    // outra conta apaga o goal que está nesta tela: a mudança avisa, e ele sai
    expect(erros).toEqual([]);
    await apagarGoals(`${marca} um`);
    await doTime.getByRole('combobox', { name: 'Progress' }).selectOption('Done');
    await expect(page.getByRole('alert')).toHaveText('Goal already deleted. List updated.');
    await expect(doTime).toHaveCount(0);
    expect(erros.filter((e) => !/status of 404/.test(e))).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: imagem colada, vídeo pelo botão e PDF arrastado; a imagem e o vídeo abrem no site, e o PDF em outra aba', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('anexos');
  await abrirGoals(page, await chefe.criar(usuario('goals.anexos'), 'staff'));
  const arquivos = await fazerArquivos(page);
  const janela = janelaDoGoal(page);
  const enviar = janela.locator('input[type="file"]');
  const pronto = janela.locator('.gl-arquivo.gl-pronto');
  const visor = page.locator('dialog.gl-visor');
  const novo = (jogador) => blocoDe(page, jogador).getByRole('button', { name: /^New Goal/ }).click();
  try {
    // a imagem colada diminui antes de ir; o arquivo recusado diz o que serve e não tira o que já estava lá
    await novo('Team Goals');
    await preencherGoal(page, { texto: `${marca} imagem`, prazo: null });
    await largarNaJanela(page, 'colar', arquivos.imagem);
    await expect(pronto).toContainText('Attack plan.png');
    await enviar.setInputFiles({ name: 'notas.pdf', mimeType: 'application/pdf', buffer: Buffer.from('só um texto, com nome de PDF') });
    await expect(janela.getByRole('alert')).toHaveText('File not accepted. Use an image, a video (MP4, MOV, WebM) or a PDF.');
    await expect(pronto).toContainText('Attack plan.png');
    await semSobraNaLargura(page);
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);

    await novo('Pipoca');
    await preencherGoal(page, { texto: `${marca} video`, prazo: null });
    await enviar.setInputFiles(arquivos.video);
    // Create espera o envio acabar sozinho
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);

    await novo('Cometa');
    await preencherGoal(page, { texto: `${marca} pdf`, prazo: null });
    await largarNaJanela(page, 'soltar', arquivos.pdf);
    await expect(pronto).toContainText(arquivos.pdf.name);
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);

    // a imagem: a miniatura no cartão e, grande, por cima da tela; Esc fecha
    const comImagem = cartao(blocoDe(page, 'Team Goals'), `${marca} imagem`);
    await comImagem.getByRole('button', { name: 'Open Image: Attack plan.png' }).click();
    await expect(visor.locator('img')).toBeInViewport({ ratio: 1 });
    await expect.poll(() => visor.locator('img').evaluate((i) => `${i.naturalWidth} x ${i.naturalHeight}`)).toBe('2400 x 1200');
    await page.keyboard.press('Escape');
    await expect(visor).toHaveCount(0);

    // o vídeo: o primeiro quadro no cartão; aberto, toca na própria página, e o toque fora fecha
    const comVideo = cartao(blocoDe(page, 'Pipoca'), `${marca} video`);
    await comVideo.scrollIntoViewIfNeeded();
    await expect.poll(() => comVideo.locator('video').evaluate((v) => v.readyState)).toBeGreaterThan(0);
    await comVideo.getByRole('button', { name: 'Open Video: Clip of the round.webm' }).click();
    const video = visor.locator('video');
    await expect(video).toHaveAttribute('controls', '');
    await expect.poll(() => video.evaluate((v) => v.currentTime)).toBeGreaterThan(0.3);
    expect(await video.evaluate((v) => `${v.playsInline} ${v.videoWidth} x ${v.videoHeight}`)).toBe('true 320 x 180');
    await visor.locator('.gl-visor-alto > span').click();
    await expect(visor).toHaveCount(0);

    // o PDF vai para outra aba, e a tela dos goals fica onde estava
    const link = cartao(blocoDe(page, 'Cometa'), `${marca} pdf`).getByRole('link', { name: `Open PDF: ${arquivos.pdf.name}` });
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    const endereco = await link.getAttribute('href');
    const daAba = page.context().waitForEvent('response', (r) => r.url().endsWith(endereco));
    const [aba] = await Promise.all([page.context().waitForEvent('page'), link.click()]);
    const resposta = await daAba;
    expect(aba).not.toBe(page);
    expect([200, 206]).toContain(resposta.status());
    expect(resposta.headers()).toMatchObject({ 'content-type': 'application/pdf', 'x-content-type-options': 'nosniff', 'content-disposition': expect.stringMatching(/^inline;.*filename\*=UTF-8''Guia%20de%20%22utility%22%20%C2%BA1\.pdf$/) });
    await aba.close();
    await expect(page).toHaveURL(/\/goals$/);

    // tirar o anexo na edição: o cartão fica sem ele, e o endereço do arquivo não abre mais
    const doVideo = await comVideo.locator('video').evaluate((v) => new URL(v.currentSrc).pathname);
    await comVideo.getByRole('button', { name: 'Edit Goal' }).click();
    await expect(janela.locator('.gl-arquivo')).toContainText('Clip of the round.webm');
    await janela.getByRole('button', { name: 'Remove Attachment' }).click();
    await janela.getByRole('button', { name: 'Save' }).click();
    await expect(janela).toHaveCount(0);
    await expect(comVideo).toBeVisible();
    await expect(comVideo.locator('video')).toHaveCount(0);
    expect(erros).toEqual([]);
    expect(await situacaoDe(page, doVideo)).toBe(404);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: a janela não perde o que foi escrito, nem ao fechar sem querer, nem quando o servidor falha', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('janela');
  await abrirGoals(page, await chefe.criar(usuario('goals.janela'), 'staff'));
  const janela = janelaDoGoal(page);
  const texto = janela.getByRole('textbox', { name: 'Goal', exact: true });
  const aviso = janela.locator('dialog[open]', { hasText: 'Discard Changes' });
  const abrir = () => page.getByRole('button', { name: 'New Goal', exact: true }).first().click();
  try {
    // sem nada escrito: Esc e o toque fora fecham na hora
    await abrir();
    await page.keyboard.press('Escape');
    await expect(janela).toHaveCount(0);
    await abrir();
    await expect(janela).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(janela).toHaveCount(0);

    // com algo escrito: o toque fora não fecha, e Esc e o X perguntam antes
    await abrir();
    await texto.fill(`${marca} comprido`);
    await page.mouse.click(5, 5);
    await expect(texto).toHaveValue(`${marca} comprido`);
    await page.keyboard.press('Escape');
    await expect(aviso).toBeVisible();
    await aviso.getByRole('button', { name: 'Keep Editing' }).click();
    // Esc muitas vezes seguidas: o navegador fecha por conta própria, e a janela volta com o texto. A pergunta não pode ficar por
    // baixo dela: aberta, responde; fechada, o X abre de novo
    for (const vezes of [3, 5]) {
      for (let vez = 0; vez < vezes; vez++) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(30);
      }
      await expect(async () => {
        if (await aviso.isVisible()) await aviso.getByRole('button', { name: 'Keep Editing' }).click({ timeout: 1000 });
        await expect(aviso).toHaveCount(0, { timeout: 1000 });
      }).toPass({ timeout: 15_000 });
      await janela.getByRole('button', { name: 'Close', exact: true }).click();
      await aviso.getByRole('button', { name: 'Keep Editing' }).click();
      await expect(aviso).toHaveCount(0);
    }
    await expect(texto).toBeVisible();
    await expect(texto).toHaveValue(`${marca} comprido`);

    // o servidor falha ao salvar: o texto continua, e salvar de novo funciona
    await preencherGoal(page, { prazo: await daquiA(page, 0) });
    await page.route('**/api/goals', (rota) => (rota.request().method() === 'POST' ? rota.fulfill({ status: 503, contentType: 'application/json', body: '{"erro":"indisponivel"}' }) : rota.continue()));
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela.locator('.gl-form-pe').getByRole('alert')).toBeVisible();
    await expect(texto).toHaveValue(`${marca} comprido`);
    await page.unroute('**/api/goals');
    // o envio do anexo falha: diz o motivo, não salva sem ele, e tenta de novo
    await page.route('**/api/goals/anexos', (rota) => rota.fulfill({ status: 507, contentType: 'application/json', body: '{"erro":"sem_espaco"}' }));
    await janela.locator('input[type="file"]').setInputFiles({ name: 'Guide.pdf', mimeType: 'application/pdf', buffer: pdf('Guide') });
    await expect(janela.locator('.gl-falhou')).toContainText('Attachment storage full.');
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela.locator('.gl-falhou')).toBeInViewport();
    await page.unroute('**/api/goals/anexos');
    await janela.getByRole('button', { name: 'Try Again' }).click();
    await expect(janela.locator('.gl-pronto')).toContainText('Guide.pdf');
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);
    const feito = cartao(page, `${marca} comprido`);
    await expect(feito).toContainText('Today');
    await expect(feito.getByRole('link', { name: 'Open PDF: Guide.pdf' })).toBeVisible();

    // descartar joga fora: a próxima janela vem vazia
    await abrir();
    await texto.fill('não vai');
    await janela.getByRole('button', { name: 'Close', exact: true }).click();
    await aviso.getByRole('button', { name: 'Discard' }).click();
    await expect(janela).toHaveCount(0);
    await abrir();
    await expect(texto).toHaveValue('');
    expect(erros.filter((e) => !/status of 50[37]/.test(e))).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

/** Segura o envio dos anexos até `soltar`: dá para mexer na janela com o arquivo ainda subindo. */
async function segurarEnvio(page) {
  let soltar;
  const solto = new Promise((r) => (soltar = r));
  await page.route('**/pedacos/*', async (rota) => {
    await solto;
    await rota.continue().catch(() => undefined); // o envio pode ter sido abandonado
  });
  return async () => {
    soltar();
    await page.unroute('**/pedacos/*');
  };
}

test('goals: com o anexo ainda subindo dá para desistir do Create, continuar escrevendo e fechar', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('envio');
  await abrirGoals(page, await chefe.criar(usuario('goals.envio'), 'staff'));
  const janela = janelaDoGoal(page);
  const criar = janela.getByRole('button', { name: 'Create Goal' });
  const enviando = janela.getByRole('button', { name: /^Uploading \d+%$/ });
  const pergunta = janela.locator('dialog[open]', { hasText: 'Discard Changes' });
  const guia = { name: 'Guide.pdf', mimeType: 'application/pdf', buffer: pdf('Guide') };
  const comecar = async (texto) => {
    await page.locator('.gl-criar').click();
    await preencherGoal(page, { texto, prazo: null });
    await janela.locator('input[type="file"]').setInputFiles(guia);
    await criar.click();
    await expect(enviando).toBeDisabled();
  };
  const salvos = async () => (await chefe.pedir('/api/goals')).goals.filter((g) => g.texto.includes(marca)).map((g) => [g.texto, g.anexo?.nome]);
  try {
    // Cancel no meio do envio pergunta, e ficar volta a editar: o goal não é salvo sozinho quando o arquivo chega
    let soltar = await segurarEnvio(page);
    await comecar(`${marca} um`);
    await janela.getByRole('button', { name: 'Cancel' }).first().click();
    await pergunta.getByRole('button', { name: 'Keep Editing' }).click();
    await expect(criar).toBeEnabled();
    await soltar();
    await expect(janela.locator('.gl-pronto')).toBeVisible();
    await page.waitForTimeout(400);
    await expect(criar).toBeEnabled();
    expect(await salvos()).toEqual([]);
    await criar.click();
    await expect(janela).toHaveCount(0);
    expect(await salvos()).toEqual([[`${marca} um`, 'Guide.pdf']]);

    // o que é escrito enquanto o arquivo sobe também vale
    soltar = await segurarEnvio(page);
    await comecar(`${marca} dois`);
    await preencherGoal(page, { texto: `${marca} dois mudado` });
    await soltar();
    await expect(janela).toHaveCount(0);
    await expect(cartao(page, `${marca} dois mudado`)).toBeVisible();

    // descartar no meio: a janela fecha na hora, e nada é salvo depois
    soltar = await segurarEnvio(page);
    await comecar(`${marca} fora`);
    await page.keyboard.press('Escape');
    await pergunta.getByRole('button', { name: 'Discard' }).click();
    await expect(janela).toHaveCount(0);
    await soltar();
    await page.waitForTimeout(400);
    expect((await salvos()).map(([texto]) => texto).sort()).toEqual([`${marca} dois mudado`, `${marca} um`]);
    expect(erros).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: ao fechar uma janela, o foco volta para o botão que a abriu ou para o vizinho de quem saiu da tela', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('foco');
  const login = await chefe.criar(usuario('goals.foco'), 'staff');
  // o mais novo fica em cima
  for (const n of ['tres', 'dois', 'um']) await chefe.pedir('/api/goals', { jogador: 'Cometa', privado: 'nao', lado: 'ambos', texto: `${marca} ${n}`, prazo: '-', anexo: '-' });
  await abrirGoals(page, login);
  const janela = janelaDoGoal(page);
  const cometa = blocoDe(page, 'Cometa');
  const botao = (nome, n) => page.getByRole('button', { name: `${nome}: ${marca} ${n}`, exact: true });
  try {
    await page.locator('.gl-criar').focus();
    await page.keyboard.press('Enter');
    await expect(janela).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.gl-criar')).toBeFocused();

    // o goal que muda de coluna leva o foco com ele
    await botao('Edit Goal', 'um').click();
    if (!celular()) expect(await janela.locator('textarea').evaluate((e) => [document.activeElement === e, e.selectionStart === e.value.length])).toEqual([true, true]);
    await preencherGoal(page, { para: 'Marmota' });
    await janela.getByRole('button', { name: 'Save' }).click();
    await expect(cartao(blocoDe(page, 'Marmota'), `${marca} um`)).toBeVisible();
    await expect(botao('Edit Goal', 'um')).toBeFocused();

    // apagado ou feito, o foco vai para o cartão ao lado; sem nenhum, para o "+" do bloco
    await botao('Delete Goal', 'dois').click();
    await page.locator('dialog.janela[open]').getByRole('button', { name: 'Delete Goal' }).click();
    await expect(cartao(page, `${marca} dois`)).toHaveCount(0);
    await expect(botao('Delete Goal', 'tres')).toBeFocused();
    const progresso = cometa.getByRole('combobox', { name: `Progress: ${marca} tres`, exact: true });
    await progresso.focus();
    await progresso.selectOption('In Progress');
    await expect(progresso).toBeFocused();
    await progresso.selectOption('Done');
    await expect(cometa.getByRole('button', { name: 'New Goal: Cometa' })).toBeFocused();

    // na janela, tirar o anexo devolve o foco ao botão de escolher
    await page.keyboard.press('Enter');
    await janela.locator('input[type="file"]').setInputFiles({ name: 'Guide.pdf', mimeType: 'application/pdf', buffer: pdf('Guide') });
    await expect(janela.locator('.gl-pronto')).toBeVisible();
    await janela.getByRole('button', { name: 'Remove Attachment' }).click();
    await expect(janela.getByRole('button', { name: /^Choose File/ })).toBeFocused();
    expect(erros).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: o texto não se perde com o "voltar", nem ao recarregar, nem quando a sessão ou o Staff acabam no meio', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('volta');
  const login = await chefe.criar(usuario('goals.volta'), 'staff');
  const { id } = (await chefe.pedir('/api/admin/usuarios')).usuarios.find((u) => u.login === login);
  await abrirGoals(page, login);
  await oMenu(page).getByRole('link', { name: 'VODs' }).click();
  await expect(page).toHaveURL(/\/vods$/);
  await oMenu(page).getByRole('link', { name: 'Goals' }).click();
  const janela = janelaDoGoal(page);
  const texto = janela.getByRole('textbox', { name: 'Goal', exact: true });
  const pergunta = janela.locator('dialog[open]', { hasText: 'Discard Changes' });
  const abrir = () => page.locator('.gl-criar').click();
  const segura = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  try {
    // sem nada escrito, o "voltar" só fecha a janela; fechada de outro jeito, ela não deixa um "voltar" a mais para trás
    await abrir();
    await expect(janela).toBeVisible();
    expect(await segura()).toBe(false);
    await page.goBack();
    await expect(janela).toHaveCount(0);
    await expect(page).toHaveURL(/\/goals$/);
    await abrir();
    await janela.getByRole('button', { name: 'Cancel' }).first().click();
    await expect(janela).toHaveCount(0);
    await page.waitForTimeout(200);
    await page.goBack();
    await expect(page).toHaveURL(/\/vods$/);
    await page.goForward();
    await expect(page.locator('.gl-quadro')).toBeVisible();

    // com algo escrito, ele pergunta, quantas vezes for; e recarregar também
    await abrir();
    await preencherGoal(page, { para: 'Zebrinha', lado: 'Attack', texto: `${marca} escrito`, prazo: await daquiA(page, 2) });
    expect(await segura()).toBe(true);
    for (let vez = 0; vez < 2; vez++) {
      await page.goBack();
      await expect(pergunta).toBeVisible();
      await expect(page).toHaveURL(/\/goals$/);
      await pergunta.getByRole('button', { name: 'Keep Editing' }).click();
      await expect(pergunta).toHaveCount(0);
    }
    // "voltar" logo depois de "Keep Editing", antes de o navegador avisar que a pergunta fechou: ela aparece de novo, e fica
    await page.goBack();
    for (let vez = 0; vez < 5; vez++) {
      await expect(pergunta).toBeVisible();
      await pergunta.getByRole('button', { name: 'Keep Editing' }).evaluate(async (botao) => {
        await new Promise((r) => requestAnimationFrame(r));
        botao.click();
        window.history.back();
        await new Promise((r) => setTimeout(r, 100));
      });
    }
    await expect(pergunta).toBeVisible();
    await pergunta.getByRole('button', { name: 'Keep Editing' }).click();
    await expect(pergunta).toHaveCount(0);
    await expect(texto).toHaveValue(`${marca} escrito`);

    // a sessão acaba no meio: a entrada diz, e a mesma conta acha a janela como deixou, com o arquivo
    await janela.locator('input[type="file"]').setInputFiles({ name: 'Guide.pdf', mimeType: 'application/pdf', buffer: pdf('Guide') });
    await expect(janela.locator('.gl-pronto')).toBeVisible();
    await page.context().clearCookies();
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(page.getByRole('status')).toHaveText('Session ended.');
    await expect(janela).toHaveCount(0);
    await entrar(page, login);
    await expect(texto).toHaveValue(`${marca} escrito`);
    await expect(janela.getByRole('radio', { name: 'Zebrinha' })).toBeChecked();
    await expect(janela.getByRole('radio', { name: 'Attack' })).toBeChecked();
    await expect(janela.getByText('2 Days Left')).toBeVisible();
    await expect(janela.locator('.gl-pronto')).toContainText('Guide.pdf');
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);
    const salvo = cartao(blocoDe(page, 'Zebrinha'), `${marca} escrito`);
    await expect(salvo.getByRole('link', { name: 'Open PDF: Guide.pdf' })).toBeVisible();

    // salvo, não volta: nem ao sair da tela e entrar de novo
    await oMenu(page).getByRole('link', { name: 'VODs' }).click();
    await oMenu(page).getByRole('link', { name: 'Goals' }).click();
    await expect(salvo).toBeVisible();
    await expect(janela).toHaveCount(0);

    // deixou de ser Staff com o goal de outra pessoa aberto: a janela diz por que não salva, e o texto continua lá
    await chefe.pedir('/api/goals', { jogador: '-', privado: 'nao', lado: 'atk', texto: `${marca} do chefe`, prazo: '-', anexo: '-' });
    await page.reload();
    const doChefe = cartao(page, `${marca} do chefe`);
    await doChefe.getByRole('button', { name: 'Edit Goal' }).click();
    await texto.fill(`${marca} do chefe mudado`);
    await chefe.pedir(`/api/admin/usuarios/${id}/player`, {});
    await janela.getByRole('button', { name: 'Save' }).click();
    await expect(janela.locator('.gl-form-pe').getByRole('alert')).toHaveText('Only the creator, Staff and administrators.');
    await expect(doChefe.locator('.gl-acoes')).toHaveCount(0);
    await expect(salvo.locator('.gl-acoes')).toHaveCount(1);
    await expect(texto).toHaveValue(`${marca} do chefe mudado`);
    expect(erros).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: nome comprido, página rolada e cartões de alturas diferentes não escondem nem esticam nada', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('lugar');
  const login = await chefe.criar(usuario('goals.lugar'), 'staff');
  const nome = 'WhatsApp Image 2030-12-26 at 14.32.10 with a very long name that goes on.png';
  const novo = (texto, jogador = '-') => chefe.pedir('/api/goals', { jogador, privado: 'nao', lado: 'ambos', texto: `${marca} ${texto}`, prazo: '-', anexo: '-' });
  try {
    for (const n of ['um', 'dois', 'tres']) await novo(n);
    for (const n of ['a', 'b', 'c', 'd', 'e']) await novo(n, 'Pipoca');
    await abrirGoals(page, login);
    const { imagem } = await fazerArquivos(page);
    await page.locator('.gl-criar').click();
    await preencherGoal(page, { texto: `${marca} imagem`, prazo: null });
    await largarNaJanela(page, 'colar', { ...imagem, name: nome });
    await janelaDoGoal(page).getByRole('button', { name: 'Create Goal' }).click();
    await expect(cartao(page, `${marca} imagem`)).toBeVisible();

    // o cartão só de texto ao lado do que tem imagem fica com a altura dele: o prazo vem logo depois do texto
    const larguras = celular() ? [390, 768] : [1440, 1024];
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 900 });
      const vaos = await page.locator('.gl-cartao:not(:has(.gl-midia, .gl-pdf)):visible').evaluateAll((c) => c.map((x) => x.querySelector('.gl-prazo').getBoundingClientRect().top - x.querySelector('.gl-texto').getBoundingClientRect().bottom));
      expect(vaos.length).toBeGreaterThan(8);
      for (const vao of vaos) expect(vao, `${width} px`).toBeLessThan(13);
      // "Both Sides" vem com os dois ícones ou, no cartão estreito, sem nenhum: um só seria o de um lado
      const icones = await page.locator('.gl-lado-ambos .gl-lado:visible').evaluateAll((l) => l.map((x) => [...x.querySelectorAll('svg')].filter((i) => i.checkVisibility()).length));
      expect(icones.filter((n) => n === 1), `${width} px`).toEqual([]);
      // e nenhum bloco fica por cima do outro
      const caixas = await page.locator('.gl-cartao:visible, .gl-cab').evaluateAll((c) => c.map((x) => x.getBoundingClientRect().toJSON()));
      for (const [i, a] of caixas.entries()) for (const b of caixas.slice(i + 1)) expect(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `${width} px: ${JSON.stringify([a, b])}`).toBe(true);
      await semSobraNaLargura(page);
    }

    // a imagem grande, com o nome comprido: nada passa da tela, e o X continua à mão
    const visor = page.locator('dialog.gl-visor');
    for (const width of celular() ? [360, 390] : [1440]) {
      await page.setViewportSize({ width, height: 800 });
      await cartao(page, `${marca} imagem`).getByRole('button', { name: /^Open Image/ }).click();
      await expect.poll(() => visor.locator('img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
      expect(await visor.evaluate((v) => v.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expect(visor.locator('img')).toBeInViewport({ ratio: 1 });
      await expect(visor.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
      await visor.getByRole('button', { name: 'Close' }).click();
      await expect(visor).toHaveCount(0);
    }

    // no meio da página, com os filtros presos no alto, o aviso aparece embaixo deles
    await page.setViewportSize({ width: larguras[0], height: 800 });
    const ultimo = cartao(page, `${marca} a`);
    await ultimo.scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 200);
    await expect(page.locator('.filtros.presa')).toBeVisible();
    await apagarGoals(`${marca} a`);
    await ultimo.getByRole('combobox').selectOption('In Progress');
    const aviso = page.getByRole('alert');
    await expect(aviso).toHaveText('Goal already deleted. List updated.');
    await expect(page.locator('.filtros.presa')).toBeVisible();
    const tampado = await aviso.evaluate((e) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return [top + 3, (top + bottom) / 2, bottom - 3].map((y) => e.contains(document.elementFromPoint((left + right) / 2, y)));
    });
    expect(tampado).toEqual([true, true, true]);
    expect(erros.filter((e) => !/status of 404/.test(e))).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: sem a planilha a tela funciona, e quem saiu dela continua com os goals dele', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('fora');
  const login = await chefe.criar(usuario('goals.fora'), 'staff');
  const janela = janelaDoGoal(page);
  try {
    // o site novo: nenhum dado da planilha e nenhum goal
    await page.route('**/api/dados', (rota) => rota.fulfill({ status: 404, contentType: 'application/json', body: '{"erro":"sem_dados"}' }));
    await page.route('**/api/goals', (rota) => (rota.request().method() === 'GET' ? rota.fulfill({ json: { goals: [] } }) : rota.continue()));
    await page.goto('/goals');
    await entrar(page, login);
    await expect(page.locator('.gl-quadro h2')).toHaveText(['Team']);
    await expect(blocoDe(page, 'Team Goals')).toContainText('No goals');
    await page.getByRole('button', { name: 'New Goal', exact: true }).click();
    await expect(janela.getByRole('checkbox', { name: /^Private/ })).toHaveCount(0);
    await expect(janela.getByRole('radiogroup', { name: 'For' }).getByRole('radio')).toHaveCount(1);
    await expect(janela.getByRole('radio', { name: 'Team' })).toBeChecked();
    await preencherGoal(page, { texto: `${marca} time`, prazo: null });
    await page.unroute('**/api/goals');
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(cartao(blocoDe(page, 'Team Goals'), `${marca} time`)).toBeVisible();
    await page.unroute('**/api/dados');

    // um nome que não está na planilha: a coluna vem no fim, sem o "+", e a janela de editar vem com ele marcado
    await chefe.pedir('/api/goals', { jogador: 'Fulano', privado: 'nao', lado: 'atk', texto: `${marca} antigo`, prazo: '-', anexo: '-' });
    // e o mesmo jogador com outras maiúsculas é o mesmo jogador
    await chefe.pedir('/api/goals', { jogador: 'TROVAO', privado: 'nao', lado: 'atk', texto: `${marca} maiusculo`, prazo: '-', anexo: '-' });
    await page.reload();
    await expect(page.locator('.gl-quadro h2')).toHaveText(['Team', 'Pipoca', 'Trovao', 'Zebrinha', 'Marmota', 'Cometa', 'Fulano']);
    const fulano = blocoDe(page, 'Fulano');
    await expect(fulano.getByRole('button', { name: /^New Goal/ })).toHaveCount(0);
    await fulano.getByRole('button', { name: 'Edit Goal' }).click();
    await expect(janela.getByRole('radio', { name: 'Fulano' })).toBeChecked();
    await janela.getByRole('button', { name: 'Cancel' }).first().click();
    await expect(janela).toHaveCount(0);
    await cartao(blocoDe(page, 'Trovao'), `${marca} maiusculo`).getByRole('button', { name: 'Edit Goal' }).click();
    await expect(janela.getByRole('radio', { name: 'Trovao' })).toBeChecked();
    await expect(janela.getByRole('radio', { name: 'Fulano' })).toHaveCount(0);
    expect(erros.filter((e) => !/status of 404/.test(e))).toEqual([]);
  } finally {
    await apagarGoals(marca);
  }
});

test('goals: o Player lê os dos outros sem mexer; os filtros de jogador e de lado ficam no endereço', async ({ page }) => {
  const erros = vigiar(page);
  await abrirGoals(page, 'ana');
  const blocos = page.locator('.gl-quadro').getByRole('region');
  const textos = page.locator('.gl-quadro > section .gl-texto:visible, .gl-colunas .gl-texto:visible');

  // o time primeiro e os jogadores na ordem da planilha; dá para criar, e nada nos goals dos outros é de mexer
  await expect(blocos.locator('h2')).toHaveText(['Team', 'Pipoca', 'Trovao', 'Zebrinha', 'Marmota', 'Cometa']);
  await expect(page.getByRole('button', { name: /^New Goal/ })).toHaveCount(7);
  await expect(page.locator('main select, .gl-acoes')).toHaveCount(0);

  // o prazo mais perto primeiro e os sem prazo no fim; o vencido em destaque; o feito dobrado, sem ser atrasado
  await expect(blocoDe(page, 'Team Goals').locator('.gl-prazo')).toHaveText([/\d Days Left$/, /\d\d Days Left$/, 'No Due Date']);
  await expect(cartao(page, 'Three new entry routes')).toContainText('Overdue');
  await expect(page.locator('.gl-resumo')).toContainText('1 overdue');
  const feito = cartao(page, 'Hold the first minute');
  await expect(feito).toBeHidden();
  await blocoDe(page, 'Pipoca').getByText('Done (1)').click();
  await expect(feito).toBeVisible();
  await expect(feito).not.toContainText('Overdue');
  await semSobraNaLargura(page);

  // os anexos abrem também para o Player
  await page.getByRole('button', { name: 'Open Image: Bank attack plan.png' }).click();
  await expect.poll(() => page.locator('.gl-visor img').evaluate((i) => i.naturalWidth)).toBe(960);
  await page.getByRole('dialog', { name: 'Bank attack plan.png' }).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.gl-visor')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Open PDF: Utility guide.pdf' })).toHaveAttribute('target', '_blank');

  // o lado: o goal dos dois lados vale nos dois
  const lado = page.locator('.lado-seg:visible');
  await lado.getByRole('radio', { name: 'Attack' }).check();
  await expect(page).toHaveURL(/[?&]glado=atk(&|$)/);
  await expect(textos).toHaveText([/^Take map control/, /^Win 55%/, /^Three new entry routes/, /^Study the utility/]);
  await lado.getByRole('radio', { name: 'Defense' }).check();
  await expect(textos.filter({ hasText: 'Take map control' })).toHaveCount(0);
  await expect(textos.filter({ hasText: 'Call every rotation' })).toHaveCount(1);

  // os jogadores, com o time entre eles: vários de uma vez, e continuam depois de recarregar
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  else await page.getByRole('button', { name: 'Players: All Players' }).click();
  const lista = page.locator(celular() ? 'dialog[open]' : '.f-pc');
  for (const nome of ['Team', 'Zebrinha']) await lista.getByRole('checkbox', { name: nome, exact: true }).click();
  if (celular()) await page.getByRole('button', { name: 'Show Results' }).click();
  else await page.keyboard.press('Escape');
  await expect(blocos.locator('h2')).toHaveText(['Team', 'Zebrinha']);
  await semSobraNaLargura(page);
  await page.reload();
  await expect(blocos.locator('h2')).toHaveText(['Team', 'Zebrinha']);
  await expect(textos).toHaveText([/^Win 55%/, /^Call every rotation/, /^Review the last five/]);

  // sem nada para mostrar, o quadro de quem foi escolhido continua na tela
  await page.goto('/goals?gpara=Marmota&glado=atk');
  await expect(blocos.locator('h2')).toHaveText(['Marmota']);
  await expect(blocoDe(page, 'Marmota')).toContainText('No goals');
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  await page.getByRole('button', { name: 'Clear Filters' }).filter({ visible: true }).first().click();
  if (celular()) await page.getByRole('button', { name: 'Show Results' }).click();
  await expect(page).toHaveURL(/\/goals$/);
  await expect(blocos).toHaveCount(6);
  expect(erros).toEqual([]);
});

/** Os quadros da aba Goals: o cabeçalho de cada bloco e, embaixo dele, os cartões. */
async function cartoesEmbaixo(page) {
  const blocos = await page.locator('.gl-time, .gl-coluna').evaluateAll((l) =>
    l.map((b) => ({ nome: b.querySelector('h2').textContent, cab: b.querySelector('.gl-cab').getBoundingClientRect().toJSON(), cartoes: [...b.querySelectorAll('.gl-cartao')].filter((c) => c.checkVisibility()).map((c) => c.getBoundingClientRect().toJSON()) })),
  );
  for (const { nome, cab, cartoes } of blocos)
    for (const c of cartoes) {
      expect(c.top, nome).toBeGreaterThan(cab.bottom);
      expect([c.left >= cab.left - 1, c.right <= cab.right + 1], nome).toEqual([true, true]);
    }
  // no alto do cartão, o lado, o "Private" e os botões de mexer: nada por cima de nada, nem para fora
  const altos = await page.locator('.gl-cartao:visible').evaluateAll((l) => l.map((c) => [c, ...c.querySelectorAll('.gl-lado, .gl-privado, .gl-acoes button')].map((x) => x.getBoundingClientRect().toJSON())));
  for (const [cartao, ...pecas] of altos)
    for (const [i, a] of pecas.entries()) {
      expect(a.left >= cartao.left && a.right <= cartao.right, JSON.stringify([cartao, a])).toBe(true);
      for (const b of pecas.slice(i + 1)) expect(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, JSON.stringify([a, b])).toBe(true);
    }
  return blocos;
}

test('goals: sem goal nenhum os quadros aparecem do mesmo jeito; o do time fica embaixo do nome, com um ou com vários', async ({ page }) => {
  const erros = vigiar(page);
  const responder = async (daVez) => {
    const goals = daVez.map((jogador, i) => ({ id: `falso${i}`, jogador, privado: jogador !== null, lado: jogador ? 'ambos' : 'atk', texto: `Goal ${i}`, prazo: null, progresso: 'novo', anexo: null, criadoEm: i, criadoPor: 'Chefe', feitoEm: null, mexe: i % 2 === 0 || jogador !== null }));
    await page.unroute('**/api/goals');
    await page.route('**/api/goals', (rota) => rota.fulfill({ json: { goals } }));
    await page.reload();
    await expect(page.locator('.gl-quadro h2')).toHaveText(['Team', 'Pipoca', 'Trovao', 'Zebrinha', 'Marmota', 'Cometa']);
  };
  try {
    await abrirGoals(page, 'ana');
    await responder([]);
    await expect(page.locator('.gl-quem p')).toHaveText(Array(6).fill('No goals'));
    await expect(page.locator('.gl-mais')).toHaveCount(6);
    await expect(page.locator('.gl-coluna .avatar')).toHaveCount(5);
    const vazios = await cartoesEmbaixo(page);
    await semSobraNaLargura(page);
    for (const n of [1, 2, 6]) {
      await responder([...Array(n).fill(null), 'Pipoca']);
      for (const width of celular() ? [360, 390, 768] : [1920, 1440, 1024, 900]) {
        await page.setViewportSize({ width, height: 900 });
        const [time] = await cartoesEmbaixo(page);
        expect(time.cartoes, `${n} em ${width} px`).toHaveLength(n);
        // com ou sem os botões de mexer, o texto começa na mesma altura nos cartões da mesma linha
        const textos = await page.locator('.gl-time .gl-cartao').evaluateAll((l) => l.map((c) => c.querySelector('.gl-texto').getBoundingClientRect().top - c.getBoundingClientRect().top));
        expect(new Set(textos.map(Math.round)).size, `${n} em ${width} px`).toBe(1);
        await semSobraNaLargura(page);
      }
      await page.setViewportSize(celular() ? { width: 390, height: 844 } : { width: 1280, height: 720 });
    }
    // o cabeçalho do time não muda de tamanho por ter goals
    await responder([null]);
    await page.setViewportSize(celular() ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    const [um] = await cartoesEmbaixo(page);
    await responder([]);
    const [zero] = await cartoesEmbaixo(page);
    expect([um.cab.width, um.cab.height].map(Math.round)).toEqual([zero.cab.width, zero.cab.height].map(Math.round));
    expect(vazios).toHaveLength(6);
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  expect(erros).toEqual([]);
});

test('goals: o Player cria o dele; o privado só aparece para Staff, administradores, o próprio jogador e quem criou', async ({ page, browser }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const marca = usuario('privado');
  const janela = janelaDoGoal(page);
  const [autor, doJogador, outro, staff] = [
    await chefe.criar(usuario('goals.autor'), 'player', 'Zebrinha'),
    await chefe.criar(usuario('goals.dono'), 'player', 'Trovao'),
    await chefe.criar(usuario('goals.outro'), 'player', 'Pipoca'),
    await chefe.criar(usuario('goals.staff'), 'staff'),
  ];
  /** O que outra conta vê, num navegador só dela. */
  const comoOutra = async (login, olhar) => {
    const contexto = await browser.newContext();
    const dela = await contexto.newPage();
    const errosDela = vigiar(dela);
    await abrirGoals(dela, login);
    await olhar(dela);
    expect(errosDela).toEqual([]);
    await contexto.close();
  };
  try {
    await abrirGoals(page, autor);
    // o do time é de todos: a janela só pergunta quando é para um jogador
    await page.getByRole('button', { name: 'New Goal', exact: true }).click();
    const caixinha = janela.getByRole('checkbox', { name: /^Private/ });
    await expect(janela.getByRole('radio', { name: 'Team' })).toBeChecked();
    await expect(caixinha).toHaveCount(0);
    await preencherGoal(page, { para: 'Trovao', texto: `${marca} secreto`, prazo: null });
    // a frase diz pelo nome todos os que vão ver, e quem cria é um deles
    await expect(caixinha).toHaveAccessibleName('Private (Only Staff, Trovao And Zebrinha Can See)');
    await preencherGoal(page, { para: 'Zebrinha' });
    await expect(caixinha).toHaveAccessibleName('Private (Only Staff And Zebrinha Can See)');
    await preencherGoal(page, { para: 'Trovao' });
    await expect(caixinha).not.toBeChecked();
    await preencherGoal(page, { privado: true });
    // com nomes compridos a frase quebra, e a caixa cresce com ela
    const sobraNaCaixa = await janela.locator('.gl-form-meio > .cx-item').evaluate((e) => {
      const nome = e.querySelector('.cx-nome');
      const antes = nome.textContent;
      nome.textContent = 'Private (Only Staff, Trovao And Zebrinha Can See) '.repeat(4);
      const [caixa, texto] = [e, nome].map((x) => x.getBoundingClientRect());
      nome.textContent = antes;
      return Math.min(texto.top - caixa.top, caixa.bottom - texto.bottom);
    });
    expect(sobraNaCaixa).toBeGreaterThanOrEqual(6);
    // na tela de notebook, com cinco colunas, um nome de nove letras fica numa linha só
    const linhasDoNome = await page.locator('.gl-coluna .gl-quem h2').first().evaluate((h) => {
      const antes = h.textContent;
      h.textContent = 'Montebelo';
      const trecho = document.createRange();
      trecho.selectNodeContents(h);
      const linhas = trecho.getClientRects().length;
      h.textContent = antes;
      return linhas;
    });
    expect(linhasDoNome).toBe(1);
    await semSobraNaLargura(page);
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    await expect(janela).toHaveCount(0);
    const secreto = cartao(blocoDe(page, 'Trovao'), `${marca} secreto`);
    await expect(secreto.locator('.gl-privado')).toHaveText('Private');
    await expect(secreto.locator('.gl-privado')).toHaveAttribute('title', 'Private (Only Staff, Trovao And Zebrinha Can See)');
    await expect(secreto.locator('.gl-acoes')).toHaveCount(1);

    // e um do time, criado pelo "+" do bloco, que todos veem
    await blocoDe(page, 'Team Goals').getByRole('button', { name: 'New Goal: Team' }).click();
    await preencherGoal(page, { texto: `${marca} do time`, prazo: null });
    await janela.getByRole('button', { name: 'Create Goal' }).click();
    const doTime = cartao(blocoDe(page, 'Team Goals'), `${marca} do time`);
    await expect(doTime).toBeVisible();
    await expect(doTime.locator('.gl-privado')).toHaveCount(0);

    await Promise.all([
      comoOutra(outro, async (p) => {
        await expect(cartao(p, `${marca} do time`)).toBeVisible();
        await expect(cartao(p, `${marca} do time`).locator('.gl-acoes, select')).toHaveCount(0);
        await expect(cartao(p, `${marca} secreto`)).toHaveCount(0);
        expect(await p.evaluate(() => fetch('/api/goals').then((r) => r.text()))).not.toContain(`${marca} secreto`);
      }),
      comoOutra(doJogador, async (p) => {
        await expect(cartao(p, `${marca} secreto`)).toBeVisible();
        await expect(cartao(p, `${marca} secreto`).locator('.gl-privado')).toHaveAttribute('title', 'Private (Only Staff, Trovao And Zebrinha Can See)');
        await expect(cartao(p, `${marca} secreto`).locator('.gl-acoes, select')).toHaveCount(0);
      }),
      comoOutra(staff, async (p) => {
        await expect(cartao(p, `${marca} secreto`)).toBeVisible();
        await expect(cartao(p, `${marca} secreto`).locator('.gl-acoes')).toHaveCount(1);
        await cartao(p, `${marca} secreto`).getByRole('button', { name: 'Edit Goal' }).click();
        await expect(janelaDoGoal(p).getByRole('checkbox', { name: /^Private/ })).toHaveAccessibleName('Private (Only Staff, Trovao And Zebrinha Can See)');
        await preencherGoal(p, { para: 'Zebrinha' });
        await expect(janelaDoGoal(p).getByRole('checkbox', { name: /^Private/ })).toHaveAccessibleName('Private (Only Staff And Zebrinha Can See)');
      }),
    ]);

    // passar para o time tira o "privado"; voltar para o jogador traz de volta o que estava marcado
    await secreto.getByRole('button', { name: 'Edit Goal' }).click();
    await expect(caixinha).toBeChecked();
    await preencherGoal(page, { para: 'Team' });
    await expect(caixinha).toHaveCount(0);
    await preencherGoal(page, { para: 'Trovao' });
    await expect(caixinha).toBeChecked();
    await preencherGoal(page, { privado: false });
    await janela.getByRole('button', { name: 'Save' }).click();
    await expect(janela).toHaveCount(0);
    await expect(secreto.locator('.gl-privado')).toHaveCount(0);
    await comoOutra(outro, (p) => expect(cartao(p, `${marca} secreto`)).toBeVisible());

    // outra pessoa marca como privado com a janela aberta: salvar só o texto não desfaz
    await secreto.getByRole('button', { name: 'Edit Goal' }).click();
    await expect(caixinha).not.toBeChecked();
    const { goals } = await chefe.pedir('/api/goals');
    await chefe.pedir(`/api/goals/${goals.find((g) => g.texto === `${marca} secreto`).id}`, { jogador: 'Trovao', privado: 'sim', lado: 'ambos', texto: `${marca} secreto`, prazo: '-', anexo: '-' });
    await preencherGoal(page, { texto: `${marca} secreto, corrigido` });
    await janela.getByRole('button', { name: 'Save' }).click();
    await expect(janela).toHaveCount(0);
    await expect(secreto).toContainText('corrigido');
    await expect(secreto.locator('.gl-privado')).toHaveCount(1);

    // quem criou troca o progresso e apaga
    await secreto.getByRole('combobox', { name: 'Progress' }).selectOption('In Progress');
    await page.reload();
    await expect(secreto.getByRole('combobox', { name: 'Progress' })).toHaveValue('andando');
    await secreto.getByRole('button', { name: 'Delete Goal' }).click();
    await page.locator('dialog.janela[open]').getByRole('button', { name: 'Delete Goal' }).click();
    await expect(secreto).toHaveCount(0);

    // os goals dos outros não têm botões: o foco pula para o próximo que é dele e, sem nenhum, para o "+", com a página parada
    const corpo = (n) => ({ jogador: 'Zebrinha', privado: 'nao', lado: 'ambos', texto: `${marca} ${n}`, prazo: '-', anexo: '-' });
    for (const n of ['A', 'B', 'C', 'D']) {
      if ('AC'.includes(n)) await chefe.pedir('/api/goals', corpo(n));
      else expect(await page.evaluate((c) => fetch('/api/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }).then((r) => r.status), corpo(n))).toBe(201);
    }
    await page.reload();
    const progresso = (n) => blocoDe(page, 'Zebrinha').getByRole('combobox', { name: `Progress: ${marca} ${n}`, exact: true });
    await progresso('D').focus();
    await progresso('D').selectOption('Done');
    await expect(progresso('B')).toBeFocused();
    await page.evaluate(() => window.scrollBy(0, 120));
    const rolagem = await page.evaluate(() => window.scrollY);
    await progresso('B').selectOption('Done');
    await expect(blocoDe(page, 'Zebrinha').getByRole('button', { name: 'New Goal: Zebrinha' })).toBeFocused();
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - rolagem)).toBeLessThan(60);
  } finally {
    await apagarGoals(marca);
  }
  expect(erros).toEqual([]);
});

test('o cartão do jogador mostra os goals dele, "feitos / total", e leva aos goals dele; quem não vê os dos jogadores não vê o número', async ({ page, browser }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const admin = await abrirDeAdministrador(browser);
  const numero = page.locator('.jh-goals');
  let vez = 0;
  /** Os goals que o servidor devolve nesta tela: o banco é um só para todos os testes, e outros criam e apagam ao mesmo tempo. */
  const responder = async (daVez) => {
    const dia = (n) => page.evaluate((d) => { const x = new Date(); x.setDate(x.getDate() + d); return [x.getFullYear(), x.getMonth() + 1, x.getDate()].map((v) => String(v).padStart(2, '0')).join('-'); }, n);
    const goals = await Promise.all(
      daVez.map(async ([jogador, prazo, progresso]) => ({ id: `falso${++vez}`, jogador, privado: false, mexe: false, lado: 'ambos', texto: 'x', prazo: prazo === null ? null : await dia(prazo), progresso, anexo: null, criadoEm: vez, criadoPor: 'Chefe', feitoEm: progresso === 'feito' ? vez : null })),
    );
    await page.unroute('**/api/goals');
    await page.route('**/api/goals', (rota) => rota.fulfill({ json: { goals } }));
  };
  try {
    await page.goto('/players');
    await entrar(page, await chefe.criar(usuario('goals.cartao'), 'player', 'Zebrinha'));
    await expect(page.locator('.jh-nome h2')).toHaveText('Zebrinha');

    await responder([['Zebrinha', 2, 'novo']]);
    await page.reload();
    await expect(numero).toHaveText('Goals0 / 1');
    await expect(numero).toHaveAccessibleName('Goals: 0 of 1 done');

    // o de hoje, os sem prazo e os feitos contam; o que passou do prazo, os do time e os dos outros não
    await responder([['Zebrinha', 0, 'andando'], ['ZEBRINHA', null, 'feito'], ['Zebrinha', null, 'novo'], ['Zebrinha', -1, 'novo'], ['Zebrinha', -3, 'feito'], [null, 4, 'novo'], ['Pipoca', null, 'feito']]);
    await page.reload();
    await expect(numero).toHaveText('Goals1 / 3');
    await page.getByRole('navigation', { name: 'Player' }).getByRole('link', { name: 'Pipoca' }).click();
    await expect(numero).toHaveText('Goals1 / 1');
    await semSobraNaLargura(page);
    await numero.click();
    await expect(page).toHaveURL(/\/goals\?gpara=Pipoca$/);
    await expect(page.locator('.gl-quadro h2')).toHaveText(['Pipoca']);
    await page.unroute('**/api/goals');

    const { ok } = await chefe.pedir('/api/admin/visao/esconder', { papel: 'player', item: 'goals.jogadores' });
    expect(ok).not.toBe(false);
    await page.goto('/players?jogador=Pipoca');
    await expect(page.locator('.jh-nome h2')).toHaveText('Pipoca');
    await expect(numero).toHaveCount(0);
    // Staff e administradores continuam vendo os de todos
    await admin.pagina.goto('/players?jogador=Pipoca');
    await expect(admin.pagina.locator('.jh-goals')).toHaveText(/^Goals\d+ \/ \d+$/);
  } finally {
    await chefe.pedir('/api/admin/visao/mostrar', { papel: 'player', item: 'goals.jogadores' });
  }
  expect(erros).toEqual([]);
  expect(admin.erros).toEqual([]);
  await admin.contexto.close();
});

/** O dia de hoje (mais ou menos alguns), no relógio do aparelho, "2026-12-31". */
const diaDoAparelho = (page, n = 0) => page.evaluate((d) => { const x = new Date(); x.setDate(x.getDate() + d); return [x.getFullYear(), x.getMonth() + 1, x.getDate()].map((v) => String(v).padStart(2, '0')).join('-'); }, n);

test('Home: o Player vê os goals dele e os do time, o Staff os de todos; o prazo mais perto primeiro, e o botão leva à aba', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const quadro = page.locator('.hg');
  const nomes = quadro.locator('.hg-lista b');
  const responder = async (daVez) => {
    const goals = await Promise.all(daVez.map(async ([jogador, prazo, progresso = 'novo'], i) => ({ id: `falso${i}`, jogador, privado: jogador === 'Zebrinha', mexe: false, lado: ['atk', 'def', 'ambos'][i % 3], texto: `Goal ${i}`, prazo: prazo === null ? null : await diaDoAparelho(page, prazo), progresso, anexo: null, criadoEm: i, criadoPor: 'Chefe', feitoEm: progresso === 'feito' ? i : null })));
    await page.unroute('**/api/goals');
    await page.route('**/api/goals', (rota) => rota.fulfill({ json: { goals } }));
    await page.reload();
    await expect(quadro).toBeVisible();
  };
  const VARIOS = [['Pipoca', 0], ['ZEBRINHA', 9], [null, 1], ['Zebrinha', null], ['Zebrinha', -2], [null, null, 'feito'], ['Trovao', 3], ['Cometa', null], [null, 5], ['Marmota', 4], ['Pipoca', null]];
  try {
    await page.goto('/');
    await entrar(page, await chefe.criar(usuario('home.player'), 'player', 'Zebrinha'));
    await expect(quadro).toBeVisible();
    await responder(VARIOS);
    await expect(quadro).toContainText('1 overdue');
    await expect(nomes).toHaveText(celular() ? ['Team', 'Team', 'ZEBRINHA'] : ['Team', 'Team', 'ZEBRINHA', 'Zebrinha']);
    await expect(quadro.locator('.gl-falta').nth(1)).toHaveText('Tomorrow');
    if (!celular()) await expect(quadro.locator('.hg-lista li').last().locator('.gl-cadeado')).toHaveAttribute('title', 'Private (Only Staff And Zebrinha Can See)');
    await expect(quadro.locator('.hg-lista li').first().locator('.gl-cadeado')).toHaveCount(0);
    await semSobraNaLargura(page);
    // sem nada aberto para esta conta: o quadro diz, e os quatro de baixo continuam na mesma linha, terminando juntos
    await responder([['Pipoca', 0], [null, null, 'feito']]);
    await expect(quadro).toContainText('No Open Goals');
    if (!celular()) {
      const quatro = await page.locator('.hm-baixo > section').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()));
      expect(quatro).toHaveLength(4);
      expect(new Set(quatro.map((x) => [x.top, x.bottom].map(Math.round).join())).size).toBe(1);
      const [goals, agenda] = quatro.slice(2);
      expect(goals.width).toBeGreaterThan(agenda.width);
    }
    await quadro.getByRole('link', { name: 'All Goals' }).click();
    await expect(page).toHaveURL(/\/goals$/);

    // o servidor falhou: o quadro diz e deixa tentar de novo, e o resto da Home continua
    await page.unroute('**/api/goals');
    await page.route('**/api/goals', (rota) => rota.fulfill({ status: 500, json: { erro: { codigo: 'interno' } } }));
    await page.goto('/');
    await expect(quadro.getByRole('alert')).toContainText('Goals failed to load.');
    await expect(page.locator('.ht-mapas li').first()).toBeVisible();
    await page.unroute('**/api/goals');
    await quadro.getByRole('button', { name: 'Try Again' }).click();
    await expect(quadro.getByRole('alert')).toHaveCount(0);
    await expect(nomes.first()).toBeVisible();

    await page.locator('.conta').click();
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await entrar(page, await chefe.criar(usuario('home.staff'), 'staff'));
    await expect(quadro).toBeVisible();
    await responder(VARIOS);
    await expect(nomes).toHaveText(['Pipoca', 'Team', 'Trovao', 'Marmota'].slice(0, celular() ? 3 : 4));
    await quadro.getByRole('link', { name: 'All 10 Goals' }).click();
    await expect(page).toHaveURL(/\/goals$/);
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  expect(erros.filter((e) => !/status of 500/.test(e))).toEqual([]);
});

test('Home: a agenda mostra o dia com as horas de começar e de acabar, as setas trocam o dia, e o que não chegou só o administrador vê', async ({ page }) => {
  const erros = vigiar(page);
  const chefe = await comoChefe();
  const quadro = page.locator('.ha');
  const eventos = quadro.locator('.ha-lista li');
  const responder = async (agenda) => {
    await page.unroute('**/api/agenda');
    await page.route('**/api/agenda', (rota) => rota.fulfill({ json: { agenda } }));
    await page.reload();
    await expect(page.locator('.hm-tempo')).toBeVisible();
  };
  const as = (n, hora, minuto = 0) => page.evaluate(([d, h, m]) => { const x = new Date(); return new Date(x.getFullYear(), x.getMonth(), x.getDate() + d, h, m).getTime(); }, [n, hora, minuto]);
  const com = async (n, titulo, de, ate) => ({ titulo, inicio: await as(n, ...de), fim: await as(n, ...ate) });
  const umaAgenda = async (lista, resto = {}) => ({ eventos: lista, de: await diaDoAparelho(page, -1), ate: await diaDoAparelho(page, 15), recebidaEm: await page.evaluate(() => Date.now()), ...resto });
  try {
    await page.goto('/');
    await entrar(page, await chefe.criar(usuario('home.agenda'), 'player', 'Trovao'));
    await expect(quadro).toBeVisible();
    const hoje = await diaDoAparelho(page);
    await responder(await umaAgenda([{ titulo: 'Media Day', de: hoje, ate: hoje }, await com(0, 'Scrim vs Lobos', [14], [17]), await com(0, 'VOD Review', [18, 30], [19, 15]), await com(2, 'Team Meeting', [20], [21]), { ...(await com(-1, 'Flight', [22], [23])), fim: await as(0, 1) }]));
    // o que começou ontem diz só até quando vai: com a hora de começar, pareceria de hoje à noite
    await expect(eventos).toHaveText(['Media DayAll Day', 'FlightUntil 01:00', 'Scrim vs Lobos14:00 to 17:00', 'VOD Review18:30 to 19:15']);
    await semSobraNaLargura(page);
    // só o dia escolhido, e nada do que vem depois. No computador a agenda é uma coluna estreita, em pé
    await responder(await umaAgenda([await com(0, 'DZ 5 maps', [17], [22]), await com(2, 'Team Meeting', [20], [21]), await com(4, 'SSG 3 maps', [17], [20])]));
    await expect(eventos).toHaveText(['DZ 5 maps17:00 to 22:00']);
    await expect(quadro).not.toContainText('Team Meeting');
    for (const largura of celular() ? [] : [1440, 1280, 1024, 900]) {
      await page.setViewportSize({ width: largura, height: 900 });
      const caixa = await quadro.boundingBox();
      expect(caixa.width).toBeLessThan(340);
      expect(caixa.width).toBeLessThan(caixa.height + 40);
      await semSobraNaLargura(page);
    }
    if (!celular()) await page.setViewportSize({ width: 1440, height: 900 });
    // de um a cinco eventos aparecem todos, inteiros, mesmo com o maior nome que o Google Agenda manda
    const nomes = ['SCRIM '.repeat(20).trim(), 'Scrim vs Spacestation Gaming Academy', 'SSG 3 maps', 'VOD Review', 'Team Meeting'];
    const doDia = await Promise.all(nomes.map((nome, i) => com(0, nome, [12 + i], [12 + i, 45])));
    for (const quantos of [1, 2, 3, 5]) {
      await responder(await umaAgenda(doDia.slice(0, quantos)));
      await expect(eventos).toHaveCount(quantos);
      const passam = await quadro.evaluate((q) => {
        const caixa = q.getBoundingClientRect();
        const passa = (e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1;
        const sai = (e) => e.getBoundingClientRect().bottom > caixa.bottom || e.getBoundingClientRect().right > caixa.right;
        return [...q.querySelectorAll('li, li *')].filter((e) => passa(e) || sai(e)).map((e) => e.textContent);
      });
      expect(passam).toEqual([]);
    }
    await responder(await umaAgenda([await com(2, 'Team Meeting', [20], [21])]));
    await expect(quadro).toContainText('Nothing Scheduled Yet');
    const dia = quadro.locator('.ha-dia strong');
    await expect(dia).toHaveText('Today');
    const seguinte = quadro.getByRole('button', { name: 'Next Day' });
    await seguinte.click();
    await expect(dia).toHaveText('Tomorrow');
    await expect(quadro).toContainText('Nothing Scheduled Yet');
    await seguinte.click();
    await expect(dia).toHaveText(/^(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day$/);
    await expect(eventos).toHaveText(['Team Meeting20:00 to 21:00']);
    // o dia do meio volta para hoje; para trás, só até ontem
    await quadro.locator('.ha-dia').click();
    await expect(dia).toHaveText('Today');
    await quadro.getByRole('button', { name: 'Previous Day' }).click();
    await expect(dia).toHaveText('Yesterday');
    await expect(quadro.getByRole('button', { name: 'Previous Day' })).toBeDisabled();

    // dia cheio: os primeiros, e um botão com o resto
    const cheio = await Promise.all(Array.from({ length: 11 }, (_, i) => com(0, `Block ${i + 1}`, [8 + i], [8 + i, 45])));
    await responder(await umaAgenda(cheio));
    const cabem = 4;
    await expect(eventos).toHaveCount(cabem);
    const alturas = () => page.locator('.hm-baixo > section').evaluateAll((es) => es.map((e) => Math.round(e.getBoundingClientRect().height)));
    // os goals chegam depois da agenda, e a linha cresce com eles: só com eles na tela a altura é a de verdade
    await expect(page.locator('.hg-osso')).toHaveCount(0);
    const fechada = await alturas();
    await quadro.getByRole('button', { name: `${11 - cabem} More` }).click();
    await expect(eventos).toHaveCount(11);
    // aberta, a lista rola por dentro: crescendo, esticaria os outros quadros, que estão na mesma linha
    if (!celular()) {
      expect(await alturas()).toEqual(fechada);
      // e mostra de cara o primeiro que estava escondido
      await expect(eventos.nth(cabem)).toBeInViewport({ ratio: 1 });
    }
    await semSobraNaLargura(page);

    // agenda não ligada, ou que parou antes de hoje: o quadro some para o time e fala com o administrador
    const parada = await umaAgenda([], { de: await diaDoAparelho(page, -20), ate: await diaDoAparelho(page, -4), recebidaEm: await as(-5, 12) });
    await responder(null);
    await expect(quadro).toHaveCount(0);
    await responder(parada);
    await expect(quadro).toHaveCount(0);
    await semSobraNaLargura(page);
    // sem agenda, o quadro nem aparece enquanto a resposta não vem: apareceria e sumiria a cada visita
    await page.route('**/api/dados/situacao', async (rota) => {
      const resposta = await rota.fetch();
      await rota.fulfill({ response: resposta, json: { ...(await resposta.json()), agendaAte: null } });
    });
    await page.unroute('**/api/agenda');
    const pedido = page.waitForRequest('**/api/agenda');
    await page.route('**/api/agenda', () => undefined);
    await page.reload();
    await pedido;
    await expect(page.locator('.hm-tempo')).toBeVisible();
    await expect(quadro).toHaveCount(0);
    await page.unroute('**/api/dados/situacao');
    await page.unroute('**/api/agenda');
    await page.locator('.conta').click();
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await entrar(page, 'chefe');
    await expect(quadro).toBeVisible();
    await responder(null);
    await expect(quadro).toContainText('Google Calendar Not Connected Yet');
    await responder(parada);
    await expect(quadro).toContainText('No calendar update since');
  } finally {
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  }
  expect(erros).toEqual([]);
});

test('Home: o dedo que rola por cima do gráfico não troca a semana; os nomes dos goals, das strats e dos mapas ficam inteiros em toda largura', async ({ page }) => {
  const erros = vigiar(page);
  const goal = (id, jogador, lado, prazo) => ({ id, jogador, lado, texto: 'Win 55% of the rounds in the next ten scrims.', prazo, anexo: null, progresso: 'novo', criadoEm: 1, mudadoEm: 1, feitoEm: null });
  await page.goto('/');
  const [amanha, longe] = [await diaDoAparelho(page, 1), await diaDoAparelho(page, 12)];
  await page.route('**/api/goals', (rota) => rota.fulfill({ json: { goals: [goal('a', null, 'ambos', amanha), goal('b', 'Zebrinha', 'ambos', amanha), goal('c', 'Marmota', 'ambos', longe)] } }));
  await entrar(page, 'chefe');

  const semana = page.locator('.hm-numeros strong');
  const ultima = await semana.textContent();
  const primeira = page.locator('.hm-tempo .graf-coluna').first();
  await primeira.dispatchEvent('pointerover', { pointerType: 'touch', bubbles: true });
  await expect(semana).toHaveText(ultima);
  await primeira.dispatchEvent('pointerover', { pointerType: 'mouse', bubbles: true });
  await expect(semana).not.toHaveText(ultima);

  await expect(page.locator('.hg-alto b')).toHaveCount(3);
  for (const largura of celular() ? [360, 390, 430] : [900, 1023, 1024, 1200, 1240, 1280, 1366, 1920]) {
    await page.setViewportSize({ width: largura, height: 900 });
    const fora = () =>
      page.evaluate(() => {
        const passa = (e) => e.scrollWidth > e.clientWidth + 1;
        const saiDoBloco = [...document.querySelectorAll('.hg-alto :is(b, .gl-falta), .ht li b, .ht-bomb')].filter((e) => e.getBoundingClientRect().right > e.closest('li').getBoundingClientRect().right);
        return [...document.querySelectorAll('.hg-alto b, .ht-nome > span, .ht-bomb, .ht-strats td, .ht, .ha')].filter(passa).concat(saiDoBloco).map((e) => e.textContent.slice(0, 20));
      });
    await expect.poll(async () => [largura, await fora()]).toEqual([largura, []]);
  }
  expect(erros).toEqual([]);
});

test('os sete itens do menu cabem em toda largura, inteiros e sem encostar um no outro, nas duas línguas', async ({ page }) => {
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();
  const menu = oMenu(page);
  for (const lingua of ['EN', 'BR']) {
    await page.getByRole('button', { name: lingua, exact: true }).click();
    await expect(menu.getByRole('link')).toHaveCount(7);
    for (const width of celular() ? [320, 360, 390, 414, 768] : [900, 1000, 1100, 1240, 1300, 1366, 1440, 1900]) {
      await page.setViewportSize({ width, height: 800 });
      const itens = await menu.getByRole('link').evaluateAll((links) =>
        links.map((a) => {
          // o lugar das letras, e não só o do botão: é nelas que se vê um nome cortado ou encavalado
          const letras = document.createRange();
          letras.selectNodeContents(document.createTreeWalker(a, NodeFilter.SHOW_TEXT).nextNode());
          const { left, right } = letras.getBoundingClientRect();
          const caixa = a.getBoundingClientRect();
          return { nome: a.textContent, left, right, dentro: left >= caixa.left - 0.5 && right <= caixa.right + 0.5, altura: caixa.height };
        }),
      );
      const onde = `${lingua} ${width} px`;
      const depois = celular() ? width : (await page.locator('.idioma').boundingBox()).x;
      itens.forEach(({ nome, left, right, dentro, altura }, i) => {
        expect(dentro, `${nome} inteiro no botão dele, ${onde}`).toBe(true);
        expect(left, `${nome}, ${onde}`).toBeGreaterThanOrEqual(i ? itens[i - 1].right + 2 : 0);
        expect(right, `${nome}, ${onde}`).toBeLessThanOrEqual(itens[i + 1]?.left ?? depois);
        // um nome em duas linhas deixaria o item dele mais alto que os outros
        expect(altura, `${nome}, ${onde}`).toBe(itens[0].altura);
      });
      await semSobraNaLargura(page);
    }
  }
});
