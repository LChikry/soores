-- Search: every word of the query must appear in the title, in any order, ignoring case and accents,
-- so "thermodynamique bases" finds "Les bases de la thermodynamique" and "algebre" finds "Algèbre".

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- unaccent() itself can't be indexed (it isn't IMMUTABLE: its rules file could change). Naming the dictionary
-- makes the result depend on the input only, which is what an expression index needs.
CREATE FUNCTION soores_unaccent(text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;

-- Trigrams make LIKE '%word%' use an index instead of reading every row (NFR-PRF-03).
-- The expression must match ResourceSpecifications.titleHasEveryWord exactly.
CREATE INDEX resources_title_search_idx ON resources USING gin (soores_unaccent(lower(title)) gin_trgm_ops);
