import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Canonical origin for share previews: WhatsApp/Instagram need absolute og:image URLs. Override with SITE_URL. */
const SITE_URL = (process.env.SITE_URL ?? 'https://jogo.gabriel-rodrigues.com').replace(/\/$/, '');

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL) },
  ],
  build: {
    target: 'es2022',
    // Hashed bundles live in /build (cached forever via public/_headers); /assets holds unhashed art.
    assetsDir: 'build',
    rollupOptions: {
      output: {
        manualChunks: {
          phaser: ['phaser'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    allowedHosts: true,
  },
});
