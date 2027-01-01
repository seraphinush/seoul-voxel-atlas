import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// input-switch-polyfill resolves `./input-switch-polyfill.css` via `import.meta.resolve`
// relative to its bundled chunk under `assets/`; emit it unhashed so static servers don't 404.
function emitSwitchPolyfillCss() {
  const cssUrl = new URL(
    './node_modules/input-switch-polyfill/input-switch-polyfill.css',
    import.meta.url
  );
  return {
    name: 'emit-switch-polyfill-css',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'assets/input-switch-polyfill.css',
        source: readFileSync(cssUrl, 'utf-8'),
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [emitSwitchPolyfillCss()],
  optimizeDeps: {
    exclude: ['input-switch-polyfill'],
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
