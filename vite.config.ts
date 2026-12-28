import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const aqui = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url));

// Só as telas. O servidor é montado pelo wrangler, que serve o que sai daqui (dist/).
export default defineConfig({
  root: aqui('telas'),
  cacheDir: aqui('node_modules/.vite'),
  // Nada de guardar estes arquivos por um ano (telas/public/_headers): logo depois de publicar, um pedaço da Cloudflare ainda não tem o
  // arquivo novo e responde a página no lugar dele, e o navegador ficaria com a página errada guardada e a tela em branco.
  build: {
    outDir: aqui('dist'),
    assetsDir: 'telas',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    // o alvo de fábrica escreve o CSS de um jeito que iPhone e navegador de antes de 2023 não entendem, e o celular receberia a tela do computador
    target: ['chrome93', 'edge93', 'firefox98', 'safari15.4', 'ios15.4'],
  },
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // o endereço de quem pede passa inteiro: o servidor confere se o pedido saiu do próprio site
    proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } },
  },
});
