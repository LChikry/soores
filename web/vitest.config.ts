import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Unit tests for plain functions (formatters, mappers). Components are checked in the browser.
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'] },
});
