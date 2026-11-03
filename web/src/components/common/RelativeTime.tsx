'use client';

// Client Component: "7d ago" depends on the current time, so it is computed
// in the browser after hydration.
//
// Why not on the server: the page is prerendered and cached, so a server-made
// "7d ago" would go stale, and Cache Components rejects reading the current
// time during prerendering. Text that differs between the server HTML and the
// browser's first render also causes a hydration error. So both render the
// absolute date (formatted by the server and passed in), then the browser
// switches to the relative text.

import { useSyncExternalStore } from 'react';

import type { Locale } from '@/i18n/config';
import { formatRelativeTime } from '@/lib/format/date';

// A tiny "clock" store shared by every <RelativeTime> on the page: one timer
// for all of them, ticking once a minute so "5m ago" stays true.
let now: number | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(onChange: () => void) {
  if (listeners.size === 0) {
    // First subscriber after a quiet period (e.g. a client-side navigation
    // back to a page with cards): refresh the time, which may be stale.
    // React re-reads the snapshot right after subscribing.
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((listener) => listener());
    }, 60_000);
  }
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

const getNow = () => (now ??= Date.now());
// During server rendering and hydration there is no "now": render the date.
const getServerNow = () => null;

type RelativeTimeProps = {
  dateTime: string; // ISO 8601
  locale: Locale;
  absolute: string; // e.g. "Oct 9, 2026", formatted on the server
  relativeStyle: Intl.RelativeTimeFormatStyle;
};

export function RelativeTime({ dateTime, locale, absolute, relativeStyle }: RelativeTimeProps) {
  const currentTime = useSyncExternalStore(subscribe, getNow, getServerNow);
  const text =
    currentTime === null ? absolute : formatRelativeTime(dateTime, currentTime, locale, relativeStyle);

  return (
    <time dateTime={dateTime} title={absolute}>
      {text}
    </time>
  );
}
