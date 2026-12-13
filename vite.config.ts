import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * `virtual:asset-index` is the list of every file under public/assets (paths relative to that
 * folder, forward slashes). Game code uses it through `src/core/assets` to know which art has
 * landed, so a missing optional sprite falls back to code-drawn art instead of a 404.
 */
function assetIndexPlugin(): Plugin {
  const VIRTUAL = 'virtual:asset-index';
  const RESOLVED = '\0' + VIRTUAL;
  const root = fileURLToPath(new URL('./public/assets', import.meta.url));
  const walk = (dir: string, out: string[]): string[] => {
    let names: string[] = [];
    try {
      names = readdirSync(dir);
    } catch {
      return out;
    }
    for (const name of names) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full, out);
      else out.push(relative(root, full).split(sep).join('/'));
    }
    return out;
  };
  return {
    name: 'aa-asset-index',
    resolveId(id) {
      return id === VIRTUAL ? RESOLVED : undefined;
    },
    load(id) {
      return id === RESOLVED ? `export default ${JSON.stringify(walk(root, []).sort())};` : undefined;
    },
    configureServer(server) {
      // New or removed art shows up on the next page load, no dev-server restart needed.
      const invalidate = (file: string): void => {
        if (!file.startsWith(root)) return;
        const mod = server.moduleGraph.getModuleById(RESOLVED);
        if (mod) server.moduleGraph.invalidateModule(mod);
      };
      server.watcher.on('add', invalidate);
      server.watcher.on('unlink', invalidate);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [assetIndexPlugin()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { port: 5173, strictPort: false },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        // Vite 8 (Rolldown) wants a function here. Phaser gets its own chunk so app code stays small.
        manualChunks: (id: string) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
    // Soak and render tests take 3-8 s alone and far longer when the whole suite runs in parallel.
    testTimeout: 30_000,
  },
});
