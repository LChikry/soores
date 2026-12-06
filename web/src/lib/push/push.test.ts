import { describe, expect, it, vi } from 'vitest';

import { pushStateFrom, settleWithin, type PushEnvironment } from './push';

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

describe('settleWithin', () => {
  it('goes on after the limit when the promise never settles (sign-out must not hang on Firebase)', async () => {
    vi.useFakeTimers();
    let done = false;
    const waiting = settleWithin(new Promise(() => {}), 3000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(2999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await waiting;
    expect(done).toBe(true);
    vi.useRealTimers();
  });

  it('resolves as soon as the promise settles, even when it rejects', async () => {
    await expect(settleWithin(Promise.resolve('ok'), 60_000)).resolves.toBeUndefined();
    await expect(settleWithin(Promise.reject(new Error('offline')), 60_000)).resolves.toBeUndefined();
  });
});
