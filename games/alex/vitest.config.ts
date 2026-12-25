import { defineConfig } from 'vitest/config';
// Rapier 0.17 declares type:module but points Node to a CommonJS .js file.
// Use the same ES module in Vitest that Vite loads in the browser.
export default defineConfig({
  resolve: { alias: { '@dimforge/rapier3d-compat': '@dimforge/rapier3d-compat/rapier.es.js' } },
});
