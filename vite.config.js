import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the demo works from any sub-path (e.g. GitHub Pages).
  base: './',
  build: {
    // Minify the CSS but don't rewrite it for older browsers. Without this,
    // the minifier replaces e.g. `light-dark()` with a custom property hack.
    cssTarget: 'esnext',
    outDir: 'site',
  },
});
