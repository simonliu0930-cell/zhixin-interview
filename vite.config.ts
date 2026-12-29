import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { copyFileSync } from 'node:fs';
import path from 'node:path';
export default defineConfig(({ mode }) => {
  const base = (loadEnv(mode, process.cwd()).VITE_BASE_PATH || '/').replace(/\/*$/, '/');
  return {
    base,
    resolve: { alias: { '@': path.resolve('src') } },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'pages-fallback',
        apply: 'build',
        closeBundle() {
          copyFileSync('dist/index.html', 'dist/404.html');
        },
      },
    ],
    server: { open: base + 'interview' },
  };
});
