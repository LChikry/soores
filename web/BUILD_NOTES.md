# Build notes: web (Release 1 Explore page, Release 2 features)

> **Since iteration 1 (2026-11-03):** data comes from the Spring API, not `data/dummy/` (deleted).
> `lib/api/generated/` is generated from `openapi.json` (`pnpm api:gen` at the root); `lib/api/contents.ts`
> fetches the first page on the server, `ContentFeed` loads the next ones in the browser (TanStack Query) and
> virtualizes rows (TanStack Virtual). Cards are therefore client code, rendered to HTML on the server for the
> first page. Durations come in minutes, so cards show "19 min" / "4h 26m", never a clock. `/api/*` is
> rewritten to Spring (`next.config.ts`) and skipped by `proxy.ts`. The rest of this file describes iteration 1.

## Release 2 (2026-11-19)

Plan: [release_2_frontend.md](../docs/4_product_launches_alignment/release_2_frontend.md) (F0 to F8) against the real
Release 2 API. The rules in "Where each rule lives" below still hold: Next.js only renders, public pages read no
cookies, Server Components by default, generated client only, logical directions, every string in en/fr/ar.

### Folder map (new in Release 2)

```
src/
  app/[lang]/
    resources/[id]/ guides/[id]/ paths/[id]/   content pages (page.tsx) + not-found.tsx → PrivateContent
    guides/new/ guides/[id]/edit/ paths/new/ paths/[id]/edit/    builders (static shells)
    ranking/ u/[username]/ settings/ me/
    moderation/ moderation/blocklist/ moderation/audit/ admin/users/ admin/subjects/
  components/
    community/     VoteControl, ShareMenu, ReportDialog (+ ReportButton), CommentThread, SignInPrompt
    moderation/    ModeratorToolbar, ReasonDialog, ResourceMetadataDialog, actions.ts
    curation/      AnnotationEditor, AnnotationView
    content-page/  ContentHeader (+ LevelSpan), ContentActions, Banners, MiniCard, PrivateContent
    resource/ guide/ path/   ResourceView, GuideView + GuideBuilder, PathView + PathBuilder
    builder/       AddBox, EntryRow, DetailsFields, BuilderFrame, CreateDraft, BuilderPage
    search/        FilterPanel (loaded on first use), AsyncMultiSelect, ActiveFilters, SortSelect
    profile/       SettingsForm, MyStuff, ProfileActions
    staff/         ModerationQueue, Blocklist, AuditLog, AdminUsers, AdminSubjects, BlockDialog, StaffGuard, StaffNav
    common/        Markdown (react-markdown, raw HTML skipped)
  lib/
    api/problem.ts        problem codes → localized messages
    auth/roles.ts         useRole(), canModerate, isAdmin (reports "unknown" until hydrated)
    curation/             annotations (kinds, clock parsing, checks), documents (API ↔ builder mapping, reordering),
                          fieldErrors (422 map → field messages), useAutosave
    search/filters.ts     filters and ranking ↔ URL ↔ GET /contents query
```

### How the main pieces work

- **Content pages** share one layout (`ContentHeader`): subject, title, a byline sentence linking the profile, the
  level span (Soores' five levels drawn as a ladder with the covered stretch in the subject's hue: the one
  distinctive element of the design pass), facts, thumbnail, then the action bar. The page body is server-rendered
  and cached (`'use cache'`: resources about a minute, guides and paths 30 seconds); votes, comments, owner and
  moderator tools load in the browser.
- **Removed content and drafts.** The server reads the API without cookies, so a removed resource or a draft is a 404
  there. Each content route's `not-found.tsx` renders `PrivateContent`, which asks again from the browser with the
  session: the author and moderators get the page with a banner, everyone else the 404 they already had (status 404
  either way).
- **Builders** keep a working copy (`lib/curation/documents.ts`), autosave the whole document about 1.5 s after the
  last change with its `version` (`useAutosave`), stop on `409 stale_version` with "Reload latest", and show the
  server's 422 field map inline (`fieldErrors.ts`, `itemErrors`). One add box: paste a link (known → attached,
  `409` from drafts → attached, new → inline card → `POST /resources` → attached, `blocked` → explained) or type to
  search. Items move with Up/Down buttons (announced through a live region) or by dragging; paths move items across
  sections.
