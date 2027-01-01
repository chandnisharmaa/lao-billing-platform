import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { configDefaults } from 'vitest/config';
import { contentSecurityPolicy, licences, offline, policyPages } from './build/plugins.ts';

const page = (path: string) => resolve(import.meta.dirname, path);

export default defineConfig({
  base: './',
  plugins: [react(), policyPages(), contentSecurityPolicy(), licences(), offline()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        marketing: page('index.html'),
        workspace: page('workspace/index.html'),
        privacy: page('privacy/index.html'),
        terms: page('terms/index.html'),
        accessibility: page('accessibility/index.html'),
      },
      output: {
        // Some static hosts send .mjs with the wrong type, which would stop the PDF worker.
        assetFileNames: (asset) => (asset.names[0]?.endsWith('.mjs') ? 'assets/[name]-[hash].js' : 'assets/[name]-[hash][extname]'),
      },
    },
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    exclude: [...configDefaults.exclude, 'tests/e2e/**'],
    setupFiles: ['tests/setup.ts'],
  },
} as Parameters<typeof defineConfig>[0]);
