# AI usage

## Tools

- **Claude Code** (Anthropic, Claude Opus model) in the VS Code extension. It was the main implementation tool.
- No other AI tools were used.

## What AI was used for

| Task | How |
|---|---|
| Planning | Claude turned the brief into `PLAN.md`: phases, data model, API contract, validation rules, history definition, cut lines. I reviewed and accepted the decisions (token auth, conditional unique constraints, derived history, deactivate-not-delete). |
| API implementation | Claude wrote the models, migrations (including the data migration for the grid), services, permissions, serializers, views, `seed_demo` and `reset_demo`. |
| UI implementation | Claude wrote the Vite/React/MUI app, API client, hooks, pages and components. |
| Tests | Claude designed and wrote the Playwright suite and helpers. |
| Deployment config | `render.yaml`, `build.sh`, `vercel.json`, `evaluation.json`. |
| Documentation | Claude drafted README, DESIGN and this file from the implemented code. I reviewed them. |

## How outputs were checked

- **API smoke script (curl)** against a fresh SQLite DB, before any UI existed. It confirmed:
  - 201 on load
  - 409 `location_occupied` on a second load into the same cell
  - 400 with per-field errors for bad input, and a 400 for loading into A1
  - 403 for an auditor calling load or dashboard as a technician
  - 409 `location_changed` for a stale `expected_pallet_id`, then 200 on unload, then 409 `location_empty` on repeat
  - 7-day history values
  - admin unable to create an admin
  - admin unable to deactivate themselves
  - 401 without a token
- **Seed idempotency:** `seed_demo` was run twice. The second run updated users and skipped history, with no duplicates.
- **Type-check and production build:** `tsc -b` and `vite build` pass with no errors.
- **Playwright:** 11 tests run twice in a row against the same database, both runs passed (details in README).
- **Hosted check:** after deployment, `/health/` and API login for each demo role were checked against the hosted API, and the hosted UI was exercised in a browser.

## Corrections made during development

- The first seed left 20 of 24 locations occupied. That's unrealistic and left too few free cells for tests, so the
  simulation was retuned to leave 8 occupied.
- Port 8000 was already used by another local process and returned misleading 404/501 HTML responses. Local runs
  were moved to another port, and all URLs are configurable through environment variables.
- Django 6.1 / MUI 9 were installed (newer than planned). `CheckConstraint(condition=…)` and MUI `slotProps` were
  used accordingly.
- Login throttling was raised (configurable through `LOGIN_THROTTLE_RATE`) so the evaluator's suite, which logs in many
  times, isn't rate-limited.
- The first Vercel deploy passed the API URL with the CLI's `--build-env` flag, but Vercel's remote build didn't use it, so the hosted bundle called `127.0.0.1:8000`. This was found by a scripted browser check of the hosted login page, which showed the failed request. It was fixed by setting `VITE_API_BASE_URL` as a Vercel project environment variable and redeploying. The re-check showed the hosted UI reaching the hosted API (401 for a deliberately wrong password).
- Invalid logins originally returned 403, DRF's default when no authentication scheme is advertised. They were changed to 401 `invalid_credentials`.
- Two leftover no-op lines in the user serializer were removed during review.

## Remaining uncertainty

- Concurrency safety relies on `select_for_update` plus partial unique constraints. This is reasoned about and
  partially exercised, but there is no automated concurrent-race test.
- The free-tier cold start on the hosted API hasn't been measured under evaluator conditions.
- There is no separate backend unit-test suite. Backend behaviour is covered through the E2E tests and the curl checks above.
