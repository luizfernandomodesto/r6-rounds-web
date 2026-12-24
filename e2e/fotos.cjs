/**
 * Tira as fotos das telas, com os dados INVENTADOS, para olhar e comparar com o desenho.
 *   node e2e/fotos.cjs <pasta de saída>            sobe o site, fotografa e desliga
 *   node e2e/fotos.cjs <pasta> --site-ligado       usa o site que já está rodando (node e2e/fotos.cjs --so-ligar)
 * As fotos ficam FORA do repositório.
 */
const { mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { chromium } = require('playwright');
const { subir, comoChefe, SITE, SENHA } = require('./servidor.cjs');

const argumentos = process.argv.slice(2);
const pasta = argumentos.find((a) => !a.startsWith('--'));
const TAMANHOS = {
  1440: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
  390: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

async function principal() {
  if (argumentos.includes('--so-ligar')) {
    await subir();
    console.log(`Site ligado em ${SITE}. Ctrl+C desliga.`);
    return;
  }
  if (!pasta) throw new Error('diga a pasta de saída: node e2e/fotos.cjs <pasta>');
  const saida = resolve(pasta);
  if (saida.startsWith(join(__dirname, '..') + '/')) throw new Error('as fotos ficam fora do repositório');
  mkdirSync(saida, { recursive: true });
  const servidor = argumentos.includes('--site-ligado') ? null : await subir();
  const navegador = await chromium.launch();
  /** Erros do navegador (inclusive os bloqueios das regras de segurança): nenhuma foto pode ter. */
  const problemas = [];
  const pronta = async (pagina) => {
    await pagina.evaluate(() => document.fonts.ready);
    await pagina.waitForTimeout(150);
  };
  const foto = async (pagina, nome, opcoes = {}) => {
    await pronta(pagina);
    // nada pode passar da largura da tela
    const sobra = await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (sobra > 0) problemas.push(`${nome}: a página é ${sobra}px mais larga que a tela`);
    await pagina.screenshot({ path: join(saida, `${nome}.png`), animations: 'disabled', ...opcoes });
  };
  async function abrir(largura, lingua) {
    const contexto = await navegador.newContext({ ...TAMANHOS[largura], baseURL: SITE, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    if (lingua) await contexto.addInitScript((l) => localStorage.setItem('lingua', l), lingua);
    const pagina = await contexto.newPage();
    pagina.on('console', (m) => {
      // o "sem sessão" (401) antes de entrar é esperado
      if (m.type() === 'error' && !/status of 40[13]/.test(m.text())) problemas.push(`console: ${m.text()}`);
    });
    pagina.on('pageerror', (e) => problemas.push(`erro na página: ${e.message}`));
    return { contexto, pagina };
  }
  async function entrar(pagina, login = 'ana') {
    await pagina.goto('/');
    await pagina.locator('input[name="usuario"]').fill(login);
    await pagina.locator('input[name="senha"]').fill(SENHA);
    await pagina.locator('form button[type="submit"]').click();
    await pagina.locator('.g-home').waitFor();
  }
  /** A página inteira com a tela esticada, para o menu de baixo aparecer no fim e não no meio. */
  async function inteira(pagina, nome) {
    const antes = pagina.viewportSize();
    const altura = await pagina.evaluate(() => document.documentElement.scrollHeight);
    await pagina.setViewportSize({ width: antes.width, height: Math.max(antes.height, altura) });
    await foto(pagina, nome);
    await pagina.setViewportSize(antes);
  }
  /** A primeira dobra e a página inteira. */
  async function duas(pagina, nome) {
    await foto(pagina, `${nome}_tela`);
    await inteira(pagina, `${nome}_inteira`);
  }

  /** Abre, no celular, todos os blocos fechados da tela (no computador eles já vêm abertos). */
  async function abrirTudo(pagina) {
    for (const bloco of await pagina.locator('section.dobra').all()) {
      const titulo = bloco.locator(':scope > .cab label');
      if (!(await bloco.locator(':scope > .dobra-cx').isChecked()) && (await titulo.isVisible())) await titulo.click();
    }
    for (const botao of await pagina.locator('.g-bombs > label.abre').all()) if (await botao.isVisible()) await botao.click();
  }
  /** As telas de um mapa e de um jogador. */
  async function mapaEJogador(pagina, largura) {
    await pagina.goto('/maps');
    await pagina.locator('.g-mapa').waitFor();
    await duas(pagina, `mapa-${largura}`);
    await abrirTudo(pagina);
    await pagina.locator('.g-bombs button.link-linha').first().click();
    await inteira(pagina, `mapa-${largura}-abertos_inteira`);
    // "todos os jogadores" leva à tabela, já no mapa certo
    await pagina.locator('.g-quem a.link').click();
    await pagina.locator('#todos table').waitFor();
    await foto(pagina, `mapa-${largura}-para-a-tabela_tela`);

    await pagina.goto('/players');
    await pagina.locator('nav.seletor.jogadores').waitFor();
    await duas(pagina, `jogador-nenhum-${largura}`);
    await pagina.locator('nav.seletor.jogadores a').nth(1).click();
    await pagina.locator('.g-jogador').waitFor();
    await duas(pagina, `jogador-${largura}`);
    await abrirTudo(pagina);
    await pagina.locator('.g-duelo .dm-area').click({ position: { x: 120, y: 90 } });
    await inteira(pagina, `jogador-${largura}-abertos_inteira`);
    await pagina.locator('.lado-seg label', { hasText: 'Defense' }).click();
    await pagina.locator('.g-jogador[data-lado="def"]').waitFor();
    await pagina.evaluate(() => window.scrollTo(0, 0));
    await duas(pagina, `jogador-defesa-${largura}`);
  }

  /** A lista de rounds, os duelos, um round aberto e a tabela completa. */
  async function rounds(pagina, largura, sufixo = '') {
    await pagina.goto('/rounds');
    await pagina.locator('.lista.rounds').waitFor();
    await duas(pagina, `rounds${sufixo}-${largura}`);
    if (largura === 390) {
      await pagina.locator('.bt-filtro').click();
      await pagina.locator('.folha[open]').waitFor();
      await foto(pagina, `rounds-filtros${sufixo}-390_tela`);
      await pagina.locator('.folha-topo button').click();
    }
    await pagina.locator('.lista.rounds a.abre-round').nth(2).click();
    await pagina.locator('.um-destaque').waitFor();
    await duas(pagina, `um-round${sufixo}-${largura}`);
    await pagina.goto('/rounds/duels');
    await pagina.locator('.lista.duelos').waitFor();
    await duas(pagina, `duelos${sufixo}-${largura}`);
    for (const aba of ['', 'rounds', 'eventos']) {
      await pagina.goto(`/rounds/table${aba ? `?aba=${aba}` : ''}`);
      await pagina.locator('.completa table').waitFor();
      await foto(pagina, `tabela-completa${aba ? `-${aba}` : ''}${sufixo}-${largura}_tela`);
    }
  }

  try {
    for (const largura of [390, 1440]) {
      // antes de entrar
      {
        const { contexto, pagina } = await abrir(largura);
        await pagina.goto('/');
        await pagina.locator('.en-caixa').waitFor();
        await duas(pagina, `entrar-${largura}`);
        await pagina.getByRole('radio', { name: 'Request access' }).check();
        await pagina.locator('input[name="nome"]').fill('Ivo Inventado');
        await pagina.locator('input[name="usuario"]').fill(`ivo.foto${largura}`);
        await pagina.locator('input[name="senha"]').fill(SENHA);
        await foto(pagina, `pedir-acesso-${largura}_tela`);
        await pagina.getByRole('button', { name: 'Send request' }).click();
        await pagina.getByRole('heading', { name: 'Account waiting for approval' }).waitFor();
        await foto(pagina, `esperando-${largura}_tela`);
        await contexto.close();
      }
      // dentro
      {
        const { contexto, pagina } = await abrir(largura);
        await entrar(pagina);
        await duas(pagina, `home-${largura}`);
        if (largura === 390) {
          await pagina.locator('.bt-filtro').click();
          await pagina.locator('.folha[open]').waitFor();
          await foto(pagina, 'filtros-390_tela');
          await pagina.locator('.folha .escolha-bt').click();
          await foto(pagina, 'filtros-adversario-390_tela');
          await pagina.locator('.folha-topo button').click();
          await pagina.locator('.g-jog-home .cab label').click();
          await pagina.locator('.g-duelos-mapa .cab label').click();
          await pagina.locator('.g-jog-home').scrollIntoViewIfNeeded();
          await inteira(pagina, 'home-390-abertos_inteira');
          await pagina.evaluate(() => window.scrollTo(0, 0));
          await pagina.locator('.conta').click();
          await foto(pagina, 'menu-da-conta-390_tela');
          await pagina.keyboard.press('Escape');
        } else {
          await pagina.locator('.f-pc .escolha-bt').click();
          await foto(pagina, 'filtros-adversario-1440_tela');
          await pagina.keyboard.press('Escape');
          await pagina.locator('.g-graf .ponto').nth(4).hover();
          await foto(pagina, 'home-1440-dica_tela');
        }
        await pagina.goto('/maps/table');
        await pagina.locator('.g-tab-topo').waitFor();
        await duas(pagina, `tabela-${largura}`);
        if (largura === 390) {
          await pagina.locator('.tab-cel summary').first().click();
          await foto(pagina, 'tabela-390-aberta_tela');
        }
        await pagina.goto('/scrims');
        await pagina.locator('.lista-scrims').waitFor();
        await duas(pagina, `scrims-${largura}`);
        await pagina.locator('.s-bans summary').first().click();
        await foto(pagina, `scrims-bans-${largura}_tela`);
        await mapaEJogador(pagina, largura);
        await rounds(pagina, largura);
        await pagina.goto('/?tiers=0');
        await pagina.locator('.vazio').waitFor();
        await foto(pagina, `sem-nada-${largura}_tela`);
        await contexto.close();
      }
      // em português
      {
        const { contexto, pagina } = await abrir(largura, 'pt');
        await entrar(pagina);
        await duas(pagina, `home-pt-${largura}`);
        await pagina.goto('/maps');
        await pagina.locator('.g-mapa').waitFor();
        await duas(pagina, `mapa-pt-${largura}`);
        await pagina.goto('/players');
        await pagina.locator('nav.seletor.jogadores a').nth(0).click();
        await pagina.locator('.g-jogador').waitFor();
        await duas(pagina, `jogador-pt-${largura}`);
        if (largura === 390) {
          await pagina.goto('/maps/table');
          await pagina.locator('.g-tab-topo').waitFor();
          await foto(pagina, 'tabela-pt-390_tela');
        }
        await rounds(pagina, largura, '-pt');
        await contexto.close();
      }
    }
    // pessoas (administrador) e dados da conta
    for (const largura of [390, 1440]) {
      for (const lingua of [null, 'pt']) {
        const sufixo = lingua ? '-pt' : '';
        const { contexto, pagina } = await abrir(largura, lingua);
        await entrar(pagina, 'chefe');
        await pagina.goto('/people');
        await pagina.locator('.pe-membro').first().waitFor();
        await pagina.locator('.pe-registro li').first().waitFor();
        await duas(pagina, `pessoas${sufixo}-${largura}`);
        await pagina.locator('.pe-membro summary', { hasText: 'ana' }).click();
        await inteira(pagina, `pessoas-aberta${sufixo}-${largura}_inteira`);
        await pagina.locator('.pe-membro[open] .pe-ruim').first().click();
        await foto(pagina, `pessoas-confirmar${sufixo}-${largura}_tela`);
        await pagina.keyboard.press('Escape');
        await pagina.goto('/account');
        await pagina.locator('.co-grade').waitFor();
        await duas(pagina, `conta${sufixo}-${largura}`);
        await contexto.close();
      }
    }
    // administrador: avisos da leitura no pé
    {
      const { contexto, pagina } = await abrir(1440);
      await entrar(pagina, 'chefe');
      await pagina.locator('.avisos summary').click();
      await pagina.locator('.avisos').scrollIntoViewIfNeeded();
      await foto(pagina, 'home-admin-avisos-1440_tela');
      await contexto.close();
    }
    // senha nova por link de verdade (o administrador pede o link pelo servidor)
    {
      const chefe = await comoChefe();
      const { usuarios } = await chefe.pedir('/api/admin/usuarios');
      const vice = usuarios.find((u) => u.login === 'vice');
      const link = await chefe.pedir(`/api/admin/usuarios/${vice.id}/link-de-senha`, {}).catch((e) => {
        problemas.push(`link de senha: ${e.message}`);
        return null;
      });
      if (link?.caminho) {
        const { contexto, pagina } = await abrir(390);
        await pagina.goto(link.caminho);
        await pagina.locator('.f-senha-nova').waitFor();
        await foto(pagina, 'senha-nova-390_tela');
        await contexto.close();
      }
    }
    console.log(`Fotos em ${saida}`);
    if (problemas.length) {
      console.log(`PROBLEMAS (${problemas.length}):\n${[...new Set(problemas)].join('\n')}`);
      process.exitCode = 1;
    }
  } finally {
    await navegador.close();
    if (servidor) await servidor.parar();
  }
}

principal().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
