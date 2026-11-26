import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    scanable: 'src/cli/index.ts',
  },
  format: ['esm'],
  target: 'node18',
  banner: {
    js: '#!/usr/bin/env node',
  },
  outDir: 'bin',
  clean: false,
  sourcemap: false,
  minify: false,
  external: [
    'puppeteer',
    'axe-core',
    '@prisma/client',
  ],
});
