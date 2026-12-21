# "Plan" integration — NOT ACCESSIBLE

The brief asked for an integration with the owner's "Plan" system. During inspection no code, schema,
endpoint, credential or API documentation for a "Plan" system was found in the repository, in the workflow,
or in the site configuration. Nothing was invented to stand in for it.

## What was checked

- Repository contents (`/`: pages, `js/`, `api/`, `scripts/`, `supabase/`, `.github/workflows/static.yml`).
- Environment variable names referenced by the workflow and scripts (only `LITEBANS_DB_*` are used).
- Website configuration files (`js/site-config.js`, `js/supabase-config.js`, `js/store-config.js`).
- Project memory/notes for this workspace: no Plan API details recorded.

## Current handling

- No Plan endpoints, tables, permission nodes or plugin APIs exist in the deliverables.
- No placeholder integration code or guesses about a Plan API were added.

## What is needed from the owner to proceed

1. What "Plan" is (product name, purpose: e.g. staff scheduling, roadmap, billing, ranks?).
2. Access method: base URL(s), auth model, whether a public/anon key or server-side secret is required.
3. Documentation or an OpenAPI/schema, and which data should flow which way (read-only display? sync?).
4. Which pages should show Plan data, and what the honest empty/error state should look like.

Until then, Plan-dependent surfaces stay on "NOT TESTED / NOT ACCESSIBLE" and nothing on the site claims
a Plan integration.
