import { defineConfig } from 'vite';

// Bundles src/index.css into dist/princss.css, the file published to npm.
// The imports are inlined into `@layer princss { … }`; nothing else changes.
export default defineConfig({
  publicDir: false,
  build: {
    cssMinify: false,
    outDir: 'dist',
    rollupOptions: {
      input: { princss: 'src/index.css' },
      output: { assetFileNames: '[name][extname]' },
    },
  },
});
