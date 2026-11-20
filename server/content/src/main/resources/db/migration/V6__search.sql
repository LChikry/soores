-- Search helpers. unaccent() itself can't be used in an index or a generated column (it isn't IMMUTABLE: its rules
-- file could change). Naming the dictionary makes the result depend on the input only. content_index (V10) uses it
-- for its full-text column, so "algebre" finds "Algèbre".

CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE FUNCTION soores_unaccent(text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;
