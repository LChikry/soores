import { useSyncExternalStore } from 'react';

// Whether, and how, this browser can install Soores as an app. Read by the "Install" entries of the rail.
//
// - 'prompt': Chromium browsers (Chrome, Edge, Samsung Internet, Opera). They fire `beforeinstallprompt` when the
//   site is installable; keeping that event lets a button open the browser's own install dialog.
// - 'ios' and 'mac-safari': Safari has no such event, so the button shows where its menu command is.
// - null: already installed or running as the app, or a browser that can't install sites (Firefox on desktop).

export type InstallMethod = 'prompt' | 'ios' | 'mac-safari' | null;

/** The part of `beforeinstallprompt` we use. It is not in TypeScript's DOM types (not a web standard yet). */
type BeforeInstallPromptEvent = Event & { prompt: () => Promise<void> };

/** Browsers that install from a menu command rather than an event, decided from the User-Agent. */
export function manualInstallMethod(userAgent: string, maxTouchPoints: number): Exclude<InstallMethod, 'prompt'> {
  // iPadOS reports itself as a Mac; a touch screen tells them apart. Every browser on iOS can add to the Home
  // Screen from its Share menu.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'ios';
  const isSafari = /Safari\//.test(userAgent) && !/Chrome|Chromium|Edg\/|OPR\/|Firefox/.test(userAgent);
  if (/Macintosh/.test(userAgent) && isSafari) return 'mac-safari';
  return null;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

// Listening as soon as this module loads, not when a component mounts: the event can fire before React hydrates.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep the event for our button instead of letting Chrome on Android show its own banner at a random moment.
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installed = true;
    notify();
  });
}

function isRunningAsApp(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Home Screen apps: Safari's own flag, older than display-mode support.
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getSnapshot(): InstallMethod {
  if (installed || isRunningAsApp()) return null;
  if (deferredPrompt) return 'prompt';
  return manualInstallMethod(navigator.userAgent, navigator.maxTouchPoints);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** How this browser installs the app, or null. Always null on the server and while hydrating. */
export function useInstallMethod(): InstallMethod {
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}

/**
 * Opens the browser's install dialog. An event can open it only once, so it is dropped: if the user accepts,
 * `appinstalled` follows; if they dismiss it, the button stays hidden until Chromium fires `beforeinstallprompt`
 * again, on a later page load.
 */
export async function promptInstall(): Promise<void> {
  const event = deferredPrompt;
  if (!event) return;
  deferredPrompt = null;
  notify();
  await event.prompt();
}
