-- Community module: up/down votes, comments with one level of replies, and the scores computed from votes.
-- target_id points into the content service (resources, guides, paths) and user_id / author_id into iam, so they have
-- no foreign keys: community checks them against its copies (V11__views.sql) before it writes.

CREATE TABLE votes (
    user_id     VARCHAR(26) NOT NULL,
    target_type VARCHAR(10) NOT NULL CHECK (target_type IN ('RESOURCE', 'GUIDE', 'PATH')),
    target_id   VARCHAR(26) NOT NULL,
    value       VARCHAR(4)  NOT NULL CHECK (value IN ('UP', 'DOWN')),
    created_at  TIMESTAMPTZ NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, target_type, target_id)
);

CREATE INDEX votes_target_idx ON votes (target_type, target_id);

-- Counts and score per item, recomputed from votes after each vote (asynchronously), and the visible comment count.
CREATE TABLE content_scores (
    target_type   VARCHAR(10)      NOT NULL,
    target_id     VARCHAR(26)      NOT NULL,
    upvotes       INTEGER          NOT NULL DEFAULT 0,
    downvotes     INTEGER          NOT NULL DEFAULT 0,
    score         DOUBLE PRECISION NOT NULL DEFAULT 0, -- Wilson lower bound (95%) of up / (up + down)
    comment_count INTEGER          NOT NULL DEFAULT 0,
    PRIMARY KEY (target_type, target_id)
);

CREATE TABLE comments (
    comment_id     VARCHAR(26)   PRIMARY KEY,
    target_type    VARCHAR(10)   NOT NULL CHECK (target_type IN ('RESOURCE', 'GUIDE', 'PATH')),
    target_id      VARCHAR(26)   NOT NULL,
    parent_id      VARCHAR(26)   REFERENCES comments (comment_id), -- null = top level; replies are one level deep
    author_id      VARCHAR(26),
    body           VARCHAR(2000) NOT NULL,
    status         VARCHAR(10)   NOT NULL CHECK (status IN ('VISIBLE', 'REMOVED', 'DELETED')),
    removed_reason VARCHAR(500),
    created_at     TIMESTAMPTZ   NOT NULL,
    updated_at     TIMESTAMPTZ   NOT NULL
);

CREATE INDEX comments_target_idx ON comments (target_type, target_id, comment_id) WHERE parent_id IS NULL;
CREATE INDEX comments_parent_idx ON comments (parent_id, comment_id);
CREATE INDEX comments_author_idx ON comments (author_id);
