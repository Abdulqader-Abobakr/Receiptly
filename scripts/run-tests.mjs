import { build } from 'vite';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'node_modules', '.cache', 'receiptly-tests');

await build({
  root,
  logLevel: 'silent',
  build: {
    outDir,
    emptyOutDir: true,
    ssr: path.join(root, 'src/test/suite.ts'),
    rollupOptions: {
      output: {
        entryFileNames: 'suite.mjs',
      },
    },
  },
});

const bundle = path.join(outDir, 'suite.mjs');
execFileSync(process.execPath, [bundle], { stdio: 'inherit' });
fs.rmSync(outDir, { recursive: true, force: true });