- **Search filters** live in the URL (`lib/search/filters.ts`). The panel is a `Sheet` (end side from 768 px, bottom
  on phones) loaded with `next/dynamic` on first use. Chips are plain links to the same search without that value.
  Typing new words on the search page keeps the filters (hidden inputs).
- **Ranking** is `GET /contents?sort=score&period=…` with tabs and selects in the URL; the feed numbers the cards.
- **Staff pages** are static shells; `StaffGuard` checks the role in the browser; the API enforces it anyway.

### Deviations and additions (Release 2)

1. **Period default is "all time"** on the ranking page (release_2.md lists the periods, not a default): a new
   install has few votes this week.
2. **Removed/draft content is shown from the 404 page** (see above) instead of the server reading the session, to keep
   the "public pages read no cookies" rule.
3. **Guide and path pages cache 30 seconds**, not a minute, so an author sees an edit soon after saving; a
   moderator's removal reaches cached pages within that time (the toolbar itself reads the live state).
4. **Markdown raw HTML is dropped**, not shown as text (react-markdown `skipHtml`); the builder hint says so.
5. **Comment count on content pages** isn't shown: the detail responses don't carry it (ai-sync note).
6. **Card counts are numbers with icons** ("▲ 4", "💬 2") rather than "4 votes", to avoid plural forms in three
   languages; screen readers get "Net votes: 4".
7. **New dependency:** `react-markdown` (guide notes). New shadcn components: alert-dialog, badge, checkbox, popover,
   radio-group, separator, sheet, tabs, textarea (`ui/` stays generated; their English-only close buttons are not
   used: `showCloseButton={false}`).

### Results (Release 2)

Run on 2026-11-19 against `pnpm build && next start` (Next.js 16.4.2) and the `dev` Spring profile with the B6 seed,
in the Claude desktop app's built-in Chromium browser.

