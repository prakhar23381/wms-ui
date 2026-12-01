# Design

## 1. Interpretation of the brief

A 5×5 floor (columns A–E, rows 1–5). **A1 is a transient transfer point**, never storage; the other
**24 locations hold at most one pallet each**. A single shuttle moves pallets between A1 and storage and
operations complete instantly, so a "load" is one atomic state change (palletise at A1 → store at X) and
an "unload" is one atomic state change (X → A1 → out of stock). There is no "pallet waiting at A1" state.

Three roles: **Admin** (everything), **Auditor** (read-only + dashboard), **Technician** (load/unload).
All roles see the map, pallet details and shuttle page.

## 2. Architecture

```
React + TS (Vite, MUI, TanStack Query)  ──HTTPS/JSON, Token header──▶  Django 6 + DRF (gunicorn)  ──▶  SQLite (local) / Postgres (hosted)
  polls /api/locations/ every 3 s                                    role permission classes
                                                                     services.py: atomic load/unload
```

- **API repo** (`wms-api`): `warehouse/models.py` (schema), `services.py` (all state changes), `permissions.py`,
  `serializers.py` (validation), `views.py` (thin), `management/commands/seed_demo.py`, `reset_demo.py`.
- **UI repo** (`wms-ui`): `src/api` (fetch client, typed hooks), `src/auth` (token + role context),
  `src/components` (grid, legend, load dialog, pallet drawer, layout), `src/pages` (map, shuttle, dashboard, users, login), `tests/` (Playwright).

### Data model

| Model | Key fields | Notes |
|---|---|---|
| `User` (custom `AbstractUser`) | `role ∈ {admin, auditor, technician}`, `is_active` | Superusers are forced to `admin` |
| `Location` | `code` (A1–E5, unique), `row`, `column`, `is_transfer_point` | Created by a data migration, so a fresh `migrate` already has the grid |
| `Pallet` | `pallet_number`, `barcode`, `item_name`, `quantity`, `location` FK, `status ∈ {IN_STOCK, UNLOADED}`, `loaded_at/by`, `unloaded_at/by` | Pallets are never deleted; unload changes status. `location` keeps the last storage location after unload |
| `StockMovement` | `type ∈ {LOAD, UNLOAD}`, `pallet`, `location`, `performed_by`, `created_at` | Append-only audit trail (shown on the dashboard) |
| `Shuttle` | `identifier`, `status`, `battery_percent` (0–100 check) | One row, `SH-01`; read-only in the app |

**Database-enforced invariants** (conditional unique constraints, valid on SQLite and Postgres):
- one `IN_STOCK` pallet per location;
- `pallet_number` unique among `IN_STOCK` pallets;
- `barcode` unique among `IN_STOCK` pallets;
- `quantity ≥ 1`.

## 3. Permissions

| Capability | Admin | Auditor | Technician | Enforced by |
|---|:-:|:-:|:-:|---|
| Log in, map, pallet details, shuttle | ✓ | ✓ | ✓ | `IsAuthenticated` |
| Load / unload | ✓ | ✗ | ✓ | `IsTechnicianOrAdmin` |
| Dashboard | ✓ | ✓ | ✗ | `IsAuditorOrAdmin` |
| User administration | ✓ | ✗ | ✗ | `IsAdmin` |

The UI hides controls/pages the role cannot use (and shows a "no access" page on direct URL entry),
but **the backend is the authority**: every restricted endpoint returns 403 regardless of the UI.

**Authentication:** DRF token auth. Login returns a token stored in `localStorage` and sent as
`Authorization: Token …`. Chosen because the UI and API are on different origins in hosting; header tokens
avoid third-party cookie / CSRF / SameSite issues. Trade-off: a token in localStorage is readable by an XSS
bug — mitigated by React escaping and never rendering raw HTML; tokens have no expiry (deferred).
DRF keeps one token per user, so logging out ends all of that user's sessions.

## 4. Workflows and safeguards

### Load (`POST /api/operations/load/`)
1. Serializer normalises (trim; uppercase pallet number and location) and validates:
   pallet number `^[A-Z0-9][A-Z0-9-]*$` ≤ 32; barcode `[A-Za-z0-9-]` 4–64; item name 1–120; quantity integer 1–100 000.
2. In `transaction.atomic()`, the target `Location` row is locked (`select_for_update`).
3. Rejects: unknown location / A1 (400); occupied location (409 `location_occupied`); pallet number or barcode
   already in stock (409 `duplicate_pallet_number` / `duplicate_barcode`).
