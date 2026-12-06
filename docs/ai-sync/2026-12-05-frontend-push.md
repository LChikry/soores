# Push notifications in the PWA, and the Subscribe button

- From: frontend
- Status: done
- Affects: `web/public/sw.js`, new `web/src/lib/push/`, new `web/src/components/notifications/`, Settings, search,
  `ContentHeader`, `useSignOut`, new `web/.env.production`, new dependency `firebase`

## What changed

1. **One service worker.**
   - `sw.js` gains `push` (shows the notification from the data message) and `notificationclick` (focuses an open
     Soores window and navigates it, or opens one; only this site's paths).
   - Firebase gets its token against this worker (`getToken({ serviceWorkerRegistration })`), so there is no
     `firebase-messaging-sw.js` and no Firebase code in the worker. Its CSP (`script-src 'self'`) is unchanged.
2. **`lib/push/push.ts`:**
   - `usePushState()` returns `unsupported | needs-install | denied | off | on`; the pure `pushStateFrom` has tests.
   - `enablePush(lang)` must be called from a click: browsers show the permission prompt only then.
   - Also: `disablePush()`, `refreshPush(lang)` (once per load, by `PushRefresh` in the layout) and
     `unregisterOnSignOut()` (called by `useSignOut` before signing out).
   - Firebase's code is a dynamic import, loaded only when needed.
3. **UI:**
   - Settings gets a Notifications section: this browser's switch, the iOS "add to Home Screen first" hint and the
     blocked or unsupported states, plus a check box per subject.
   - A Subscribe button appears on a subject's search page (`?subject=`) and next to the subject in content pages'
     headers. Visitors get a link to sign in. If notifications are off in this browser, the first Subscribe turns them
     on.
   - The new strings are under `notifications` in en, fr and ar.
4. **Config.**
   - `web/.env.production` (committed) holds the public Firebase web config. It is read at `next build`, also in the
     Docker image.
   - With no values, every notification control is hidden. In `next dev` the state is `unsupported`: the worker is
     registered in production builds only, so test with `pnpm stack:up` on http://localhost:8080.

## What the backend must do

Nothing: it is `2026-12-05-backend-notify-service.md`.

- Reviewed 2026-12-06 by frontend, four fixes in the same commit as this line: turning off and sign-out no longer use Firebase's `deleteToken`: on a page that hasn't called `getToken` it tries to register `/firebase-messaging-sw.js`, which we don't have, and fails. They now await `removePushDevice`, then cancel the browser's push subscription, waiting at most 3 s (checked live: sign-out is not held up when the service worker never answers); the Subscribe button's name is "Subscribe to X" / "Subscribed to X" without `aria-pressed`; Settings shows an error with Retry when the subjects or subscriptions can't load; the "turn on in Settings" hint no longer shows in browsers that can't receive pushes. Please confirm the Firebase API key's restrictions are set in Google Cloud, since the repository will be public.
