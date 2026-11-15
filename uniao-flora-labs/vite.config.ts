/// <reference types="vitest" />
import { defineConfig } from 'vite';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

// Cada página gerada por scripts/build-pages.mjs vira uma entrada (site multipágina, HTML indexável).
function htmlEntries(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!existsSync(dir)) return out;
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name === 'index.html') out[p.replace(__dirname + '/', '').replace(/\/index\.html$/, '').replace(/\//g, '_') || 'root'] = p;
    }
  };
  walk(dir);
  return out;
}

export default defineConfig({
  root: __dirname,
  publicDir: 'public',
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'ferramentas/assets/app',
    rollupOptions: { input: htmlEntries(resolve(__dirname, 'ferramentas')) },
  },
  test: { globals: true, include: ['tests/**/*.test.ts'] },
});
