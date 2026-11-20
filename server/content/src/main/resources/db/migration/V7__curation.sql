-- Curation module: guides and paths (Release 2). Drafts may be incomplete, so content columns are nullable and
-- completeness is checked when the author publishes. subject_id and resource ids are plain foreign keys to other
-- modules' tables: the database keeps them consistent, the Java code never reaches into those modules.

-- A guide is one main resource made into a lesson: a Markdown body, a typed annotation on the main resource, and
-- optional supplementary resources.
CREATE TABLE guides (
    guide_id          VARCHAR(26)  PRIMARY KEY,
    author_id         VARCHAR(26), -- a user of the iam service (no foreign key across databases)
    status            VARCHAR(10)  NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'REMOVED', 'DELETED')),
    version           INTEGER      NOT NULL,      -- each save sends the version it started from: stale saves get 409
    title             VARCHAR(200),
    description       VARCHAR(2000),
    body_md           TEXT,
    subject_id        VARCHAR(26)  REFERENCES subjects (subject_id),
    entry_level       VARCHAR(20)  CHECK (entry_level IN ('NEWCOMER', 'BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT')),
    exit_level        VARCHAR(20)  CHECK (exit_level IN ('BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT')),
    material_purpose  VARCHAR(20)  CHECK (material_purpose IN ('BREADTH_AND_DEPTH', 'BREADTH', 'DEPTH')),
    main_resource_id  VARCHAR(26)  REFERENCES resources (resource_id),
    main_annotation   JSONB,
    thumbnail_ref     VARCHAR(26)  REFERENCES resources (resource_id), -- null = the main resource's thumbnail
    removed_reason    VARCHAR(500),
    created_at        TIMESTAMPTZ  NOT NULL,
    updated_at        TIMESTAMPTZ  NOT NULL,
    published_at      TIMESTAMPTZ
);

CREATE INDEX guides_author_idx ON guides (author_id, updated_at DESC);
CREATE INDEX guides_main_resource_idx ON guides (main_resource_id);

CREATE TABLE guide_supplements (
    guide_id    VARCHAR(26) NOT NULL REFERENCES guides (guide_id) ON DELETE CASCADE,
    position    INTEGER     NOT NULL,
    resource_id VARCHAR(26) NOT NULL REFERENCES resources (resource_id),
    annotation  JSONB,
    PRIMARY KEY (guide_id, position)
);

CREATE INDEX guide_supplements_resource_idx ON guide_supplements (resource_id);

-- A path is ordered sections of ordered items; an item is a resource or a guide, never a path.
CREATE TABLE paths (
    path_id           VARCHAR(26)  PRIMARY KEY,
    author_id         VARCHAR(26), -- a user of the iam service (no foreign key across databases)
    status            VARCHAR(10)  NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'REMOVED', 'DELETED')),
    version           INTEGER      NOT NULL,
    title             VARCHAR(200),
    description       VARCHAR(2000),
    subject_id        VARCHAR(26)  REFERENCES subjects (subject_id),
    entry_level       VARCHAR(20)  CHECK (entry_level IN ('NEWCOMER', 'BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT')),
    exit_level        VARCHAR(20)  CHECK (exit_level IN ('BEGINNER', 'INTERMEDIATE', 'COMPETENT', 'EXPERT')),
    material_purpose  VARCHAR(20)  CHECK (material_purpose IN ('BREADTH_AND_DEPTH', 'BREADTH', 'DEPTH')),
    thumbnail_ref     VARCHAR(26)  REFERENCES resources (resource_id), -- null = the first item's thumbnail
    removed_reason    VARCHAR(500),
    created_at        TIMESTAMPTZ  NOT NULL,
    updated_at        TIMESTAMPTZ  NOT NULL,
    published_at      TIMESTAMPTZ
);

CREATE INDEX paths_author_idx ON paths (author_id, updated_at DESC);

-- Positions are not unique-constrained: a save rewrites the whole document, and the ORM may insert the new rows
-- before it deletes the old ones.
CREATE TABLE path_sections (
    section_id  VARCHAR(26)   PRIMARY KEY,
    path_id     VARCHAR(26)   NOT NULL REFERENCES paths (path_id) ON DELETE CASCADE,
    position    INTEGER       NOT NULL,
    title       VARCHAR(200),
    description VARCHAR(2000)
);

CREATE INDEX path_sections_path_idx ON path_sections (path_id, position);

CREATE TABLE path_items (
    item_id    VARCHAR(26) PRIMARY KEY,
    section_id VARCHAR(26) NOT NULL REFERENCES path_sections (section_id) ON DELETE CASCADE,
    position   INTEGER     NOT NULL,
    item_type  VARCHAR(10) NOT NULL CHECK (item_type IN ('RESOURCE', 'GUIDE')),
    ref_id     VARCHAR(26) NOT NULL, -- a resource or a guide, depending on item_type
    annotation JSONB
);

CREATE INDEX path_items_section_idx ON path_items (section_id, position);
CREATE INDEX path_items_ref_idx ON path_items (item_type, ref_id);

-- "Know this first" links of a guide or a path, to a resource, a guide or a path.
CREATE TABLE curation_prerequisites (
    owner_type  VARCHAR(10) NOT NULL CHECK (owner_type IN ('GUIDE', 'PATH')),
    owner_id    VARCHAR(26) NOT NULL,
    position    INTEGER     NOT NULL,
    prereq_type VARCHAR(10) NOT NULL CHECK (prereq_type IN ('RESOURCE', 'GUIDE', 'PATH')),
    prereq_id   VARCHAR(26) NOT NULL,
    PRIMARY KEY (owner_type, owner_id, prereq_type, prereq_id)
);
