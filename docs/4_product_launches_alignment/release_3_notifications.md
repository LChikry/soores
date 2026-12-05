# Release 3 (part): push notifications and Subscribe

Started 2026-12-05. Takes "notifications" out of Release 2's Deferred list. Appeals stay deferred.

## Scope

1. **Push notifications in the PWA** through Firebase Cloud Messaging (FCM). Each browser turns them on or off in
   Settings. iPhone and iPad need the app on the Home Screen first (iOS 16.4+); the switch says so.
2. **Subscribe to a subject.** The button is on the search page of a subject, next to an item's subject, and as a list
   of check boxes in Settings. Subscribers get a push when a resource, guide or path is published in that subject. The
   author is not notified about their own item, and an item is announced only once (an edit, a hide or a restore
   announces nothing).
3. **About my own content**, without subscribing:
   - a new comment on my resource, guide or path (not my own comment);
   - FR-MOD-04, moderators' decisions with the reason: my comment removed or restored, my item removed or restored,
     my account suspended or reinstated. Appeals stay deferred.
4. **The text is in the browser's language** (en, fr, ar), chosen when notifications are turned on and refreshed at
   each visit.

## How it is built

- A fourth service, **notify** (`server/notify`), with its own database (`notify-db`). It owns the browsers' FCM
  tokens and the subscriptions, and it reads the existing Microhooks streams (`iam-users`, `content-contents`,
  `community-comments`, `content-moderation`); it publishes nothing and calls no service. API:
  `/api/v1/notifications/...` (gateway → notify).
- Two additions in content:
  - `ContentCard` on `content-contents` carries `subjectId`;
  - `content-moderation` also carries `CONTENT_REMOVED` / `CONTENT_RESTORED` (authorId, type, title, reason).
- One addition in Microhooks: patch 8 in [server/microhooks/README.md](../../server/microhooks/README.md). A custom
  sink may also react to a record's events.
- The web app keeps **one service worker** (`public/sw.js`): Firebase's token is requested against it, and it shows
  the notifications itself. Firebase's own worker and SDK never run in the worker.
- On a first deploy, notify reads every stream from the beginning. That history only fills its copies: events older
  than the service never push.

## Not in this part

- Replies to my comment: `CommentCard` has no parent id.
- An in-app list of past notifications (inbox).
- Email notifications.
- Notification preferences per kind (the switch is all or nothing per browser).
