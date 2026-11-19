-- Resources module: reference data, drafts, resources, subtitles, prerequisites, and the blocklist.

CREATE TABLE hosts (
    host_id     VARCHAR(26)  PRIMARY KEY,
    host_name   VARCHAR(255) NOT NULL UNIQUE,   -- e.g. youtube.com
    created_at  TIMESTAMPTZ  NOT NULL,
    updated_at  TIMESTAMPTZ  NOT NULL
);

CREATE TABLE providers (
    provider_id   VARCHAR(26)  PRIMARY KEY,
    provider_name VARCHAR(255) NOT NULL UNIQUE, -- e.g. MIT, freeCodeCamp
    created_at    TIMESTAMPTZ  NOT NULL,
    updated_at    TIMESTAMPTZ  NOT NULL
);

CREATE TABLE languages (
    language_id   VARCHAR(26)  PRIMARY KEY,
    language_code VARCHAR(10)  NOT NULL UNIQUE, -- ISO 639, e.g. en
    language_name VARCHAR(100) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE resource_types (
    resource_type_id   VARCHAR(26) PRIMARY KEY,
    resource_type_name VARCHAR(50) NOT NULL UNIQUE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Step 1 of adding a resource: the URL plus what we could fetch. Deleted after 24 h or once submitted.
CREATE TABLE resource_drafts (
    draft_id           VARCHAR(26)   PRIMARY KEY,
    owner_id           VARCHAR(26)   NOT NULL,      -- the user who pasted the link; FK added in V3 (users come later)
    normalized_url     VARCHAR(2048) NOT NULL,
    title              VARCHAR(500),
    description        TEXT,
    thumbnail_url      VARCHAR(2048),
    instructors        VARCHAR(500),
    host_id            VARCHAR(26)   NOT NULL REFERENCES hosts (host_id),
    provider_id        VARCHAR(26)   REFERENCES providers (provider_id),
    estimated_duration INTEGER,                  -- minutes
    language_id        VARCHAR(26)   REFERENCES languages (language_id),
    resource_type_id   VARCHAR(26)   REFERENCES resource_types (resource_type_id),
    last_update_at     TIMESTAMPTZ,
    url_checked_at     TIMESTAMPTZ   NOT NULL,
    is_url_valid       BOOLEAN       NOT NULL,
    created_at         TIMESTAMPTZ   NOT NULL,
    updated_at         TIMESTAMPTZ   NOT NULL
);

-- A draft belongs to the user who pasted the link: only they can see it, finish it or discard it.
-- One draft per user and link: pasting the same link again resumes it. Also serves "my drafts, newest first".
CREATE UNIQUE INDEX resource_drafts_owner_url_key ON resource_drafts (owner_id, normalized_url);
CREATE INDEX resource_drafts_owner_created_idx ON resource_drafts (owner_id, created_at DESC);

-- Step 2: the real resource = the draft's metadata + what the contributor adds.
CREATE TABLE resources (
    resource_id        VARCHAR(26)   PRIMARY KEY,
    normalized_url     VARCHAR(2048) NOT NULL UNIQUE,   -- one record per link (FR-SYS-02)
    title              VARCHAR(500)  NOT NULL,
    description        TEXT,
    thumbnail_url      VARCHAR(2048),
    instructors        VARCHAR(500),
    host_id            VARCHAR(26)   NOT NULL REFERENCES hosts (host_id),
    provider_id        VARCHAR(26)   REFERENCES providers (provider_id),
    estimated_duration INTEGER,                         -- minutes
    language_id        VARCHAR(26)   REFERENCES languages (language_id),
    resource_type_id   VARCHAR(26)   NOT NULL REFERENCES resource_types (resource_type_id),
    last_update_at     TIMESTAMPTZ,
    url_checked_at     TIMESTAMPTZ   NOT NULL,
    is_url_valid       BOOLEAN       NOT NULL,
    contributor_id     VARCHAR(26),                     -- FK to users is added with the IAM migration
    subject_id         VARCHAR(26)   NOT NULL REFERENCES subjects (subject_id),  -- a foreign key, not a module call
    entry_level        VARCHAR(20)   NOT NULL CHECK (entry_level IN ('NEWCOMER', 'BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT')),
    exit_level         VARCHAR(20)   NOT NULL CHECK (exit_level IN ('BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT')),
    material_purpose   VARCHAR(20)   NOT NULL CHECK (material_purpose IN ('BREADTH_AND_DEPTH', 'BREADTH', 'DEPTH')),
    -- Moderators remove a resource in place (Release 2): it stays inside guides and paths as a greyed placeholder.
    status             VARCHAR(10)   NOT NULL DEFAULT 'VISIBLE' CHECK (status IN ('VISIBLE', 'REMOVED')),
    removed_reason     VARCHAR(500),
    removed_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ   NOT NULL,
    updated_at         TIMESTAMPTZ   NOT NULL
);

CREATE INDEX resources_contributor_idx ON resources (contributor_id);
CREATE INDEX resources_host_idx ON resources (host_id);

CREATE TABLE resource_subtitles (
    resource_id VARCHAR(26) NOT NULL REFERENCES resources (resource_id) ON DELETE CASCADE,
    language_id VARCHAR(26) NOT NULL REFERENCES languages (language_id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (resource_id, language_id)
);

CREATE TABLE resource_prerequisites (
    resource_id     VARCHAR(26) NOT NULL REFERENCES resources (resource_id) ON DELETE CASCADE,
    prerequisite_id VARCHAR(26) NOT NULL REFERENCES resources (resource_id),
    PRIMARY KEY (resource_id, prerequisite_id),
    CHECK (resource_id <> prerequisite_id)
);

-- Seed rows: the languages and resource types users can pick from.
INSERT INTO languages (language_id, language_code, language_name) VALUES
    ('01K0SEED0000000000000000EN', 'en', 'English'),
    ('01K0SEED0000000000000000FR', 'fr', 'French'),
    ('01K0SEED0000000000000000AR', 'ar', 'Arabic'),
    ('01K0SEED0000000000000000ES', 'es', 'Spanish');

INSERT INTO resource_types (resource_type_id, resource_type_name) VALUES
    ('01K0SEED0000000000000TYPE1', 'course'),
    ('01K0SEED0000000000000TYPE2', 'article'),
    ('01K0SEED0000000000000TYPE3', 'playlist'),
    ('01K0SEED0000000000000TYPE4', 'podcast'),
    ('01K0SEED0000000000000TYPE5', 'panel talk'),
    ('01K0SEED0000000000000TYPE6', 'tutorial'),
    ('01K0SEED0000000000000TYPE7', 'exercise');

-- Blocklist (FR-MOD-08, FR-SYS-03): a blocked link or website can't become a draft, and blocking removes the matching
-- resources. created_by gets its foreign key to users in V3.
CREATE TABLE blocked_urls (
    normalized_url VARCHAR(2048) PRIMARY KEY,
    reason         VARCHAR(500)  NOT NULL,
    created_by     VARCHAR(26),
    created_at     TIMESTAMPTZ   NOT NULL
);

CREATE TABLE blocked_hosts (
    host_name  VARCHAR(255) PRIMARY KEY, -- also blocks its subdomains
    reason     VARCHAR(500) NOT NULL,
    created_by VARCHAR(26),
    created_at TIMESTAMPTZ  NOT NULL
);
