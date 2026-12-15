import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// /f/<endereço> abre a página pública (igual às regras do Firebase Hosting)
const publicPages = {
  name: 'public-pages',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (/^\/f\/[^.]*$/.test(req.url.split('?')[0])) req.url = '/f.html';
      next();
    });
  },
  configurePreviewServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (/^\/f\/[^.]*$/.test(req.url.split('?')[0])) req.url = '/f.html';
      next();
    });
  },
};

export default defineConfig({
  plugins: [publicPages],
  build: { chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: { app: resolve(import.meta.dirname, 'index.html'), f: resolve(import.meta.dirname, 'f.html') },
    },
  },
});
