import { defineConfig } from '@hey-api/openapi-ts';

// `pnpm api:ts` turns openapi.json (written by the server's OpenApiSpecTests) into src/lib/api/generated:
// types, one function per endpoint, zod schemas carrying the server's validation rules, and TanStack Query
// options. Generated code is committed and never edited by hand; `pnpm api:gen` at the root redoes both steps.
export default defineConfig({
  input: './openapi.json',
  output: { path: 'src/lib/api/generated', postProcess: [] },
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', '@hey-api/sdk', 'zod', '@tanstack/react-query'],
});
