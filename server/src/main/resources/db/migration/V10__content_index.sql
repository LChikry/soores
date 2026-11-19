-- Catalog's read model for search, filters, ranking and profile lists (Release 2). The owning modules (resources,
-- curation, community) publish events and catalog upserts one row per item here, asynchronously. Detail pages never
-- read it: they ask the owning module, so they are always current.
CREATE TABLE content_index (
    content_type     VARCHAR(10)      NOT NULL CHECK (content_type IN ('RESOURCE', 'GUIDE', 'PATH')),
    content_id       VARCHAR(26)      NOT NULL,
    title            VARCHAR(500)     NOT NULL,
    description      TEXT,
    -- Every word of a query matches as a prefix, ignoring case and accents; the title weighs more than the description.
    search           TSVECTOR GENERATED ALWAYS AS (
                         setweight(to_tsvector('simple', soores_unaccent(lower(coalesce(title, '')))), 'A') ||
                         setweight(to_tsvector('simple', soores_unaccent(lower(coalesce(description, '')))), 'B')
                     ) STORED,
    url              VARCHAR(2048),                   -- resources only
    thumbnail_url    VARCHAR(2048),
    subject_id       VARCHAR(26),
    entry_level      VARCHAR(20),
    exit_level       VARCHAR(20),
    material_purpose VARCHAR(20),
    language_codes   TEXT[]           NOT NULL DEFAULT '{}',
    resource_types   TEXT[]           NOT NULL DEFAULT '{}',
    host_names       TEXT[]           NOT NULL DEFAULT '{}',
    provider_names   TEXT[]           NOT NULL DEFAULT '{}',
    duration_minutes INTEGER,
    item_count       INTEGER,
    upvotes          INTEGER          NOT NULL DEFAULT 0,
    downvotes        INTEGER          NOT NULL DEFAULT 0,
    score            DOUBLE PRECISION NOT NULL DEFAULT 0,
    comment_count    INTEGER          NOT NULL DEFAULT 0,
    contributor_id   VARCHAR(26),
    visible          BOOLEAN          NOT NULL,
    created_at       TIMESTAMPTZ      NOT NULL,
    updated_at       TIMESTAMPTZ      NOT NULL,
    PRIMARY KEY (content_type, content_id)
);

CREATE INDEX content_index_search_idx ON content_index USING gin (search);
CREATE INDEX content_index_languages_idx ON content_index USING gin (language_codes);
CREATE INDEX content_index_types_idx ON content_index USING gin (resource_types);
CREATE INDEX content_index_hosts_idx ON content_index USING gin (host_names);
CREATE INDEX content_index_providers_idx ON content_index USING gin (provider_names);
CREATE INDEX content_index_score_idx ON content_index (visible, score, content_id);
CREATE INDEX content_index_created_idx ON content_index (visible, created_at, content_id);
CREATE INDEX content_index_duration_idx ON content_index (visible, duration_minutes, content_id);
CREATE INDEX content_index_contributor_idx ON content_index (contributor_id);
