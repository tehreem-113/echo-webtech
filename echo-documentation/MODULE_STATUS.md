# ECHO – Module Status

Status key: 🟢 working (by code reading) · 🟡 partial · 🔴 not started. Nothing was run, so 🟢 means "complete and no defect found".

| # | Module | Owner | Status | What exists today | What is needed |
|---|---|---|---|---|---|
| 1 | Authentication | Tehreem | 🔴 | `User` model, role dropdown, `x-user-role` header, lock screens | Register/login, bcrypt, JWT, middleware, login UI, replace `MOCK_USER_ID` |
| 2 | Artist & Tour Showcase | Nabira | 🟡 | Home hero, Featured Tour, Artist Hub (members, setlists), Ticket Office search | Artist API, filters (city, date, status), real home stats, fix `debutYear` populate, artist detail view |
| 3 | Ticket Booking & Seat Maps | Tehreem | 🟡 | Transactional single-ticket booking, modal, categories | Quantity, per-category price/stock, seat map, real user, fix refund restore |
| 4 | Merch Store & Cart | Nabira | 🟢 | Product model with independent stock per size; admin product form (per-size stock); customer store with per-size availability; cart with per-size limits; mock checkout; orders; cancel with exactly-once stock restore; admin order management | Final team testing; see `MERCH_HANDOFF.md` |
| 5 | Fan Reviews & Ratings | Simra | 🔴 | nothing | Model, APIs, UI, aggregate ratings |
| 6 | Profile & Order/Ticket Hub | Tehreem | 🔴 | nothing (`/api/admin/tickets` is manager-only) | `/api/me/*`, profile UI |
| 7 | Admin Tour & Catalogue Mgmt | Simra | 🟡 | Create tour (open to all), status-edit and delete UI **with no backend** | Tour PATCH/DELETE, concert CRUD, artist/venue/merch CRUD, artist dropdown instead of pasted ID |
| 8 | Admin Analytics | Nabira | 🟡 | Tour-level revenue pipeline, 3 KPI cards, tables, refund | Merch/review metrics, charts, popular shows/artists, fix refunded-ticket counting |
| – | AI module | Simra (TBD) | 🔴 | nothing | Feature decision, backend endpoint, key handling, UI (20 marks) |

## Dependency map
```
Auth (T) ──► Booking real user (T), Profile (T), Orders (N), Reviews (S), admin role checks (S, N)
Artist API (N) ──► Admin artist CRUD (S), Reviews target picker (S), Merch artist link (N)
Tour/concert CRUD fix (S) ──► Booking inventory (T), Showcase data (N), Analytics (N)
Merch + Order (N) ──► Profile order history (T), Analytics merch revenue (N)
Review (S) ──► Showcase ratings (N), Profile reviews (T), Analytics review counts (N)
AI (S) ──► needs a defined feature; likely reads Tours/Merch/Reviews from the others' APIs
```
## Shared-file collision risks
| File | Risk | Suggestion |
|---|---|---|
| `frontend/src/App.js` | Everyone edits the same 1,147 lines | Move each module to `src/modules/<name>/` and keep `App.js` to the tab and route list (one agreed refactor first) |
| `backend/server.js` | Three people adding `app.use(...)` and CORS | One line each; Tehreem owns the CORS/Authorization-header change |
| `models/User.js`, `Ticket.js`, `Tour.js` | Several modules want changes | The owner edits; others request in writing |
| `package.json` (both) | Merge conflicts in lockfiles | Announce installs; one person merges lockfiles |
| Seed scripts | Existing ones are destructive | Each member writes a separate additive seed |

## Suggested order (about 10–11 h budget; a suggestion, not a plan the team agreed to)
1. **Hour 0–1:** agree the API contract and auth token format; Simra adds the missing tour PATCH/DELETE (small, unblocks the admin UI).
2. **Hour 1–4:** Auth (T); Artist API + Merch models (N); Review model + admin CRUD (S).
3. **Hour 4–8:** Booking upgrade + profile (T); store, cart, checkout (N); reviews UI + AI (S).
4. **Hour 8–10:** Analytics expansion (N); integration, responsive pass, bug fixes, report and screenshots.
