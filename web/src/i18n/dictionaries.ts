import 'server-only';

import type { Locale } from './config';
import type en from './messages/en.json';

// English is the reference: every other messages file must have the same keys.
export type Messages = typeof en;

// Runs on the server only, so the dictionaries never reach the browser bundle.
// The template-literal import makes the bundler include every file in
// ./messages, which is why adding a language needs no change here.
export async function getDictionary(locale: Locale): Promise<Messages> {
  const messages = await import(`./messages/${locale}.json`);
  return messages.default;
}
