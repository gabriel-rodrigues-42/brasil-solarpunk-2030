import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Canonical origin for share previews: WhatsApp/Instagram need absolute og:image URLs. Override with SITE_URL. */
const SITE_URL = (process.env.SITE_URL ?? 'https://jogo.gabriel-rodrigues.com').replace(/\/$/, '');

/** Short deterministic content hash of public/assets so ?v=<rev> enables immutable 1-year edge/browser caching. */
function computeAssetRev(): string {
  const hash = createHash('sha256');
  const root = path.resolve(import.meta.dirname, 'public/assets');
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

/**
 * Custom Phaser build (src/game/phaser-custom): Phaser's CommonJS source is compiled with webpack DefinePlugin flags
 * (`typeof FEATURE_SOUND` etc.) that we have to replace ourselves, in the build (Rollup) and in dev (esbuild prebundle).
 * The phaser/dist build we no longer use had CANVAS/WEBGL/SOUND on; sound is off here because Phaser runs with
 * `audio.noAudio` and the game has its own Web Audio engine.
 */
const PHASER_FLAGS: Record<string, boolean> = {
  WEBGL_RENDERER: true,
  CANVAS_RENDERER: true,
  WEBGL_DEBUG: false,
  EXPERIMENTAL: false,
  PLUGIN_3D: false,
  PLUGIN_CAMERA3D: false,
  PLUGIN_FBINSTANT: false,
  FEATURE_SOUND: false,
};
const PHASER_FLAG_RE = new RegExp(`\\btypeof (${Object.keys(PHASER_FLAGS).join('|')})\\b`, 'g');
const PHASER_SRC_RE = /[\\/]node_modules[\\/]phaser[\\/]src[\\/].*\.js$/;
const PHASER_CUSTOM_ENTRY = path.resolve(import.meta.dirname, 'src/game/phaser-custom/index.js');
const replacePhaserFlags = (code: string) =>
  code.replace(PHASER_FLAG_RE, (_m, flag: string) => String(PHASER_FLAGS[flag]));

function phaserFlags(): Plugin {
  return {
    name: 'phaser-build-flags',
    enforce: 'pre',
    transform(code, id) {
      if (!PHASER_SRC_RE.test(id) || !code.includes('typeof ')) return null;
      const out = replacePhaserFlags(code);
      return out === code ? null : { code: out, map: null };
    },
  };
}

export default defineConfig({
  define: {
    __ASSET_REV__: JSON.stringify(ASSET_REV),
    __APP_VERSION__: JSON.stringify(
      JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')).version,
    ),
  },
  resolve: {
    // Exact match only: `import Phaser from 'phaser'` gets the custom build; 'phaser/src/...' resolves normally.
    alias: [{ find: /^phaser$/, replacement: PHASER_CUSTOM_ENTRY }],
  },
  optimizeDeps: {
    esbuildOptions: {
      plugins: [
        {
          name: 'phaser-build-flags',
          setup(build) {
            build.onLoad({ filter: PHASER_SRC_RE }, async (args) => ({
              contents: replacePhaserFlags(await fs.promises.readFile(args.path, 'utf8')),
              loader: 'js',
            }));
          },
        },
      ],
    },
  },
  plugins: [
    phaserFlags(),
    react(),
    tailwindcss(),
    {
      name: 'site-url-and-asset-rev',
      transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL).replaceAll('%ASSET_REV%', ASSET_REV),
    },
  ],
  build: {
    target: 'es2022',
    // Hashed bundles live in /build (cached forever via public/_headers); /assets holds versioned art (?v=<rev>).
    assetsDir: 'build',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser/') || id.includes('/src/game/phaser-custom/')) return 'phaser';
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