| Check | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` | Pass. 59 Vitest tests (annotations, filters/ranking ↔ URL, API ↔ builder documents and reordering, 422 field errors, problem codes, messages parity across en/fr/ar with placeholders). Explore `/en /fr /ar` still ○ Static; content, search, ranking and profile pages ◐ Partial Prerender; builders, settings, My stuff and staff pages are static shells. |
| Demo script (F8) | 1. Visitor filters search (type, subject, website via the async combobox; chips, sort), votes → sign-in prompt → back. 2. Builds and publishes a path, quick-adding a new Wikipedia link (draft → inline card → resource → attached) plus a search hit. 3. Votes, comments, reports. 4. Moderator removes the reported resource and bans its author from the toolbar; the audit log shows both with reasons; the author's sign-in says "This account is banned: …"; visitors get a 404 (after the cache refresh) and the path shows "Removed by moderators"; the moderator still sees the page with the banner and Restore. 5. Admin promotes a user to moderator; adds a subject (a duplicate name is refused). 6. Ranking with tabs, subject and period. |
| Also tried | Guide builder end to end (time-range annotation with a deliberate end-before-start error, Markdown preview, publish refused then accepted); username clash in settings; profile, My stuff; queue dismiss; blocklist and audit pages; staff page as a user ("for moderators and administrators"). |
| RTL and phones | Arabic at 375 px: search + bottom-sheet filters, resource, guide and path pages, both builders, ranking: no horizontal scroll (`scrollWidth` = 375), rank badge and arrows mirrored. |
| Lighthouse 13.6 mobile (performance / accessibility / best practices / SEO) | Explore 89/100/73/100, search 81/100/96/63 (noindex by design), guide 84/100/73/91, path 85/100/96/91. LCP 3.9–5.2 s (first-row thumbnails from other sites, now eager + high priority; was 79 and 77 for Explore and search before that fix). |
| Lighthouse 13.6 desktop | Explore 98, search 95, guide 100, path 98 performance; accessibility 100 everywhere. |
| Best practices < 100 | The visitor `401` from `GET /users/me` is logged by the browser as a console error, and image hosts (Wikimedia) set third-party cookies. Neither is fixable in `web/`; the first is an ai-sync request. The mobile "meta description" miss on guide/path is Next.js streaming metadata to non-bot browsers (the HTML has it; desktop scores 100). |
| Keyboard and screen readers | Vote buttons are `aria-pressed` toggles in a labelled group with the count read as "Net votes: N"; menus and dialogs are Radix (arrow keys, Escape, focus returns); every moderator dialog focuses its reason; the add box is a combobox (arrows, Enter, Escape); builder items move with labelled Up/Down buttons whose result is announced in a live region (drag is the pointer-only extra); errors are tied to fields with `aria-describedby`. |

**Not verified:** a two-tab `stale_version` conflict (the code path exists, it wasn't reproduced by hand), screen
readers other than the accessibility tree, and the Next.js security upgrade the build recommends (16.4.2 is flagged;
out of scope for this release).

Written by Claude (AI assistant) on 2026-10-16 from the brief in `Claude outputs/explore-page-iteration-1/`. Nothing is committed: review, then commit.

## Install and run

Node.js 20.9 or later, pnpm through Corepack (the version is pinned in `package.json`). Commands: see [README.md](README.md).

## Folder map

```
src/
  proxy.ts                      / and any path without a locale → /{lang}… (Accept-Language)
  app/globals.css               Tailwind, shadcn tokens, Soores tokens (badge, tints), font stacks
  app/[lang]/
    layout.tsx                  root layout: <html lang dir>, fonts, theme, skip link, shell
    page.tsx                    Explore
    search/page.tsx             search results (streamed)
    not-found.tsx               localized 404 (with the shell)
    [...rest]/page.tsx          catch-all → notFound(), so unknown URLs get the page above
    ranking/ sign-in/ sign-up/ about/ contact/ terms/ privacy/ feedback/ copyrights/
    resources/[id]/ guides/[id]/ paths/[id]/      "Coming soon" placeholders
  components/
    shell/      TopBar, NavRail, RailItem, SearchBox, CreateButton, LanguageMenu, ThemeMenu, HelpMenu
    content/    ContentGrid, ContentGridSkeleton, ContentCard, CardThumbnail, ContributorAvatar
    common/     RelativeTime, ComingSoon
    ui/         shadcn/ui components, generated by the CLI (not edited)
  lib/api/      types.ts (card DTO), contents.ts (the only data module)
  lib/format/   duration, number, date, initials, hue
  lib/site.ts   public origin for metadata URLs
  i18n/         config.ts, dictionaries.ts, interpolate.ts, params.ts (getLocale), messages/{en,fr,ar}.json
  data/dummy/   contents.json (imported only by lib/api/contents.ts)
