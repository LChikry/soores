-- A draft belongs to the user who pasted the link: only they can see it, finish it or discard it.
-- Drafts live at most 24 hours, so dropping the existing ones (which have no owner) loses nothing.
DELETE FROM resource_drafts;

ALTER TABLE resource_drafts
    ADD COLUMN owner_id VARCHAR(26) NOT NULL REFERENCES users (user_id) ON DELETE CASCADE;

-- One draft per user and link: pasting the same link again resumes it. Also serves "my drafts, newest first".
CREATE UNIQUE INDEX resource_drafts_owner_url_key ON resource_drafts (owner_id, normalized_url);
CREATE INDEX resource_drafts_owner_created_idx ON resource_drafts (owner_id, created_at DESC);
