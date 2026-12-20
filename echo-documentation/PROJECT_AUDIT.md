# ECHO – Project Audit

Legend: ✅ works as written (by code reading; **not run**) · ⚠️ partial or buggy · ❌ missing or broken.
Nothing below was executed. The app needs the team's Atlas URI, so "✅" means "the code path is complete and I found no defect", not "tested". Screenshots were mentioned in the request but **not received**. UI findings come from reading the JSX only.

## A. Feature status (your checklist)

| Area | Status | Evidence |
|---|---|---|
| Database connection | ✅ | `server.js` `mongoose.connect(process.env.MONGO_URI)`. `/api/health` reports `dbState`. Hardcodes `dns.setServers(['8.8.8.8','1.1.1.1'])` (a workaround that should be documented or made optional). |
| Tour retrieval | ✅ | `GET /api/tours` populates artist and concert venues. Always returns everything (no paging or filters). |
| Artist retrieval | ⚠️ | **No artist endpoint.** The UI derives artists from populated tours, so artists with no tour never appear. The populate `select` omits `debutYear`, so the Artist Hub "Debut …" label **never renders**. |
| Ticket booking | ⚠️ | Transaction works in principle (see KNOWN_ISSUES #3-#6). It books **one ticket**, ignores seat category in price, takes `userId` from the client body, and does not check that the user exists. The frontend sends a hardcoded `MOCK_USER_ID`. |
| Tour creation | ✅/⚠️ | `POST /api/tours` validates title and artist and checks the artist exists. **Not role-protected.** UI needs a raw artist ObjectId pasted. Cannot add concerts or venues (the body accepts `concerts` but is unvalidated, and the UI never sends it). |
| Tour editing | ❌ | UI calls `PATCH /api/tours/:id`. **Route does not exist.** The request returns 404, so "Edit Status" always shows an error toast. |
| Tour deletion | ❌ | UI calls `DELETE /api/tours/:id`. **Route does not exist.** Also, nothing handles tickets that reference a deleted tour. |
| Analytics aggregation | ⚠️ | Runs, but **counts refunded tickets as revenue and sold tickets** (no status filter). Tours with no concerts report `concertCount: 1`. Only tour-level totals; no merch, review, time or per-artist data. |
| Role switching | ⚠️ | A dropdown that is client-side only. Forgeable by anyone with `curl -H "x-user-role: manager"`. Not authentication. |
| Refund | ⚠️ | Marks the ticket Refunded but **does not restore the seat**, because it looks the concert up with `.id(concertId)`, which matches `_id`, not `concertId` (KNOWN_ISSUES #2). |

## B. Completed (existing, usable)
- Tour list with artist and venue population; loading skeletons, empty state and error toast.
- Ticket Office search (client-side) and the availability bar.
- Booking modal with success and error toasts; backend maps SOLD_OUT, CANCELLED and NOT_FOUND to 409, 410 and 404.
- Artist Hub accordion with members, description, tours and setlists.
- Manager-gated Insights and Control Panel (UI lock screen, plus backend `x-user-role` check on `/api/admin/*`).
- Dark violet/pink design system, with toasts and skeletons reused throughout.

## C. Incomplete (UI exists, backend or behaviour missing)
1. Edit and Delete tour (no routes).
2. "Featured Tour" is just `tours[0]`.
3. Home stats strip: `"2"`, `"132,500"`, `"₩ Live"` are string literals, and the currency is wrong (the rest of the app uses `$`).
4. Booking: seat categories are cosmetic (same price, no per-category inventory, no seat map, no quantity).
5. Manager role check on the backend covers admin routes only; the tour-creation route sends the header but ignores it.

## D. Missing entirely vs the proposal
| Proposal module | Owner | Missing pieces |
|---|---|---|
| 1 Authentication | Tehreem | register/login routes, password hashing, JWT or session, role model (proposal says fan/admin; code has customer/manager/staff), route protection, login UI |
| 2 Showcase | Nabira | Artist API, artist detail page, filters (city, date, artist, status), upcoming-only view, real home stats, tour announcements |
| 3 Booking + seat maps | Tehreem | quantity, seat sections or seat map, per-category price and capacity, order confirmation, real user identity |
| 4 Merch store + cart | Nabira | `Merch` and `Order` models, APIs, cart state, checkout, stock handling, UI |
| 5 Reviews | Simra | `Review` model, APIs, UI, aggregate ratings |
| 6 Profile hub | Tehreem | `GET /me`, my tickets, my orders, my reviews; **no per-user ticket endpoint exists** |
| 7 Admin catalogue | Simra | Artist CRUD, Venue CRUD, concert add/edit/remove, ticket inventory, merch CRUD, tour edit/delete |
| 8 Analytics | Nabira | merch revenue, popular shows/artists, review counts, charts, date filtering |
| AI module | Simra (to be finalized) | Nothing exists: no SDK, endpoint, key handling or UI. 20 marks. |

Also missing (not in the proposal but marked in the evaluation): input validation library, tests, README, and deployment config. The proposal mentions "fan mail"; no module covers it.

## E. Technical weaknesses
- **Security:** plaintext passwords (seeds store `password123` unhashed; the User model comment says "Encrypted string" but nothing encrypts); client-supplied role and userId; `POST /api/tours` open; no rate limiting, helmet or body-size limit. CORS is hardcoded to localhost.
- **Contracts and consistency:**
  - Two ids for a concert, `_id` and `concertId`. Routes use them inconsistently (booking accepts either; refund and `GET …/concerts/:id` use `.id()`, i.e. `_id` only).
  - `GET /api/tours/:tourId/concerts/:concertId` is never called by the frontend.
  - `fmt.short` is the only helper for ids.
  - The `staff` role is unused.
- **Data:** `Ticket` has no index on `concertId` or `user`. Ticket `totalPaid` is a single number with no quantity. `User` has no `phone` or name. Unique indexes on `Artist.name`, `User.email` and `username` need `autoIndex` or manual index creation to be enforced. `Tour.status` is not synced with concert states.
- **Code quality:** one 1,147-line component file; the Axios config is rebuilt in 4 places; no API module; an inline `<style>` tag contains global resets (`* {margin:0;padding:0}`), which can fight Tailwind preflight; `scrollbar-none` is not a Tailwind 3 core utility; `App.css` and the logo files are leftover CRA boilerplate; `App.test.js` still tests "learn react" and fails.
- **Responsiveness:** only 11 breakpoint-prefixed classes in the whole file. The tab labels are hidden under `sm`, so mobile gets icons only. Tables use `overflow-x-auto`. Modals use `max-w-md`. The hero text is scaled with breakpoints. This needs a real device check.
- **Deployment blockers:** CORS origins, `BASE_URL`, no `.env` handling on the frontend (`REACT_APP_API_URL`), no `start` or `dev` script with nodemon, `"main": "index.js"` points at a nonexistent file, and `.env.example` has stray whitespace and no JWT secret slot.
- **Dependencies:** no vulnerabilities audited (no network install in this audit). Versions are very recent (Express 5, Mongoose 9, React 19, CRA 5). CRA is unmaintained, so avoid adding libraries with React 19 peer-dependency conflicts. Check `engines` and the Node version before deploying.

## F. Preserve (do not break)
Booking transaction, analytics pipeline, refund flow (after fixing the id bug), role lock screens, visual identity, seed data shape (artist/venue/tour/concert/ticket). Both seed scripts are destructive. Use new additive seed scripts for new collections.
