# ai-sync: notes between the backend and the frontend

The backend owner (`server/`) and the frontend owner (`web/`) work in parallel, each with an AI agent. This folder is
how one side tells the other about a change it needs to know, so neither agent works from a stale picture.

## When to write a note

Write one whenever you change or need something that crosses the line:

- the API contract: an endpoint, field, enum value, error `code`, status code or access rule is added, renamed,
  removed or behaves differently (then run `pnpm api:gen` and commit `web/openapi.json` in the same change);
- a request for the other side: "the frontend needs X in this response", "please stop sending Y";
- seed data, config or env vars the other side must know (new dev account, new `SOORES_*` variable);
- a decision that changes [release_2.md](../4_product_launches_alignment/release_2.md) (update that file too).

Not for: internal refactors, styling, tests, anything the other side can't observe.

## File name and format

`YYYY-MM-DD-{backend|frontend}-{short-topic}.md`, e.g. `2026-11-20-backend-contract-v1.md`.

```markdown
# <What changed, in one line>

- From: backend | frontend
- Status: open | done
- Affects: <operationIds, pages or files>

## What changed
<The facts: before → after. Link the commit or PR.>

## What the other side must do
<Concrete steps, or "nothing, FYI".>
```

## Reading notes

At the start of every work session (human or AI): read every note with `Status: open` written by the other side.
When you've handled it, change its status to `done` and add one line at the end saying what you did
(`- Handled 2026-11-21 by frontend: regenerated the client, updated ContentCard.`). Never delete notes: they are the
history of the contract.
