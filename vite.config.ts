import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const aqui = (caminho: string) => fileURLToPath(new URL(caminho, import.meta.url));

// Só as telas. O servidor é montado pelo wrangler, que serve o que sai daqui (dist/).
export default defineConfig({
  root: aqui('telas'),
  cacheDir: aqui('node_modules/.vite'),
  build: { outDir: aqui('dist'), emptyOutDir: true, assetsInlineLimit: 0 },
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // o endereço de quem pede passa inteiro: o servidor confere se o pedido saiu do próprio site
    proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } },
  },
});
