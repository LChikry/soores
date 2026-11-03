import 'server-only';

import { createClient, createConfig } from './generated/client';

// For Server Components: they run on the server, where a relative URL means nothing, so they call the API at its
// own address (API_ORIGIN, the same variable next.config.ts uses for the /api rewrite). The browser uses the
// generated default client, whose relative URLs go through that rewrite.
export const serverClient = createClient(
  createConfig({ baseUrl: process.env.API_ORIGIN ?? 'http://localhost:8080' }),
);
