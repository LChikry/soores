-- Moderation module: reports, and the audit log of every moderator and administrator action.
-- target_id points into other modules' tables (or users), so it has no foreign key.

-- Append-only audit log (FR-SYS-09, NFR-SEC-11). Each row's hash covers the previous row's hash and the row itself,
-- so changing or deleting a row breaks the chain, which AuditLog.verify detects.
CREATE TABLE moderation_actions (
    seq         BIGSERIAL     UNIQUE,                 -- the chain order
    action_id   VARCHAR(26)   PRIMARY KEY,
    actor_id    VARCHAR(26),                          -- no foreign key: the record must outlive the account
    action      VARCHAR(30)   NOT NULL,
    target_type VARCHAR(10)   NOT NULL,
    target_id   VARCHAR(2048) NOT NULL,               -- a URL or host for blocklist actions
    reason      VARCHAR(500)  NOT NULL,
    payload     JSONB         NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ   NOT NULL,
    prev_hash   CHAR(64)      NOT NULL,               -- 64 zeros for the first row
    hash        CHAR(64)      NOT NULL
);

CREATE TABLE reports (
    report_id             VARCHAR(26)   PRIMARY KEY,
    target_type           VARCHAR(10)   NOT NULL CHECK (target_type IN ('RESOURCE', 'GUIDE', 'PATH', 'COMMENT', 'USER')),
    target_id             VARCHAR(26)   NOT NULL,
    reporter_id           VARCHAR(26), -- a user of the iam service (no foreign key across databases)
    reason                VARCHAR(40)   NOT NULL,
    details               VARCHAR(1000),
    status                VARCHAR(10)   NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESOLVED', 'DISMISSED')),
    resolved_by_action_id VARCHAR(26)   REFERENCES moderation_actions (action_id),
    created_at            TIMESTAMPTZ   NOT NULL
);

-- One open report per reporter and target (409 already_reported).
CREATE UNIQUE INDEX reports_one_open_key ON reports (reporter_id, target_type, target_id) WHERE status = 'OPEN';
-- The queue: open reports grouped by target, oldest first.
CREATE INDEX reports_open_idx ON reports (target_type, target_id, created_at) WHERE status = 'OPEN';
