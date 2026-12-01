# Warehouse Management System

A full-stack warehouse application. It has a React + TypeScript UI (this repository) and a Django REST Framework API.
Technicians load and unload pallets on a 5×5 floor (A1 = transfer point, 24 storage locations). Auditors
inspect occupancy and a 7-day history dashboard. Admins manage users.

| | Link |
|---|---|
| UI repository | https://github.com/prakhar23381/wms-ui |
| API repository (setup README) | https://github.com/prakhar23381/wms-api — [API setup README @ submitted commit](https://github.com/prakhar23381/wms-api/blob/c5b2337ecff9faccd8c07add50f9bc48e2d767ed/README.md) |
| Hosted UI | https://wms-ui-rose.vercel.app |
| Hosted UI login | https://wms-ui-rose.vercel.app/login |
| Hosted API | https://wms-api-fys9.onrender.com (health: https://wms-api-fys9.onrender.com/health/) |
| Design notes | [DESIGN.md](DESIGN.md) |
| AI usage | [AI_USAGE.md](AI_USAGE.md) |

**Demo usernames:** `demo_admin`, `demo_auditor`, `demo_technician`. Hosted passwords are supplied separately and are not in this repository.

## Runtimes

- **Node.js ≥ 20.19** (developed on 22.14; see `.nvmrc`)
- **Python 3.12** for the API
- Stack: Vite 8, React 19, MUI 9, TanStack Query 5, Recharts 3, Playwright 1.65

## Run locally

### 1. API (in a `wms-api` checkout). Full details in its README.
```bash
python3.12 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt
export SQLITE_PATH=$PWD/db.sqlite3
export EVAL_ADMIN_USERNAME=demo_admin EVAL_ADMIN_PASSWORD='<local-pw>'
export EVAL_AUDITOR_USERNAME=demo_auditor EVAL_AUDITOR_PASSWORD='<local-pw>'
export EVAL_TECHNICIAN_USERNAME=demo_technician EVAL_TECHNICIAN_PASSWORD='<local-pw>'
python manage.py migrate --noinput
python manage.py seed_demo            # idempotent: demo users, grid, shuttle, sample history
python manage.py runserver 127.0.0.1:8000 --noreload
```

### 2. UI (this repository)
```bash
npm install
VITE_API_BASE_URL=http://127.0.0.1:8000 HOST=127.0.0.1 PORT=5173 npm start
```
`npm start` runs the Vite dev server. `npm run build` produces `dist/` (used for hosting).

## Environment variables (UI)

| Variable | Used by | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` / `API_BASE_URL` / `REACT_APP_API_BASE_URL` | app + tests | API base URL. The first one set (in that order) is baked into the bundle by `vite.config.ts`. Default `http://127.0.0.1:8000` |
| `HOST`, `PORT` | `npm start` | Dev-server bind address (default `127.0.0.1:5173`, strict port) |
| `UI_BASE_URL` / `BASE_URL` | tests | UI under test (default `http://127.0.0.1:5173`) |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | tests | Full JSON report path (default `test-results/results.json`) |
| `EVAL_{ADMIN,AUDITOR,TECHNICIAN}_{USERNAME,PASSWORD}` | tests + API seed | Demo credentials. Tests read them from the environment and never embed them |

See `.env.example` (placeholders only).

## Tests (Playwright, Chromium)

```bash
npx playwright install chromium        # once
# with the API and UI already running (no webServer is started by Playwright):
API_BASE_URL=http://127.0.0.1:8000 UI_BASE_URL=http://127.0.0.1:5173 \
PLAYWRIGHT_JSON_OUTPUT_FILE=test-results/results.json npm test
```

Reporters: `list` and a full `json` report. Runs serially (`workers: 1`) because all tests share one warehouse.

**Approach.** Tests drive the real UI against the real API and also call the API directly. They do this to prepare data, check
that the backend agrees with the UI, and prove the role restrictions hold without the UI. Each test finds free
locations at run time, uses unique pallet numbers and usernames per run, and cleans up any pallet it leaves behind. So the suite
works on any seeded state and can be re-run against the same database.

| Spec | What it proves |
|---|---|
| `stock-operations` › load → inspect → unload | Dialog load; cell turns red with "Occupied" and the pallet number; API agrees; details panel shows the entered values; confirmed unload frees the cell in the UI and the API |
| `stock-operations` › occupied / duplicate | API returns 409 `location_occupied`; a duplicate in-stock pallet number shows an error in the dialog; stock is unchanged |
| `stock-operations` › validation | Client validation messages; A1 never offered as a destination |
| cross-session update | An auditor's open map shows another session's load and unload within 5 s without a reload |
| `access-control` › auditor | No load, unload or users controls; `/users` blocked; API returns 403 for load, unload and users |
| `access-control` › dashboard | Occupied/free stats equal the live API counts; 7 history points; today is live; occupied + free = 24 |
| `access-control` › technician | No dashboard or users in the UI; API returns 403 |
| `access-control` › admin users | Admin creates a technician, who logs in with technician capabilities. After the admin removes access, the live session is signed out and re-login fails. Admin role can't be assigned via the API |
| `access-control` › bad login | Error shown, stays on login |
| shuttle | Identifier, status and battery match the database |
| `@mobile` (Pixel 7) | All 25 cells and the legend visible, no horizontal overflow, Load available |

### Recorded results

Run on 2026-12-01 locally (macOS, Chromium, API on SQLite): **11 passed, 0 failed, 0 skipped, 0 flaky** (≈39 s).
The suite was run twice in a row against the same database, and both runs passed (repeatability).
The JSON report from the last run is committed at [`test-results/results.json`](test-results/results.json).

Known test gaps: the tests don't cover concurrent-write races (these are covered by DB constraints and described in DESIGN.md), the
admin set-password flow, role re-assignment, cold-start behaviour of the hosted API, or browsers other than Chromium.

## Deployment

- **API:** Render free web service from `wms-api` (`render.yaml`; `build.sh` runs migrate + `seed_demo` on every deploy) with a Neon free Postgres `DATABASE_URL`. `CORS_ALLOWED_ORIGINS` is set to the Vercel origin. Hosted demo passwords are Render secrets only.
- **UI:** Vercel (Vite preset, `vercel.json` SPA rewrite). The project environment variable `VITE_API_BASE_URL=https://wms-api-fys9.onrender.com` is read at **build time**, so changing it requires a redeploy.

## Known limitations

- **Free-tier hosting:** the Render API sleeps after about 15 minutes idle, and the first request can take about 50 s. The UI shows a
  "server unreachable… retrying" message meanwhile. Data is in Neon Postgres, which is durable.
- Live updates use polling every 3 s, not push.
- A single shuttle with stored, read-only status and battery.
- Tokens are stored in `localStorage` and don't expire. Logging out ends all of that user's sessions (one token per user).
- No pagination or search. The dashboard lists all in-stock pallets and the last 20 movements.
- History is derived from load/unload timestamps (see [DESIGN.md §5](DESIGN.md#5-historical-occupancy-chart)).
