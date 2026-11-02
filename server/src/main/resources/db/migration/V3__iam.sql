-- Release 1, IAM module: user accounts.

CREATE TABLE users (
    user_id       VARCHAR(26)  PRIMARY KEY,
    username      VARCHAR(30)  NOT NULL,
    first_name    VARCHAR(100) NOT NULL,
    middle_name   VARCHAR(100),
    last_name     VARCHAR(100),
    email         VARCHAR(255) NOT NULL UNIQUE,    -- always stored in lowercase
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'MODERATOR', 'ADMINISTRATOR')),
    created_at    TIMESTAMPTZ  NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL
);

-- "Taha" and "taha" are the same username.
CREATE UNIQUE INDEX users_username_lower_key ON users (LOWER(username));

-- The FK promised in V2. Deleting an account keeps its contributions (FR-ACP-03).
ALTER TABLE resources
    ADD CONSTRAINT resources_contributor_id_fkey
    FOREIGN KEY (contributor_id) REFERENCES users (user_id) ON DELETE SET NULL;