```

## Dependencies

Added 2026-12-05: `firebase` (web push, `lib/push/push.ts`). Only `firebase/app` and `firebase/messaging` are used,
through dynamic imports, so pages download them only when notifications are turned on or refreshed. Its two install
scripts are declined in `pnpm-workspace.yaml` (not needed).

From the brief: `next-themes`, `@phosphor-icons/react`, `@formatjs/intl-localematcher`, `negotiator` (+ `@types/negotiator`). Added by `shadcn init`/`add`, not by hand: `radix-ui` (the primitives), `class-variance-authority` (button variants), `cn` (shadcn's own clsx + tailwind-merge replacement), `tw-animate-css` (menu/dialog animations), `shadcn` (only for `shadcn/tailwind.css`). `lucide-react`, which init also adds, was removed in favor of Phosphor.

## Where each rule lives

| Rule (brief §5–6) | Where |
|---|---|
| Next.js only renders | No Route Handlers, no Server Actions, no `app/api`. `/api/*` is a rewrite to Spring (`next.config.ts`); signed-in actions call it from the browser. |
| API access in one place | Server Components read through `lib/api/contents.ts` and `lib/api/resources.ts` (`server-only`, cached); Client Components use the generated client (`lib/api/generated`, set up in `lib/api/browser-client.ts`). |
| Public pages read no cookies/headers | Only `proxy.ts` reads `Accept-Language`. Theme lives in `localStorage` (next-themes); the server never sees it. `/en` is served as `x-nextjs-cache: HIT` with `Cache-Control: s-maxage=60, stale-while-revalidate=3540`. |
| Server Components by default | `'use client'` only where the browser is needed: the shell menus, the feed (infinite + virtual), forms, session-dependent UI (`AccountItem`, `CreateButton`, `RequireSignIn`), `error.tsx` (plus the shadcn files in `ui/`). Each says why at the top. |
| Logical directions only | start/end, ps/pe, ms/me everywhere; arrows flip with `rtl:-scale-x-100`; rail menus open to `right` or `left` from `useDirection()`. |
| `/` redirect | `proxy.ts`: 307 to the best match of en/fr/ar, default en, with `Vary: Accept-Language`. |
| Layout prerendered per locale | `generateStaticParams` in `app/[lang]/layout.tsx`; unknown `lang` → `notFound()`. |
| Explore fully static | `app/[lang]/page.tsx` reads only `params`; data from `getExploreContents()` (`'use cache'`, `cacheLife('minutes')`, `cacheTag('explore')`). Build lists `/en /fr /ar` as ○ Static. |
| Search: static shell, streamed results | `searchParams` is read only in `SearchResults`, inside `<Suspense fallback={<ResultsSkeleton/>}>`. `searchContents(q)` uses `'use cache'` + `cacheLife('minutes')` + `cacheTag('search')`. Build lists it as ◐ Partial Prerender. |
| Strings to Client Components as props | Layout/TopBar pass only the sub-objects each component shows (`dict.nav`, `dict.create`…). `getDictionary` is `server-only`. |
| Explore metadata | `generateMetadata` in `app/[lang]/page.tsx`: title, description, Open Graph, canonical and `hreflang` alternates (+ `x-default`). |

## Deviations from the brief, and why

1. **Extra message keys.** `time.relativeStyle`: CLDR's French *narrow* relative time prints "-7 j", so French uses `short` ("il y a 7 j"); en/ar keep `narrow`. `notFound.*` for the localized 404. Both are in all three messages files; fr/ar wording is a draft.
2. **Catch-all `[...rest]` route.** Without it, an unknown URL such as `/en/nope` gets Next's default English 404 (no `lang`, no shell), because the root layout is `[lang]/layout.tsx`. Cache Components needs one sample param for it (`['not-found']`), which still answers 404. The page itself is rendered in the browser (open question 4).
3. **Detail placeholders have `generateStaticParams`** from the dummy ids (via `getExploreContents()`), as the brief anticipated: without known ids, the rail's `usePathname()` blocks prerendering. Any other id still renders "Coming soon" (200) because the page doesn't read `id`; the real page must `notFound()` unknown ids.
4. **Phone "More" menu shows labelled groups, not submenus.** At 320 px a Help submenu opened at x = −80 px (no room beside its parent). One menu with Language / Theme / Help groups fits.
5. **Create dialog has no × button.** shadcn's built-in close button has an English-only label. "Not now" and Escape close it.
6. **Path durations drop every zero unit** ("1d 5m", "1d"), not only leading ones. The brief's examples are unchanged.
7. **Search matches every word** of the query (AND, accent- and case-insensitive), not the whole query as one substring. "machine learning" finds titles with both words in any order.
8. **No shadcn `Input`.** The search field is part of a composite control (icon, clear button, attached Filters), so it is a plain `<input>`; `ui/input.tsx` was removed.
9. **4-column breakpoint is a theme breakpoint (`wide`, 100rem).** An arbitrary `min-[1600px]:` is sorted before Tailwind's rem breakpoints and loses to `lg:grid-cols-3`; a breakpoint named `3xl` is silently ignored by Tailwind 4.3.
10. **`shadcn` init used the Radix base (`radix-nova`) with `--rtl`, and `iconLibrary: "phosphor"`** so generated components use Phosphor, not lucide.
11. **Menus pass a physical `side` to Radix** (`'left' | 'right'`), against the letter of "logical directions only": Radix only accepts physical sides. `NavRail` picks it from `useDirection()`, so menus still open towards the content in both directions.
12. **Lighthouse fixes.** The first mobile run scored Accessibility 96: the resource-type line on placeholder thumbnails ("Tutorial") had `opacity-80`, giving 4.2–4.46:1; the opacity is gone. `IBM_Plex_Sans` now preloads only the `latin` subset (was `latin` + `latin-ext`, a 26 KB preload competing with the first title, the LCP element); next/font still declares every subset, so other glyphs load on demand.
13. **Darker focus ring in light mode.** shadcn's `--ring` (`oklch(0.708 0 0)`) is 2.6:1 on white; focus indicators need 3:1 (WCAG 1.4.11). Now `oklch(0.556 0 0)`, 4.7:1. Muted text was darkened the same way (`0.556` → `0.5`) to keep 4.5:1 on the muted hover/skeleton background.
14. **Small additions not in the brief:** `noindex` on search and placeholder pages; canonical URL and `x-default` hreflang on Explore; `og:locale` derived as `en_US` / `fr_FR` / `ar_EG` (Open Graph wants language_TERRITORY); `Vary: Accept-Language` on the redirect; `lang` on each card title (`contentLanguage`, so Arabic titles get the Arabic font in any interface); a type icon on wide placeholder thumbnails; `title` with the full date on relative times; `scroll-padding` so the sticky bars never cover a focused card.

## Results (brief §11)

Run on 2026-10-16 against `npm run build && npm start` (Next.js 16.4.2), in the Claude desktop app's built-in Chromium browser, plus `curl`.

| Check | Result |
|---|---|
| `npm run lint`, `tsc --noEmit`, `npm run build` | Pass. No Cache Components errors. `/en /fr /ar` ○ Static; `/{lang}/search` ◐ Partial Prerender. |
| `/` redirects | 307 → `/en` by default, `/fr` with `Accept-Language: fr-FR`, `/ar` with `ar`; `/search?q=x` → `/ar/search?q=x` (query kept). |
| `/en` cards | 18. First three: Guide · Newcomer → Competent · 395 Score · 13:50 / Resource · Beginner → Intermediate · 37K Score · 5 min / Path · Competent → Expert · 1K Score · 1d 23h 5m. Relative times switch to "7d ago" after hydration. |
| `/ar`, `/fr` | `/ar`: `lang="ar" dir="rtl"`, rail on the right, badges mirrored, arrows flipped, Arabic labels, long rail labels wrap. `/fr`: French labels, "il y a 7 j". |
| Theme | Light/Dark/System radio menu; choice saved in `localStorage` and restored on reload; the theme script runs before the first element of the page, so no flash. Moon/Sun icon switches by CSS. |
| Keyboard | Skip link first → focuses `main` → next Tab is the first card (ring visible, not under the header). Tab order: wordmark, search, Filters (tooltip announced through `aria-describedby`), Create, Explore (`aria-current="page"`), Ranking, Sign in, Language, Theme, Help, cards. Create dialog: Enter opens, focus on "Not now", Escape closes, focus returns to Create; links close it and navigate. Menus: Enter opens on the first item, arrows move, Escape returns focus. |
| Search | `python` → the Python guide; `thermo` → "Les bases de la thermodynamique…"; empty → "Type a word to search."; `zzz` → "No results for “zzz”…". The field shows the query. |
| Widths | 320, 768, 1280, 2560 px: no horizontal scroll (`scrollWidth` = viewport). 1 / 2 / 3 / 4 columns with even 16 px gaps. 320–767 px: bottom bar (Explore, Ranking, Sign in, More) and two-row top bar. |
| Unknown URLs | `/en/nope`, `/ar/x/y` → 404 with the localized not-found page inside the shell (rendered in the browser, see open question 4). |
| Lighthouse 13.5 (mobile, `/en`) | **Performance 94** (median of 3: 93, 94, 96), **Accessibility 100, Best Practices 100, SEO 100**. FCP 1.4 s, LCP 3.0 s (2.7–3.1), TBT 30 ms, CLS 0, Speed Index 1.4 s. Default mobile settings (simulated slow 4G, 4× CPU), Chrome for Testing headless shell 155, against `npm start` on localhost. NFR-PRF-04 (≥ 80) met. |
| Lighthouse 13.5 (desktop, `/en`) | Performance 100, Accessibility 100, Best Practices 100, SEO 100. FCP 0.4 s, LCP 0.7 s, TBT 0 ms, CLS 0. |

**Code review** (two read-only reviewers, Standards and Spec). Fixed: `og:locale` format, serif used only for the wordmark, hover now elevation + border, `60 min` rounding edge, even gaps, duplicated locale-checking code (`i18n/params.ts` `getLocale`), duplicated menu code (`RailMenu`, `MenuSection`), `--hue` style helper, `score.ts` → `number.ts`, label prop types derived from `Messages`, `Locale` instead of `string`, missing comments. Investigated, not fixable here: the 404 rendering (open question 4) and the no-JavaScript search field (open question 5). Not changed: one file per placeholder route (file-based routing), `ContentCard` type vs component name (both named by the brief).

## Open questions for LC

1. **Arabic digits.** Plain `ar` currently gives Latin digits in both Node 22 (ICU 77) and Chromium ("395 نقطة", "قبل 7 أيام"). Want Arabic-Indic digits? Use `ar-u-nu-arab`; want Latin guaranteed everywhere? Use `ar-u-nu-latn` (or `ar-MA`). Either way, pin it: an unpinned `ar` can format differently on an older browser than on the server.
2. **French and Arabic level names** (Néophyte… / مستجدّ…) and all fr/ar strings are drafts to review.
3. **Explore order** is newest first. Should it be by ranking score, or mixed?
4. **404 pages render in the browser.** With Cache Components and a dynamic root layout (`app/[lang]/layout.tsx`), any `notFound()` under `[lang]` makes Next.js 16.4 send the 404 status with an empty `<html id="__next_error__">` document; the browser then renders the localized page. Status and `noindex` are right for crawlers, but visitors without JavaScript see a blank page. Verified with a bare layout, so it is framework behavior, not this code. Options: accept it; use `global-not-found.tsx` (experimental flag) for a static trilingual 404 without the shell; or check whether a newer Next.js release changes it.
5. **Search field without JavaScript.** The search page streams the field with the query in the request-time render, but the static shell holds an empty field. With JavaScript (even before hydration) the streamed one replaces it; without JavaScript the empty one stays visible (searching still works).
6. **Unknown detail ids** return a 200 placeholder today (see deviation 3).
7. **Mobile focus order.** On phones the top bar shows wordmark + Create on row 1 and search on row 2, but the DOM (and so Tab) order is wordmark → search → Create, matching desktop. Acceptable, or reorder for phones?
8. **Mobile LCP vs NFR-PRF-05.** Lab LCP on simulated slow 4G is 2.7–3.1 s; NFR-PRF-05 asks for ≤ 2.5 s at the 75th percentile of *real* page loads, which only field data (CrUX, RUM) can confirm. If it needs to come down, the levers Lighthouse names are: about 52 KB of JavaScript unused at load (mostly Radix menu/dialog code: load `CreateButton` and the rail menus with `next/dynamic` on first interaction), and the 12 KB render-blocking stylesheet (estimated 600 ms; Next's `experimental.inlineCss` would inline it). Serving from a CDN close to the visitor (the Cloudflare plan) also cuts the time to first byte that localhost hides.
9. **`npm audit`** reports 5 high-severity advisories, all in build-time tooling (`braces` via `eslint-config-next` and the `shadcn` CLI), none in code shipped to browsers. The `shadcn` package is a runtime dependency only because `globals.css` imports `shadcn/tailwind.css`.
