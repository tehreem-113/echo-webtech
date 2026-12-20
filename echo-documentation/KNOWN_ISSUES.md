# ECHO – Known Issues

All findings are from reading the code. Nothing was run. Severity: **H**igh / **M**edium / **L**ow. File paths are relative to the project root.

## Bugs
| # | Sev | Issue | Where | Effect / fix direction |
|---|---|---|---|---|
| 1 | H | `PATCH /api/tours/:id` and `DELETE /api/tours/:id` don't exist | `App.js` `ControlPanelTab` vs `routes/tours.js` | "Edit Status" and "Delete" always fail with a 404 toast. Add the two routes. |
| 2 | H | Refund can't find the concert: `tour.concerts.id(ticket.concertId)` matches the subdoc `_id`, but tickets store `concertId` (a different ObjectId; confirmed in `seedMore.js`, where `_id` is auto-generated and `concertId` is set separately) | `routes/admin.js` DELETE `/tickets/:id`; same `.id()` pattern in `routes/tours.js` GET single concert | Ticket is marked Refunded, the seat is **not** restored, and the API still says "seat restored". Find by `concertId`. |
| 3 | H | Analytics counts Refunded tickets in revenue and sold counts | `routes/admin.js` `$lookup` has no status filter | Inflated revenue. Match `status: 'Confirmed'` via a pipeline `$lookup`. |
| 4 | M | Booking ignores seat category in price (VIP = Standing = Seated) | `routes/tours.js` | Misleading UI. Needs a per-category price model. |
| 5 | M | Booking trusts a client `userId` and never checks the user exists; frontend sends hardcoded `MOCK_USER_ID` | `routes/tours.js`, `App.js` line 11 | Tickets can be created for any or a non-existent user; the "Receipts" table shows "—". Re-running `seedMore.js` makes the mock ID dangle. |
| 6 | M | Cancelled concerts with `availableTickets 0` say "sold out" (check order); `concertId` format is not validated | `routes/tours.js` | Minor wrong messages. |
| 7 | M | `debutYear` missing from the artist `populate` select | `routes/tours.js` GET `/` | Artist Hub never shows "Debut …". |
| 8 | M | Home stats strip is hardcoded (`2`, `132,500`, `₩ Live`); `₩` conflicts with the `$` used elsewhere | `App.js` HomeTab | Misleading; violates "no hardcoded values". |
| 9 | L | `concertCount` is 1 for a tour with no concerts (`$unwind` preserveNull + `$sum:1`) | `routes/admin.js` | Wrong count for empty tours. |
| 10 | L | Tours created from the UI have no concerts and no way to add them or venues; artist must be a pasted ObjectId | `ControlPanelTab` | The create-tour flow is not usable end to end for non-developers. |
| 11 | L | `GET /…/concerts/:concertId` is unused and expects `_id`; inconsistent with the booking route's `concertId` | `routes/tours.js` | Confusing contract. |
| 12 | L | `App.test.js` is the default CRA test and fails; `App.css` is unused boilerplate; `scrollbar-none` is not a Tailwind 3 core class | frontend | Test run fails; noise. |

## Security concerns
- **No real authentication.** The role is a client-chosen header; `curl -H "x-user-role: manager"` reaches all admin routes (including refunds).
- `POST /api/tours` has no role check at all.
- Passwords are stored in plaintext (seeds use `password123`; no hashing library in dependencies).
- IDs for bookings and ownership come from the client.
- No input validation beyond a few `if`s (concert payloads unvalidated; no length limits; no rate limiting; default JSON body limit only).
- Error handler returns `err.message`, which may leak internals.
- Root `.gitignore` ignores `.env` and `.env.*` (good), but `.env.*` also matches `.env.example`, so the template may be excluded from git; add `!.env.example`. **No credential was found in the zip** (only a placeholder `.env.example`).
- If you add an AI provider, keep its key server-side only (a `.env` variable, never in `REACT_APP_*`, which is bundled into the browser).

## Integration risks
1. Everyone editing `App.js` at once; see the split proposal in MODULE_STATUS.md.
2. Auth landing late forces rework in booking, profile, orders, reviews, and admin guards. Agree the token format first.
3. Two concert IDs. Pick one rule (always `concertId`) before more code depends on it.
4. Role vocabulary mismatch: proposal "fan/admin" vs code `customer/manager/staff`.
5. Two destructive seed scripts, and `npm run seed` runs the wipe. Shared Atlas data can be lost by one command. Consider changing the script name or adding a confirmation (needs team agreement; not done here).
6. React 19 + CRA 5 + new libraries: peer-dependency warnings are likely with chart or UI packages. Prefer lightweight options or hand-built Tailwind charts, or test installs on a branch.
7. The AI module's design is open and carries 20 marks. It must be decided early.
8. Analytics changes depend on the Order and Review shapes, so lock those schemas first.

## Deployment requirements (not yet met)
- Backend env: `MONGO_URI`, `PORT`, plus (proposed) `JWT_SECRET`, `CLIENT_ORIGIN`, and an AI key if used. The current `.env.example` has stray whitespace and lists only the first two.
- CORS: replace the hardcoded `localhost:3000` list with an env-driven origin list and allow the `Authorization` header.
- Frontend: replace `BASE_URL` with `process.env.REACT_APP_API_URL` (a build-time variable).
- `server.js` hardcodes Google/Cloudflare DNS servers; keep only if the team needs it for Atlas SRV lookups, and document why.
- Atlas: transactions need a replica set (Atlas provides one); whitelist the host IP.
- Add a `dev` script and a README. `package.json` `"main"` points at a missing `index.js` (harmless but wrong).
- Verify the Node version supports Express 5 / Mongoose 9 on the deployment host.

## Not verified in this audit
Runtime behaviour (no DB credentials), screenshots (not received), mobile layout, `npm audit`, and whether `.env` is gitignored in the team's real repo.
