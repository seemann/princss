import { defineConfig } from 'vite';

// Bundles src/index.css into the files published to npm: dist/princss.css,
// and dist/princss.min.css with `--mode min`. The imports are inlined into
// `@layer princss { … }`; apart from minifying, nothing else changes.
export default defineConfig(({ mode }) => {
  const min = mode === 'min';

  return {
    publicDir: false,
    build: {
      // Don't rewrite the CSS for older browsers, see vite.config.js.
      cssTarget: 'esnext',
      cssMinify: min,
      emptyOutDir: !min,
      outDir: 'dist',
      rollupOptions: {
        input: { princss: 'src/index.css' },
        output: { assetFileNames: min ? '[name].min[extname]' : '[name][extname]' },
      },
    },
  };
});
