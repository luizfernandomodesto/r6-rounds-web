/**
 * O caminho inteiro no navegador, no computador e no celular, com o site montado e as regras de segurança de verdade:
 * pedir acesso, esperar, o administrador aceita, a primeira tela, filtrar, o endereço guardar o filtro, trocar EN/PT,
 * sair; e a pessoa removida cair sozinha. Gente e treinos inventados (ferramentas/popular.ts).
 */
const { test, expect } = require('playwright/test');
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

const semSobraNaLargura = async (page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

async function pedirAcesso(page, login) {
  await page.getByRole('radio', { name: 'Request access' }).check();
  await page.locator('input[name="nome"]').fill('Ivo Inventado');
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.getByRole('button', { name: 'Send request' }).click();
}

async function entrar(page, login) {
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(SENHA);
  await page.locator('form button[type="submit"]').click();
}

/** Escolhe o tier no computador (fila de cima) ou no celular (folha de baixo). */
async function escolherTier(page, tier) {
  if (!celular()) {
    await page.locator('.f-pc').getByLabel('Opponent tier').selectOption(tier);
    return;
  }
  await page.getByRole('button', { name: /^Filters/ }).click();
  await page.locator('.folha').getByLabel('Opponent tier').selectOption(tier);
  await page.getByRole('button', { name: 'Show results' }).click();
}

/** Escolhe um adversário pela busca e devolve o nome. */
async function escolherAdversario(page) {
  const onde = page.locator(celular() ? '.folha' : '.f-pc');
  if (celular()) await page.getByRole('button', { name: /^Filters/ }).click();
  await onde.getByRole('button', { name: /^Opponent:/ }).click();
  const nome = (await onde.locator('.adv-listas ul').last().locator('.adv-item').first().textContent()).trim();
  await onde.getByRole('searchbox', { name: 'Search opponent' }).fill(nome.slice(0, 4));
  await onde.locator('.adv-item', { hasText: nome }).first().click();
  if (celular()) await page.getByRole('button', { name: 'Show results' }).click();
  return nome;
}

const contagemDeScrims = (page) => page.locator('.g-total header > span:last-child').textContent();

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
  await expect(page.getByRole('heading', { name: 'Team scrim stats' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Language' })).toBeVisible();
  await semSobraNaLargura(page);

  await pedirAcesso(page, login);
  await expect(page.getByRole('heading', { name: 'Account waiting for approval' })).toBeVisible();
  // antes de ser aceito, nada do time é pedido nem mostrado
  expect(pedidosDeDados).toEqual([]);

  // o administrador aceita e a página entra sozinha (olha a cada 15 s)
  await (await comoChefe()).aceitar(login);
  await expect(page.locator('.g-home')).toBeVisible({ timeout: 40_000 });
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible();
  await expect(page.locator('.g-total .anel')).toBeInViewport();
  for (const titulo of ['Attack winrate', 'Defense winrate', 'Winrate over time', 'VOD lookup', 'Map winrate', 'Side winrate', 'Opens (OPK / OPD)']) {
    await expect(page.getByRole('heading', { name: titulo }).first()).toBeAttached();
  }
  await expect(page.locator('.g-vods input[type="search"]')).toBeInViewport();
  await semSobraNaLargura(page);
  const tudo = await contagemDeScrims(page);

  // o filtro vai para o endereço e continua depois de recarregar
  await escolherTier(page, '1');
  await expect(page).toHaveURL(/[?&]tiers=1(&|$)/);
  await expect(page.locator('.g-total header > span:last-child')).not.toHaveText(tudo);
  const comTier = await contagemDeScrims(page);
  await page.reload();
  await expect(page.locator('.g-total header > span:last-child')).toHaveText(comTier);
  await expect(page.locator(celular() ? '.folha' : '.f-pc').getByLabel('Opponent tier')).toHaveValue('1');

  const nome = await escolherAdversario(page);
  await expect(page).toHaveURL(new RegExp(`[?&]adv=1(&|$)`));
  expect(new URL(page.url()).searchParams.get('nome')).toBe(nome);

  // o filtro acompanha a pessoa para a outra tela
  await expect(page.locator('.vod .vod-adv').first()).toHaveText(nome);
  await page.locator(celular() ? 'nav.barra' : 'header nav.menu').getByRole('link', { name: 'Maps', exact: true }).click();
  await expect(page).toHaveURL(/\/maps\?.*adv=1/);

  // EN | PT à vista, e a escolha fica no aparelho
  await page.getByRole('button', { name: 'PT', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mapas' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Mapas' })).toBeVisible();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Maps' })).toBeVisible();

  // um link com filtros abre com os mesmos filtros
  await page.goto('/?tiers=2&p=30');
  await expect(page.locator(celular() ? '.folha' : '.f-pc').getByLabel('Opponent tier')).toHaveValue('2');
  await expect(page.locator(celular() ? '.folha' : '.f-pc').getByLabel('Period')).toHaveValue('30');

  // sair: volta para a entrada e o servidor não entrega mais nada
  await page.locator('.conta').click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect((await page.request.get('/api/dados')).status()).toBe(401);
  expect(erros).toEqual([]);
});

test('as quatro telas do menu, as tabelas da Home e a tela de todos os mapas', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();

  const menu = page.locator(celular() ? 'nav.barra' : 'header nav.menu');
  await expect(menu).toBeVisible();
  for (const [link, titulo] of [
    ['Maps', 'Maps'],
    ['Players', 'Players'],
    ['Rounds', 'Rounds'],
    ['Home', 'Home'],
  ]) {
    await menu.getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
    await semSobraNaLargura(page);
  }

  // no celular as tabelas ficam fechadas e abrem com um toque
  const tabela = page.locator('.g-t-mapas table');
  if (celular()) {
    await expect(tabela).toBeHidden();
    await page.locator('.g-t-mapas .cab label').click();
  }
  await expect(tabela).toBeVisible();
  // os mapas vêm de A a Z, como na planilha; tocar no título ordena
  const nomes = () => page.locator('.g-t-mapas tbody th').allTextContents();
  const deAaZ = await nomes();
  expect(deAaZ).toEqual([...deAaZ].sort((a, b) => a.localeCompare(b)));
  await tabela.getByRole('button', { name: 'Win %', exact: true }).click();
  await expect(tabela.locator('th[aria-sort="descending"]')).toContainText('Win %');
  const pcts = (await tabela.locator('tbody td b').allTextContents()).map((x) => parseFloat(x));
  expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
  await semSobraNaLargura(page);

  // o que era da primeira tela antiga: últimos 10, tendência e jogadores
  await page.goto('/maps');
  await page.getByRole('link', { name: 'All maps', exact: true }).click();
  await expect(page).toHaveURL(/\/maps\/all/);
  await expect(page.locator('.g-hero .tira li')).toHaveCount(10);
  for (const titulo of ['First duels won', 'Maps by winrate', 'Round winrate by week']) await expect(page.getByRole('heading', { name: titulo }).first()).toBeAttached();
  if (celular()) await page.locator('.g-jog-home .cab label').click();
  await expect(page.locator('.mini-jog li').first()).toBeVisible();
  await semSobraNaLargura(page);

  // página de administrador não existe para quem não é
  await page.goto('/people');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  expect(erros).toEqual([]);
});

