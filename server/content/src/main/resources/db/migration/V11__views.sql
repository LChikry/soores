-- Content's copies of data owned by other services, kept up to date by Microhooks (materialized views). No foreign
-- keys: the owners are in other databases. microhooks_source_id is the owner's id, a column Microhooks adds to the
-- entity at build time; here it equals the primary key.

-- iam-users: what cards, profile pages and moderation's ban rules need about a user. Never the email.
CREATE TABLE user_views (
    user_id              VARCHAR(26)  PRIMARY KEY,
    microhooks_source_id VARCHAR(26)  NOT NULL UNIQUE,
    username             VARCHAR(30)  NOT NULL,
    first_name           VARCHAR(100) NOT NULL,
    last_name            VARCHAR(100),
    avatar_url           VARCHAR(2048),
    bio                  VARCHAR(300),
    links                TEXT[],
    role                 VARCHAR(20)  NOT NULL,
    status               VARCHAR(10)  NOT NULL,
    created_at           TIMESTAMPTZ  NOT NULL
);

CREATE INDEX user_views_username_lower_idx ON user_views (LOWER(username));

-- community-comments: what reports and the moderation queue need about a comment.
CREATE TABLE comment_views (
    comment_id           VARCHAR(26)   PRIMARY KEY,
    microhooks_source_id VARCHAR(26)   NOT NULL UNIQUE,
    target_type          VARCHAR(10)   NOT NULL,
    target_id            VARCHAR(26)   NOT NULL,
    author_id            VARCHAR(26),
    body                 VARCHAR(2000) NOT NULL,
    status               VARCHAR(10)   NOT NULL
);
