# Dev seed generator

Builds `src/main/resources/db/dev-seed/R__dev_seed.sql`, the data the `dev` profile loads (see `application-dev.yaml`).

1. `urls.txt`: the links. `fetch_meta.py` downloads each page's real title, description, thumbnail and language
   (YouTube through oEmbed, everything else through Open Graph) into `meta.json`.
2. `gen_seed.py`: adds what a contributor would choose (subject, levels, purpose, duration, provider, subtitles,
   prerequisites) and writes the SQL. Ids are ULIDs made from each row's `created_at`, with a fixed random seed,
   so regenerating gives the same ids.

```bash
python3 -I fetch_meta.py      # only when urls.txt changes
python3 -I gen_seed.py ../../src/main/resources/db/dev-seed/R__dev_seed.sql
```

Every seeded user signs in with `<username>@soores.test` and the password printed at the top of the SQL file.
`pnpm db:reset` (repository root) deletes the database, so the next start loads the seed again from scratch.
