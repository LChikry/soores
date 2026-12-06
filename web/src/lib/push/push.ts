import { useSyncExternalStore } from 'react';

import type { Locale } from '@/i18n/config';
import { registerPushDevice, removePushDevice } from '@/lib/api/generated';
import { manualInstallMethod } from '@/lib/pwa/install';

// Push notifications on this browser, through Firebase Cloud Messaging (FCM).
//
// The page asks Firebase for this browser's registration token, giving it our own service worker (public/sw.js), so
// the PWA keeps one worker and Firebase's own worker (firebase-messaging-sw.js) never runs. The notify service
// sends data-only messages to the token; sw.js shows them and opens the page on click. Firebase's code is loaded
// only when the user turns notifications on (dynamic import), so ordinary pages don't download it.
//
// The token is kept in localStorage: "on" means this browser has one, and it is sent again at each start
// (refreshPush), since Firebase may change it. Signing out removes it (unregisterOnSignOut), so the next person on a
// shared computer doesn't get the previous one's notifications.

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
};
const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || undefined; // empty: Firebase's default key

/** Whether this build has a Firebase project at all (.env.production). Without one no notification control shows. */
export const pushConfigured = Object.values(firebaseConfig).every(Boolean);

const TOKEN_KEY = 'soores.push.token';

/**
 * - unsupported: no service worker (development, old browsers), no Push API, or no Firebase project in this build
 * - needs-install: iPhone and iPad, where only a site added to the Home Screen and opened from there gets pushes
 * - denied: the user blocked notifications for this site in the browser
 * - off / on: notifications can be turned on, or are on in this browser
 */
export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

export type PushEnvironment = {
  configured: boolean;
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  permission: NotificationPermission | null;
  ios: boolean;
  runningAsApp: boolean;
  hasToken: boolean;
};

export function pushStateFrom(env: PushEnvironment): PushState {
  if (!env.configured) return 'unsupported';
  // iOS only exposes the Push API to Home Screen apps: in Safari's tabs it is missing, which isn't a dead end.
  if (env.ios && !env.runningAsApp) return 'needs-install';
  if (!env.serviceWorker || !env.pushManager || !env.notification) return 'unsupported';
  if (env.permission === 'denied') return 'denied';
  return env.permission === 'granted' && env.hasToken ? 'on' : 'off';
}

function storedToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null; // storage blocked (private browsing settings)
  }
}

function storeToken(token: string | null) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Without storage the switch simply shows "off" on the next visit.
  }
}

function environment(): PushEnvironment {
  const notification = 'Notification' in window;
  return {
    configured: pushConfigured,
    // The worker is only registered in production builds (components/shell/ServiceWorker.tsx).
    serviceWorker: 'serviceWorker' in navigator && process.env.NODE_ENV === 'production',
    pushManager: 'PushManager' in window,
    notification,
    permission: notification ? Notification.permission : null,
    ios: manualInstallMethod(navigator.userAgent, navigator.maxTouchPoints) === 'ios',
    runningAsApp:
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    hasToken: storedToken() !== null,
  };
}

let snapshot: PushState | null = null;
const listeners = new Set<() => void>();
const changed = () => {
  snapshot = null;
  listeners.forEach((listener) => listener());
};

function getSnapshot(): PushState {
  snapshot ??= pushStateFrom(environment());
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // The user may change the permission in the browser's settings while the page is open.
  const onVisible = () => document.visibilityState === 'visible' && changed();
  document.addEventListener('visibilitychange', onVisible);
  return () => {
    listeners.delete(listener);
    document.removeEventListener('visibilitychange', onVisible);
  };
}

/** This browser's notification state. 'unsupported' on the server and while hydrating. */
export function usePushState(): PushState {
  return useSyncExternalStore(subscribe, getSnapshot, () => 'unsupported');
}

async function messaging() {
  const [{ getApps, initializeApp }, { getMessaging }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  return getMessaging(getApps()[0] ?? initializeApp(firebaseConfig));
}

async function currentToken(): Promise<string> {
  const { getToken } = await import('firebase/messaging');
  const registration = await navigator.serviceWorker.ready;
  return getToken(await messaging(), { vapidKey, serviceWorkerRegistration: registration });
}

/**
 * Turns notifications on in this browser. Call it straight from a click: browsers only show the permission prompt
 * in answer to one. Resolves to the new state; throws if Firebase or the API failed.
 */
export async function enablePush(lang: Locale): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    changed();
    return getSnapshot();
  }
  const token = await currentToken();
  await registerPushDevice({ body: { token, locale: lang }, throwOnError: true });
  storeToken(token);
  changed();
  return getSnapshot();
}

/** How long turning off (and so signing out) waits for the browser to drop its push subscription. */
const UNSUBSCRIBE_WAIT_MS = 3000;

/** Resolves when `promise` settles or after `ms`, whichever comes first; never rejects. */
export function settleWithin(promise: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    promise
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        resolve();
      });
  });
}

/**
 * Turns them off in this browser: the server forgets this device, then the browser drops its push subscription, so
 * nothing reaches it even if the server call failed (offline). Firebase's deleteToken is not used: on a page that
 * hasn't called getToken it tries to register Firebase's own worker (/firebase-messaging-sw.js, which we don't have)
 * and fails. Without the subscription the FCM token is dead anyway, and the next getToken makes a new one. The wait is
 * bounded (UNSUBSCRIBE_WAIT_MS) so sign-out never hangs on it.
 */
export async function disablePush(): Promise<void> {
  const token = storedToken();
  storeToken(null);
  changed();
  if (!token) return;
  await removePushDevice({ body: { token } }).catch(() => {});
  const unsubscribe = (async () => {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    await subscription?.unsubscribe();
  })();
  await settleWithin(unsubscribe, UNSUBSCRIBE_WAIT_MS);
}

/**
 * At each start, signed in with notifications on: sends the token again (Firebase may have replaced it; the server
 * also learns the browser is still in use and its current language). Once per page load.
 */
let refreshed = false;
export async function refreshPush(lang: Locale): Promise<void> {
  if (refreshed || getSnapshot() !== 'on') return;
  refreshed = true;
  try {
    const token = await currentToken();
    await registerPushDevice({ body: { token, locale: lang }, throwOnError: true });
    storeToken(token);
  } catch {
    // Offline or Firebase unreachable: the stored token stays, and the next start tries again.
  }
}

/** Before signing out: this browser stops receiving the account's notifications. Never fails the sign-out. */
export async function unregisterOnSignOut(): Promise<void> {
  if (typeof window === 'undefined' || !storedToken()) return;
  await disablePush().catch(() => {});
}
