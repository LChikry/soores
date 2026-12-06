# Push notifications: a notify service, five endpoints, two additions to the streams

- From: backend
- Status: done
- Affects: new `server/notify`; `web/openapi.json` (5 new operations); the `content-contents` and
  `content-moderation` streams (additions only); `server/deploy/*`; new secret `firebase_service_account`; new env
  `SOORES_FIREBASE_CREDENTIALS`

## What changed

1. **New service `notify`** (`server/notify`, its own `notify-db`). The gateway sends `/api/v1/notifications/*` to it.
   Every endpoint needs a signed-in user (401 otherwise):

   | Operation | Call | Answer |
   |---|---|---|
   | `registerPushDevice` | `PUT /notifications/devices` `{token, locale: en\|fr\|ar}` | 204. Turns notifications on for this browser. Send it again at each start: the token may change, and the language is updated. The token moves to whoever is signed in. |
   | `removePushDevice` | `POST /notifications/devices/remove` `{token}` | 204. Turns them off, and runs at sign-out. Only the token's owner can remove it. |
   | `listSubscriptions` | `GET /notifications/subscriptions` | `{subjectIds: string[]}` |
   | `subscribeToSubject` | `PUT /notifications/subscriptions/{subjectId}` | 204. Subscribing twice is fine. 409 `limit_reached` past 200 subjects. |
   | `unsubscribeFromSubject` | `DELETE /notifications/subscriptions/{subjectId}` | 204 |

   The token travels in the body, so it stays out of access logs. Each user keeps at most 10 browsers; the ones seen
   longest ago are dropped.
2. **What a push carries** (FCM data message, read by `web/public/sw.js`): `title`, `body`, `url` (a path with the
   language, e.g. `/fr/resources/01…`), `tag` (a newer push with the same tag replaces the older one) and `lang`.
   Pushes are sent for:
   - a new item in a subscribed subject;
   - a comment on my item;
   - my comment removed or restored;
   - my item removed or restored;
   - my account suspended or reinstated.

   Each text is in the browser's language.
3. **Streams.**
   - `content-contents` `ContentCard` gains `subjectId`; community ignores it.
   - `content-moderation` gains `CONTENT_REMOVED` / `CONTENT_RESTORED` (key: the item id; payload `authorId, type,
     title, reason`), published by `ModerationService.remove/restore` for resources, guides and paths; iam and
     community ignore these labels.
   - Microhooks patch 8 lets a custom sink receive record events.
4. **Firebase:**
   - The project is `soores-push-e5b7fe`.
   - The server key is `server/deploy/firebase_service_account.json`, git-ignored and mounted as a Swarm secret.
   - `soores.sh` writes a `{}` placeholder when the key is missing; notify then runs and sends nothing.

## What the frontend must do

Done in `2026-12-05-frontend-push.md`, in the same change.

- Handled 2026-12-06 by frontend: the push and Subscribe UI already landed with `ac8449d` (see `2026-12-05-frontend-push.md`); nothing else to do.
