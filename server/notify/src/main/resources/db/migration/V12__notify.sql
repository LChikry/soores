-- notify: the browsers that accept pushes, who subscribed to which subject, and the copies of other services' data
-- a notification needs (Microhooks streams). No foreign keys: the owners are in other databases.

-- One row per browser that turned notifications on: its Firebase Cloud Messaging registration token. A token moves to
-- whoever signs in on that browser next.
CREATE TABLE push_devices (
    token        VARCHAR(4096) PRIMARY KEY,
    user_id      VARCHAR(26)   NOT NULL,
    locale       VARCHAR(5)    NOT NULL,
    created_at   TIMESTAMPTZ   NOT NULL,
    last_seen_at TIMESTAMPTZ   NOT NULL
);
CREATE INDEX push_devices_by_user ON push_devices (user_id, last_seen_at);

-- Subscribe: a push when a resource, guide or path is published in the subject.
CREATE TABLE subject_subscriptions (
    user_id    VARCHAR(26) NOT NULL,
    subject_id VARCHAR(26) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, subject_id)
);
CREATE INDEX subject_subscriptions_by_subject ON subject_subscriptions (subject_id);

-- iam-users (Microhooks @Sink): the commenter's name in "Sara commented on ...".
CREATE TABLE user_views (
    user_id              VARCHAR(26)  PRIMARY KEY,
    microhooks_source_id VARCHAR(26)  NOT NULL UNIQUE,
    username             VARCHAR(30)  NOT NULL,
    first_name           VARCHAR(100) NOT NULL,
    last_name            VARCHAR(100)
);

-- content-contents: who wrote an item and its subject. announced: its "new in your subject" push is done (or was
-- skipped because the item is older than this service), so editing, hiding or restoring it never announces it again.
CREATE TABLE content_views (
    content_id VARCHAR(26)  PRIMARY KEY,
    type       VARCHAR(10)  NOT NULL,
    title      VARCHAR(500) NOT NULL,
    author_id  VARCHAR(26),
    subject_id VARCHAR(26),
    visible    BOOLEAN      NOT NULL,
    announced  BOOLEAN      NOT NULL DEFAULT FALSE
);

-- community-comments: who wrote a comment and where, for "your comment was removed".
CREATE TABLE comment_views (
    comment_id  VARCHAR(26) PRIMARY KEY,
    author_id   VARCHAR(26),
    target_type VARCHAR(10) NOT NULL,
    target_id   VARCHAR(26) NOT NULL
);

-- When this service first started. A new consumer group reads every stream from the beginning: events older than
-- this only fill the copies above, they never push (no flood of old news on the first deploy).
CREATE TABLE notify_state (
    id           INT         PRIMARY KEY CHECK (id = 1),
    installed_at TIMESTAMPTZ NOT NULL
);
INSERT INTO notify_state (id, installed_at) VALUES (1, now());