test('achar um VOD pelo adversário, pelo mapa e pela data, e abrir o vídeo', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  const lista = page.locator('.vod-lista > li');
  await expect(lista).toHaveCount(8);
  const total = await page.locator('.vod-quantos').textContent();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(lista).toHaveCount(28);

  // o vídeo abre em outra aba, no começo do mapa
  const video = lista.locator('a.vod-ver').first();
  await expect(video).toHaveAttribute('href', /^https:\/\//);
  await expect(video).toHaveAttribute('target', '_blank');
  await expect(video).toHaveAttribute('rel', /noopener/);

  // digitar o adversário corta a lista na hora e o texto vai para o endereço
  const campo = page.getByRole('searchbox', { name: 'Opponent, map or date' });
  const adversario = await lista.first().locator('.vod-adv').textContent();
  await campo.fill(adversario.toLowerCase());
  await expect(page.locator('.vod-quantos')).not.toHaveText(total);
  for (const nome of await lista.locator('.vod-adv').allTextContents()) expect(nome).toBe(adversario);
  await expect(page).toHaveURL(/[?&]q=/);

  // com o mapa junto, e depois de recarregar continua igual
  const mapa = await lista.first().locator('.vod-abre strong').textContent();
  await page.locator('.vod-mapas').getByRole('button', { name: mapa, exact: true }).click();
  await expect(page).toHaveURL(/[?&]mapa=/);
  for (const nome of await lista.locator('.vod-abre strong').allTextContents()) expect(nome).toBe(mapa);
  const achados = await page.locator('.vod-quantos').textContent();
  await page.reload();
  await expect(page.locator('.vod-quantos')).toHaveText(achados);
  await expect(campo).toHaveValue(adversario.toLowerCase());

  // tocar na linha abre os bans e o atalho para os rounds
  await lista.first().locator('.vod-abre').click();
  await expect(lista.first().locator('.bans-metade')).toHaveCount(2);
  await semSobraNaLargura(page);

  // pela data, e nada encontrado
  await page.locator('.vod-mapas').getByRole('button', { name: 'All maps' }).click();
  const dia = await lista.first().locator('.vod-dia').textContent();
  await campo.fill(dia);
  await expect(lista.first().locator('.vod-dia')).toHaveText(dia);
  await campo.fill('zzzz');
  await expect(page.getByText('No scrims found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search' }).click();
  await expect(page.locator('.vod-quantos')).toHaveText(total);
  await expect(page).not.toHaveURL(/[?&]q=/);

  await lista.first().locator('.vod-abre').click();
  await page.getByRole('link', { name: 'Rounds of this scrim' }).first().click();
  await expect(page.locator('.lista.rounds')).toBeVisible();
  expect(erros).toEqual([]);
});

