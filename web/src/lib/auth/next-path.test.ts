import { describe, expect, it } from 'vitest';

import { safeNextPath, signInHref } from './next-path';

describe('safeNextPath', () => {
  it('keeps paths on this site', () => {
    expect(safeNextPath('/en/resources/new', '/en')).toBe('/en/resources/new');
    expect(safeNextPath('/fr/search?q=x', '/fr')).toBe('/fr/search?q=x');
    expect(safeNextPath('/%09/x', '/en')).toBe('/%09/x'); // an encoded tab is just part of the path
  });

  it('refuses anything that could leave the site', () => {
    const outside = [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example', // browsers drop the tab: "//evil.example"
      '/\n/evil.example',
      'javascript:alert(1)',
      '',
      null,
    ];
    for (const next of outside) expect(safeNextPath(next, '/en')).toBe('/en');
  });
});

describe('signInHref', () => {
  it('encodes where to come back to', () => {
    expect(signInHref('en', '/en/resources/new')).toBe('/en/sign-in?next=%2Fen%2Fresources%2Fnew');
  });
});
