import { describe, expect, it } from 'vitest';

import { pushStateFrom, type PushEnvironment } from './push';

const desktopChrome: PushEnvironment = {
  configured: true,
  serviceWorker: true,
  pushManager: true,
  notification: true,
  permission: 'default',
  ios: false,
  runningAsApp: false,
  hasToken: false,
};

describe('pushStateFrom', () => {
  it('is off until the user turns it on, and on once granted with a token', () => {
    expect(pushStateFrom(desktopChrome)).toBe('off');
    expect(pushStateFrom({ ...desktopChrome, permission: 'granted' })).toBe('off'); // granted, but turned off here
    expect(pushStateFrom({ ...desktopChrome, permission: 'granted', hasToken: true })).toBe('on');
  });

  it('says when the browser blocks notifications', () => {
    expect(pushStateFrom({ ...desktopChrome, permission: 'denied', hasToken: true })).toBe('denied');
  });

  it('asks iPhone and iPad users to install first, then works in the Home Screen app', () => {
    const safariTab = { ...desktopChrome, ios: true, pushManager: false, notification: false, permission: null };
    expect(pushStateFrom(safariTab)).toBe('needs-install');
    expect(pushStateFrom({ ...desktopChrome, ios: true, runningAsApp: true })).toBe('off');
  });

  it('is unsupported without Firebase config, a service worker or the Push API', () => {
    expect(pushStateFrom({ ...desktopChrome, configured: false })).toBe('unsupported');
    expect(pushStateFrom({ ...desktopChrome, serviceWorker: false })).toBe('unsupported');
    expect(pushStateFrom({ ...desktopChrome, pushManager: false })).toBe('unsupported');
  });
});
