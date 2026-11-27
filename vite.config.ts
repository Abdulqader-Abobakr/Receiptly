import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'react-router-dom': fileURLToPath(new URL('./src/lib/router.tsx', import.meta.url)),
      sonner: fileURLToPath(new URL('./src/lib/toast.tsx', import.meta.url)),
    },
  },
  build: {
    chunkSizeWarningLimit: 1200,
  },
});
