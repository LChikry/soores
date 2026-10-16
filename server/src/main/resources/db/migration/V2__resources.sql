-- Release 1, Resources module: reference data, drafts, resources, subtitles, prerequisites.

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
    created_at         TIMESTAMPTZ   NOT NULL,
    updated_at         TIMESTAMPTZ   NOT NULL
);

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
