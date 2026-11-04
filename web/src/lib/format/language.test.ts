import { describe, expect, it } from 'vitest';

import { languageNamer } from './language';

describe('languageNamer', () => {
  it('names a language in the interface language, capitalized', () => {
    expect(languageNamer('fr')('en')).toBe('Anglais');
    expect(languageNamer('en')('fr')).toBe('French');
  });
});
