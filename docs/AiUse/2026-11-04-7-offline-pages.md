# AI Use: Slice 7, pages readable offline

- **Tool:** Claude Code (desktop app), model Claude Opus 5.5.
- **Why:** testing slice 6 in Chrome (DevTools, Network set to Offline), LC expected the content to stay after a
  refresh. Slice 6 only showed a "You're offline" page, because pages were never cached.
- **LC's decision:** keep the pages people open, for offline reading.

## What the AI generated

| Area | Files |
|---|---|
| The service worker keeps each page opened (the last 50), and shows the saved copy when the network fails; the "You're offline" page only for pages never opened. Forms (sign-in, sign-up, adding a resource) aren't kept | `web/public/sw.js` |
| Pages reached through a link inside the app: Next.js fetches only what changes, so the app asks the worker to fetch and keep the page | `web/src/components/shell/ServiceWorker.tsx` (`SaveVisitedPages`), `web/src/app/[lang]/layout.tsx` |
| Thumbnails from other websites: kept once seen (the last 200), when the website allows it (CORS) | `web/public/sw.js` |
| A line under the top bar while offline: pages are shown as last seen | `web/src/components/shell/OfflineNotice.tsx`, `TopBar.tsx`, `messages/*.json` |

## Why it is safe to keep pages

- The HTML of a page holds no personal data: who is signed in is only worked out in the browser (`AccountItem`,
  `useMe`), and Server Components call the API without the visitor's cookies. The slice 6 reviewers checked this.
- `/api/*` is still never touched by the worker.
- Saved pages belong to one build: a new deploy deletes them, since they name that build's files.

## Bug found on the way

The `Content-Security-Policy` that slice 6 put on `/sw.js` (`default-src 'self'`, from the Next.js PWA guide) also
limits what the worker itself may fetch. Once the worker handled thumbnails, every thumbnail from another website was
blocked and the cards showed only their placeholder art. Fixed with `connect-src 'self' https:` in
`web/next.config.ts`.

## How it was validated

- `pnpm typecheck`, `pnpm lint`, `pnpm test` (13 tests), `pnpm build`.
- Live, on a production build (`next start`), with the server then stopped to simulate a lost connection:
  - Online: Explore (loaded by the browser), a resource opened by clicking its card, and a search (`?q=css`) were
    all saved. Thumbnails from websites that allow CORS (YouTube, Wikimedia, spring.io) were saved; MDN's, which
    refuses CORS, still displayed.
  - Server stopped: reloading the search showed its results; clicking Explore in the rail showed the saved feed,
    thumbnails included; the opened resource showed its full page; a resource never opened showed the
    "You're offline" page.
  - The offline line appears under the top bar on saved pages, and not on the "You're offline" page. (The browser
    used for testing can't switch itself offline, so its offline status was simulated for this check.)
  - No React or hydration errors in the console.
- Not checked: Chrome's own Offline switch in DevTools, and a real phone.
