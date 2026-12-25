import { defineConfig } from 'vite';

// `--mode single` packs everything into one self-contained HTML file.
export default defineConfig(async ({ mode }) => {
  const single = mode === 'single';
  return {
    base: './',
    publicDir: single ? false : 'public',
    plugins: single ? [(await import('vite-plugin-singlefile')).viteSingleFile()] : [],
    define: { __V1__: JSON.stringify(!single) },
    server: { port: 3000 },
    build: {
      outDir: single ? 'dist-single' : 'dist',
      chunkSizeWarningLimit: 1200,
    },
  };
});
