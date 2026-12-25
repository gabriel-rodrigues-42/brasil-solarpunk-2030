import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const offline = mode === 'offline';
  return {
    base: './',
    plugins: [react()],
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: offline
          ? { inlineDynamicImports: true }
          : {
              manualChunks(id) {
                if (!id.includes('node_modules')) return undefined;
                if (id.includes('@dimforge/rapier3d-compat')) return 'vendor-rapier';
                if (id.includes('three') || id.includes('@react-three')) return 'vendor-three';
                if (id.includes('react') || id.includes('lucide-react') || id.includes('zustand')) return 'vendor-ui';
                return undefined;
              },
            },
      },
    },
  };
});
