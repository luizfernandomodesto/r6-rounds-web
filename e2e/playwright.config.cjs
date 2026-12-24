/**
 * Os testes do navegador. Rodam com o Playwright que já está na máquina (npm run e2e); o repositório não instala outro.
 *   npm run e2e                       os dois tamanhos de tela
 *   npm run e2e -- --project=celular  só o celular
 */
const { defineConfig } = require('playwright/test');
const { SITE } = require('./servidor.cjs');

module.exports = defineConfig({
  testDir: __dirname,
  testMatch: '*.spec.cjs',
  globalSetup: require.resolve('./ligar.cjs'),
  // um servidor só e um banco só para todos: um teste de cada vez
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  outputDir: require('node:path').join(require('node:os').tmpdir(), 'site-e2e-saida'),
  use: { baseURL: SITE, trace: 'off', video: 'off', screenshot: 'off', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  projects: [
    { name: 'computador', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'celular', use: { browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } },
  ],
});
