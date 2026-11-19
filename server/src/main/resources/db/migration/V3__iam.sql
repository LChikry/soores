-- IAM module: user accounts, roles, profiles and ban status.

CREATE TABLE users (
    user_id       VARCHAR(26)  PRIMARY KEY,
    username      VARCHAR(30)  NOT NULL,
    first_name    VARCHAR(100) NOT NULL,
    middle_name   VARCHAR(100),
    last_name     VARCHAR(100),
    email         VARCHAR(255) NOT NULL UNIQUE,    -- always stored in lowercase
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'MODERATOR', 'ADMINISTRATOR')),
    bio           VARCHAR(300),
    avatar_url    VARCHAR(2048),                   -- https only; no upload in this release
    links         TEXT[]       NOT NULL DEFAULT '{}', -- at most 5, https only (checked by the API)
    status        VARCHAR(10)  NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'BANNED')),
    banned_at     TIMESTAMPTZ,
    ban_reason    VARCHAR(500),
    created_at    TIMESTAMPTZ  NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL
);

-- "Taha" and "taha" are the same username.
CREATE UNIQUE INDEX users_username_lower_key ON users (LOWER(username));

-- The FK promised in V2. Deleting an account keeps its contributions (FR-ACP-03).
ALTER TABLE resources
    ADD CONSTRAINT resources_contributor_id_fkey
    FOREIGN KEY (contributor_id) REFERENCES users (user_id) ON DELETE SET NULL;

-- Users come after resources, so the foreign keys from V2 to users are added here.
ALTER TABLE resource_drafts
    ADD CONSTRAINT resource_drafts_owner_id_fkey
    FOREIGN KEY (owner_id) REFERENCES users (user_id) ON DELETE CASCADE;
ALTER TABLE blocked_urls
    ADD CONSTRAINT blocked_urls_created_by_fkey FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL;
ALTER TABLE blocked_hosts
    ADD CONSTRAINT blocked_hosts_created_by_fkey FOREIGN KEY (created_by) REFERENCES users (user_id) ON DELETE SET NULL;
