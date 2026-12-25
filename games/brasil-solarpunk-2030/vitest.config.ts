import { defineConfig } from 'vitest/config';

// Kept separate from vite.config.ts so tests don't hash public/assets or load the React/Tailwind plugins.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