4. Inserts the pallet + `LOAD` movement. If a concurrent request slipped past the checks, the unique constraint
   raises `IntegrityError`, which becomes 409 `concurrent_update` — never a double-occupied slot or a 500.

UI: the destination list only offers currently free locations (never A1); clicking a free cell pre-selects it.
Client-side checks mirror the server's; server field errors are shown under the matching field; success/failure
is reported by a toast and the map refreshes immediately.

### Unload (`POST /api/operations/unload/`)
- Body `{location, expected_pallet_id}`. Locks the location and pallet; 409 `location_empty` if nothing is there.
- **Stale-screen guard:** if `expected_pallet_id` no longer matches (another session unloaded and re-loaded the
  slot), returns 409 `location_changed` instead of unloading a pallet the user never saw.
- Sets `UNLOADED`, `unloaded_at/by`, writes an `UNLOAD` movement. A confirmation dialog precedes it in the UI.

### Users
- Admin creates **auditor or technician** accounts only (per the brief); admin accounts come from `seed_demo`
  / `createsuperuser`. Role changes between auditor and technician are allowed; admin roles cannot be changed here.
- Passwords use Django validators (min 12 chars, not common, not all-numeric, not similar to username).
- **Remove access** = `is_active=False` + delete tokens (account kept so audit history stays intact; can be
  restored). The removed user's open session gets a 401 on its next poll (≤ 3 s) and is returned to login.
- Setting a password also revokes that user's tokens. Admins cannot deactivate themselves or change their own role.
- Login is throttled per IP (`LOGIN_THROTTLE_RATE`, default 60/min); inactive users cannot log in.

### Live updates
The map polls `/api/locations/` every **3 s** (TanStack Query `refetchInterval`) and on window focus, so
another session's change appears within 5 s. The selected pallet drawer is resolved from fresh data, so it
closes if the pallet disappears. Polling pauses when the tab is hidden.

### Failure handling
- Every error is `{detail, code, field_errors}`; the UI shows `detail` and maps field errors.
- Network failures (e.g. free-tier cold start) show "Cannot reach the server… retrying" and queries retry.
- Any 401 clears the token and returns to login.

## 5. Historical occupancy chart

- **Definition:** for each of the **previous 6 days**, the value is the number of storage locations occupied at
  **end of day (23:59:59.999999, `Asia/Kolkata`)**:
  `occupied(T) = count(pallets with loaded_at ≤ T and (unloaded_at is null or unloaded_at > T))`, `free = 24 − occupied`.
  The **7th bar is today, using the live current count** (labelled "Today (now)").
- **Source of truth:** history is *derived* from pallet load/unload timestamps rather than stored as snapshots,
  so the chart and the live map can never disagree, and real operations performed today become history tomorrow.
- **Sample data:** `seed_demo` simulates ~10 days of loads/unloads with `random.Random(42)`, timestamps relative
  to the seed date (business hours on previous days only). The pallets still in stock at the end of that
  simulation *are* the current warehouse state. Re-running the seed does not add more history once pallets exist.
  Seeding on a different day gives the same shape shifted to the new dates.
- Trade-off: the computation is O(pallets) per day — trivial at 24 slots; a production system would snapshot.

## 6. Assumptions

- Pallet numbers and barcodes must be unique **among pallets in stock**; reuse after a pallet leaves is allowed
  (physical pallets and labels are recycled).
- Quantity is a whole number of units, 1–100 000. No partial unloads or pallet edits.
- Load always targets a free storage location; there is no "relocate" operation.
- A1 is never shown as occupied (operations are instantaneous).
- The shuttle is a single, read-only record; operations do not change its status or battery.
- Removing a user means deactivation, not deletion.
- Times are displayed in the browser's locale; the history day boundary uses the server time zone.

## 7. Trade-offs and deferred work

| Deferred | Why / what instead |
|---|---|
| WebSockets/SSE | Polling meets the 5 s requirement with far less infrastructure |
| Token expiry / refresh, httpOnly cookies | Time; documented XSS trade-off above |
| Multiple shuttles, shuttle state simulation, queueing | Explicitly not required |
| Pagination, search, audit log page | 24 slots; dashboard shows last 20 movements |
| Backend unit-test suite | Coverage comes from Playwright E2E tests (which also call the API directly) and the scripted curl checks described in `AI_USAGE.md` |
| Stored daily snapshots | Derived history is consistent by construction |
