import { describe, expect, it } from 'vitest';

import { manualInstallMethod } from './install';

const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/138.0.7204.156 Mobile/15E148 Safari/604.1',
  // iPadOS Safari asks for desktop sites by default and sends a Mac User-Agent.
  ipadDesktop:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  macSafari:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36',
  macEdge:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36 Edg/138.0.0.0',
  macFirefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:141.0) Gecko/20100101 Firefox/141.0',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
};

describe('manualInstallMethod', () => {
  it('shows the Share-menu steps on every iOS browser', () => {
    expect(manualInstallMethod(UA.iphoneSafari, 5)).toBe('ios');
    expect(manualInstallMethod(UA.iphoneChrome, 5)).toBe('ios');
  });

  it('tells an iPad apart from a Mac by its touch screen', () => {
    expect(manualInstallMethod(UA.ipadDesktop, 5)).toBe('ios');
    expect(manualInstallMethod(UA.macSafari, 0)).toBe('mac-safari');
  });

  it('leaves Chromium browsers to their install event', () => {
    expect(manualInstallMethod(UA.macChrome, 0)).toBeNull();
    expect(manualInstallMethod(UA.macEdge, 0)).toBeNull();
    expect(manualInstallMethod(UA.androidChrome, 5)).toBeNull();
  });

  it('offers nothing where the browser cannot install sites', () => {
    expect(manualInstallMethod(UA.macFirefox, 0)).toBeNull();
  });
});