test('escolher um mapa e um jogador, e o site lembrar o jogador', async ({ page }) => {
  const erros = vigiar(page);
  await page.goto('/');
  await entrar(page, 'ana');
  await expect(page.locator('.g-home')).toBeVisible();

  // um mapa por vez: o escolhido vai para o endereço e os blocos fechados abrem com um toque
  await page.goto('/maps');
  const outro = page.locator('nav.seletor a').nth(1);
  const mapa = (await outro.textContent()).trim();
  await outro.click();
  await expect(page).toHaveURL(new RegExp(`[?&]mapa=${mapa}(&|$)`));
  await expect(page.locator('.g-mhero h2')).toHaveText(mapa);
  if (celular()) {
    await expect(page.locator('.g-strats table')).toBeHidden();
    await page.locator('.g-strats .cab label').click();
  }
  await expect(page.locator('.g-strats table')).toBeVisible();
  await semSobraNaLargura(page);
  await page.locator('.g-quem a.link').click();
  await expect(page).toHaveURL(new RegExp(`/players\\?.*tmapa=${mapa}`));
  await expect(page.locator('#todos table')).toBeVisible();

  // sem jogador ligado à conta nem escolhido antes, a tela pede para escolher
  await page.goto('/players');
  await expect(page.locator('.g-jogador')).toHaveCount(0);
  const chip = page.locator('nav.seletor.jogadores a').nth(2);
  const nome = (await chip.locator('span').last().textContent()).trim();
  await chip.click();
  await expect(page.locator('.g-jogador h2').first()).toHaveText(nome);
  await page.locator('.lado-seg label', { hasText: 'Attack' }).click();
  await expect(page).toHaveURL(/[?&]lado=atk(&|$)/);
  await expect(page.locator('.g-jogador')).toHaveAttribute('data-lado', 'atk');
  await semSobraNaLargura(page);
  // voltando sem nada no endereço, abre no mesmo jogador
  await page.goto('/players');
  await expect(page.locator('.g-jogador h2').first()).toHaveText(nome);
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
  await expect(nomes).toHaveCount(5);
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
    body: JSON.stringify({ nome: 'Rita Removida', login, senha: SENHA }),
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
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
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

test('percurso completo: pedir acesso, aceitar, ligar ao jogador, ver o jogador, abrir um round, remover', async ({ page, browser }) => {
  const erros = vigiar(page);
  const login = usuario('percurso');
  await page.goto('/');
  await pedirAcesso(page, login);
  await expect(page.getByRole('heading', { name: 'Account waiting for approval' })).toBeVisible();

  // o administrador aceita pela tela e liga a conta a um jogador
  const chefe = await abrirDeAdministrador(browser);
  const pedido = chefe.pagina.locator('.pe-esperando li', { hasText: login });
  await pedido.getByRole('button', { name: 'Accept' }).click();
  await expect(pedido).toHaveCount(0);
  const linha = membro(chefe.pagina, login);
  await linha.locator('summary').click();
  const escolha = linha.getByRole('combobox', { name: /^Player:/ });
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
  await expect(page.getByRole('heading', { name: 'Kills and deaths' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Round data' })).toBeVisible();
  await expect(page.locator('.um-destaque a', { hasText: 'Watch round' })).toHaveAttribute('href', /^https:\/\//);
  await semSobraNaLargura(page);

  // remover: a tela de quem saiu cai no próximo toque e o servidor não entrega mais nada
  await linha.getByRole('button', { name: 'Remove', exact: true }).click();
  await chefe.pagina.locator('dialog[open]').getByRole('button', { name: 'Remove' }).click();
  await expect(membro(chefe.pagina, login)).toHaveCount(0);
  expect((await page.request.get('/api/dados')).status()).toBe(401);
  await menu.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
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
  await expect(dono.getByRole('combobox', { name: /^Player:/ })).toBeVisible();
  for (const nome of ['Block', 'Remove', 'Remove admin role', 'Sign out everywhere', 'New password link']) {
    await expect(dono.getByRole('button', { name: nome, exact: true })).toHaveCount(0);
  }

  const ana = membro(vice.pagina, 'ana');
  await ana.locator('summary').click();
  await ana.getByRole('button', { name: 'New password link' }).click();
  const caixa = vice.pagina.locator('dialog[open]');
  await expect(caixa.locator('input.pe-segredo')).toHaveValue(new RegExp(`^${SITE}/nova-senha`));
  await caixa.getByRole('button', { name: 'Close' }).click();
  await expect(vice.pagina.locator('input.pe-segredo')).toHaveCount(0);

  // gerar outra senha da planilha pede confirmação
  await vice.pagina.getByRole('button', { name: 'Create new key' }).click();
  await caixa.getByRole('button', { name: 'Cancel' }).click();
  await expect(vice.pagina.locator('input.pe-segredo')).toHaveCount(0);
  await semSobraNaLargura(vice.pagina);
  expect(vice.erros).toEqual([]);
  await vice.contexto.close();
});

test('dados da conta: trocar a senha, sair de todos os aparelhos e entrar com a senha nova', async ({ page }) => {
  const erros = vigiar(page);
  const login = usuario('conta');
  const chefe = await comoChefe();
  await page.goto('/');
  await pedirAcesso(page, login);
  await expect(page.getByRole('heading', { name: 'Account waiting for approval' })).toBeVisible();
  await chefe.aceitar(login);
  await expect(page.locator('.g-home')).toBeVisible({ timeout: 40_000 });

  await page.locator('.conta').click();
  await page.getByRole('link', { name: 'Account settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Account settings' })).toBeVisible();
  const nova = 'jacare verde 77 pedras';
  await page.locator('input[name="atual"]').fill('senha errada mesmo');
  await page.locator('input[name="nova"]').fill(nova);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.locator('.co-senha [role="alert"]')).toBeVisible();
  await page.locator('input[name="atual"]').fill(SENHA);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.locator('.co-senha [role="status"]')).toContainText('Password changed');
  await semSobraNaLargura(page);

  await page.getByRole('button', { name: 'All devices' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  expect((await page.request.get('/api/dados')).status()).toBe(401);
  await page.locator('input[name="usuario"]').fill(login);
  await page.locator('input[name="senha"]').fill(nova);
  await page.locator('form button[type="submit"]').click();
  await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // a senha errada de propósito dá um 400 no console: é o esperado
  expect(erros.filter((e) => !/status of 40[0-9]/.test(e))).toEqual([]);
});
