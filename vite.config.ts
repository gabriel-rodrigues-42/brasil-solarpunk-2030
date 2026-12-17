import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Canonical origin for share previews: WhatsApp/Instagram need absolute og:image URLs. Override with SITE_URL. */
const SITE_URL = (process.env.SITE_URL ?? 'https://jogo.gabriel-rodrigues.com').replace(/\/$/, '');

/** Short deterministic content hash of public/assets so ?v=<rev> enables immutable 1-year edge/browser caching. */
function computeAssetRev(): string {
  const hash = createHash('sha256');
  const root = path.resolve(process.cwd(), 'public/assets');
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else {
        const st = fs.statSync(full);
        hash.update(path.relative(root, full)).update(`:${st.size}:`);
        hash.update(fs.readFileSync(full));
      }
    }
  };
  walk(root);
  return hash.digest('hex').slice(0, 8);
}

const ASSET_REV = computeAssetRev();

export default defineConfig({
  define: {
    __ASSET_REV__: JSON.stringify(ASSET_REV),
    __APP_VERSION__: JSON.stringify(JSON.parse(fs.readFileSync('package.json', 'utf8')).version),
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'site-url-and-asset-rev',
      transformIndexHtml: (html) =>
        html.replaceAll('%SITE_URL%', SITE_URL).replaceAll('%ASSET_REV%', ASSET_REV),
    },
  ],
  build: {
    target: 'es2022',
    // Hashed bundles live in /build (cached forever via public/_headers); /assets holds versioned art (?v=<rev>).
    assetsDir: 'build',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser/')) return 'phaser';
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    allowedHosts: true,
    ...(process.env.VITE_API_PROXY ? { proxy: { '/api': process.env.VITE_API_PROXY } } : {}),
  },
});
