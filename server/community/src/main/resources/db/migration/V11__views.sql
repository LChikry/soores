-- Community's copies of data owned by other services, kept up to date by Microhooks (materialized views). No foreign
-- keys: the owners are in other databases. microhooks_source_id is the owner's id, a column Microhooks adds to the
-- entity at build time; here it equals the primary key.

-- iam-users: what comment cards and the ban check need about a user.
CREATE TABLE user_views (
    user_id              VARCHAR(26)  PRIMARY KEY,
    microhooks_source_id VARCHAR(26)  NOT NULL UNIQUE,
    username             VARCHAR(30)  NOT NULL,
    first_name           VARCHAR(100) NOT NULL,
    last_name            VARCHAR(100),
    avatar_url           VARCHAR(2048),
    status               VARCHAR(10)  NOT NULL,
    created_at           TIMESTAMPTZ  NOT NULL
);

-- content-contents: whether a resource, guide or path takes votes and comments, and who wrote it.
CREATE TABLE content_views (
    content_id           VARCHAR(26)  PRIMARY KEY,
    microhooks_source_id VARCHAR(26)  NOT NULL UNIQUE,
    type                 VARCHAR(10)  NOT NULL,
    title                VARCHAR(500) NOT NULL,
    author_id            VARCHAR(26),
    visible              BOOLEAN      NOT NULL
);
