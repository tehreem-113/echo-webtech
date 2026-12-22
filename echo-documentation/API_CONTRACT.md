# ECHO – API Contract

Base URL (dev): `http://localhost:5000`. All bodies are JSON. Standard envelope: `{ "success": bool, "message"?: string, "data"?: any, "count"?: number }`.
Section 1 = **EXISTING** (read from the code, not executed). Section 2 = **PROPOSED** (not implemented). Section 3 = suggested cross-team rules.

## 1. Existing endpoints

| # | Method & path | Auth (today) | Notes |
|---|---|---|---|
| 1 | `GET /api/health` | none | `{success, message, dbState, timestamp}` |
| 2 | `GET /api/tours` | none | All tours |
| 3 | `GET /api/tours/:tourId/concerts/:concertId` | none | Uses `concerts.id()` → expects the concert's **`_id`**, not `concertId`. Unused by the frontend. |
| 4 | `POST /api/tours/:tourId/concerts/:concertId/book` | none (userId in body) | Transaction; accepts `concertId` **or** `_id` |
| 5 | `POST /api/tours` | **none** (header sent, not checked) | Create tour |
| 6 | `GET /api/admin/analytics` | `x-user-role: manager` | Aggregation |
| 7 | `GET /api/admin/tickets` | manager | All tickets, newest first |
| 8 | `DELETE /api/admin/tickets/:ticketId` | manager | Refund (soft: status → Refunded) |

Admin routes return `401` if the header is missing and `403` if the role is not `manager`.

### 2 · GET /api/tours
```json
{ "success": true, "count": 5, "data": [{
  "_id": "…", "title": "SYNK: PARALLEL LINE", "year": 2025, "status": "Completed",
  "artist": { "_id":"…", "name":"AESPA", "type":"group", "agency":"SM Entertainment", "members":["Karina"], "description":"…" },
  "concerts": [{ "_id":"…", "concertId":"…", "date":"2025-08-10T18:00:00.000Z", "availableTickets":0,
    "ticketPrice":140, "status":"Sold Out", "setlist":["Drama"], "assignedStaff":["…"],
    "venue": { "_id":"…", "name":"Tokyo Dome", "city":"Tokyo", "country":"Japan", "capacity":55000, "location":{…} } }]
}] }
```
Note: the artist populate omits `debutYear`. Errors: `500 {success:false, message:"Server error fetching tours."}`.

### 4 · POST /api/tours/:tourId/concerts/:concertId/book
Request: `{ "userId": "<ObjectId>", "seatCategory": "VIP" | "Standing" | "Seated" }`
- `201 { success:true, message:"Ticket booked successfully!", data:<Ticket> }`
- `400` missing fields / invalid category / invalid **tourId or userId** (concertId format is not validated) · `404` tour or concert not found · `409` sold out · `410` cancelled · `500` other.
- Effects: `availableTickets -= 1`, status → "Sold Out" at 0, creates Ticket with `totalPaid = ticketPrice`.
- Known gaps: no quantity, price ignores category, user not verified to exist, cancelled concerts with 0 tickets report "sold out" first.

### 5 · POST /api/tours
Request: `{ "title": "string (req)", "artist": "<ObjectId> (req)", "year": 2026, "status": "Upcoming|Ongoing|Completed", "concerts": [ … ] }`
`201 {success, message, data:<populated tour>}` · `400` missing/invalid · `404` artist not found. Accepts `ObjectId('…')` pasted strings. `year` defaults to the current year. Concerts are inserted unvalidated.

### 6 · GET /api/admin/analytics
`200 { success, count, data:[{ _id, tourTitle, artistId:{_id,name,type,agency}, tourStatus, tourYear, concertCount, totalRevenue, totalTicketsSold, totalRemainingTickets }] }`, sorted by revenue descending. ⚠️ Includes Refunded tickets.

### 7 · GET /api/admin/tickets
`data:[{ _id, user:{username,email,role}|null, tour:{title,year,status}, concertId, seatCategory, purchaseDate, status, totalPaid }]`

### 8 · DELETE /api/admin/tickets/:ticketId
`200 { success, message:"Ticket refunded and seat restored successfully.", data:<ticket> }` · `404` · `409` already refunded. ⚠️ The message claims the seat is restored, but see KNOWN_ISSUES #2.

### Called by the frontend but NOT implemented (404 today)
- `PATCH /api/tours/:id` body `{status}`
- `DELETE /api/tours/:id`

## 2. PROPOSED endpoints (none exist)
Prefix and ownership are suggestions. Each team uses one router file to avoid merge conflicts: `routes/auth.js`, `artists.js`, `venues.js`, `merch.js`, `orders.js`, `reviews.js`, `me.js`.

| Owner | Method & path | Purpose / body |
|---|---|---|
| Tehreem | `POST /api/auth/register` | `{username,email,password}` → `{token,user}` |
| Tehreem | `POST /api/auth/login` | `{email,password}` → `{success,token,user:{_id,username,role}}` |
| Tehreem | `GET /api/auth/me` | token → user |
| Tehreem | `GET /api/me/tickets` · `GET /api/me/orders` · `GET /api/me/reviews` | profile hub |
| Tehreem | `POST …/book` (extend) | add optional `quantity`; `userId` taken from the token |
| Nabira | `GET /api/artists` · `GET /api/artists/:id` | list/detail with their tours |
| Nabira | `GET /api/tours?artist=&city=&status=&q=&upcoming=true` | query filters (backward compatible) |
| Nabira | `GET /api/merch?category=&artist=&q=&inStock=&sort=&page=&limit=&ids=` · `GET /api/merch/:id` | public catalogue (active items only). Each item includes `sizes`, `sizeStock: [{size, stock}]` and `stock` (total) |
| Nabira | `POST /api/orders` | login required. `{items:[{merchItemId,quantity,size}],shippingAddress:{name,line1,city,country,phone},paymentMethod:'Mock',clientRequestId}`. Server prices items, checks and decrements **that size's** stock in a transaction; payment is simulated. Errors: 400 invalid/missing size, 404 missing product, 409 not enough stock for that size |
| Nabira | `GET /api/orders/mine` · `GET /api/orders/:id` · `POST /api/orders/:id/cancel` | own orders; cancel works on `Placed` orders only and restores the purchased size's stock once |
| Nabira | `GET/POST /api/admin/merch` · `PATCH/DELETE /api/admin/merch/:id` | manager only. Body accepts `sizeStock:[{size,stock}]` (source of truth: `sizes` and total `stock` are derived). Legacy `sizes` and/or `stock` are still accepted. DELETE is blocked (409) when the item has order history. PATCH accepts optional expectedUpdatedAt; a stock change is rejected with 409 if the product changed since then. |
| Nabira | `GET /api/admin/orders` · `GET /api/admin/orders/:id` · `PATCH /api/admin/orders/:id/status` | manager only. Status moves: Placed→Shipped/Cancelled, Shipped→Delivered; Cancelled restores per-size stock once |
| Nabira | `GET /api/admin/analytics/summary` | ticket revenue, merch revenue, popular shows/artists, review counts |
| Simra | `GET /api/reviews?artist=&tour=` · `POST /api/reviews` · `DELETE /api/reviews/:id` | reviews |
| Simra | `POST/PUT/DELETE /api/admin/artists` · `/venues` · `/merch` | catalogue CRUD (manager) |
| Simra | `PATCH /api/tours/:id` · `DELETE /api/tours/:id` · `POST /api/tours/:id/concerts` · `PUT/DELETE …/concerts/:concertId` | fixes what the UI already calls |
| Simra | `POST /api/ai/chat` | undefined; define after the AI feature is chosen |

## 3. Cross-team rules (proposed)
1. Keep the `{success,message,data}` envelope.
2. Auth is a bearer token: `Authorization: Bearer <jwt>`. The `x-user-role` header should be removed or ignored once auth lands. Update `cors.allowedHeaders` to include `Authorization`.
3. Role checks must come from the verified token, not from client input.
4. One shared `authenticate` / `requireRole` middleware (Tehreem owns it); other members import it and do not re-implement it.
5. Always identify concerts by `concertId`.
6. Add a single `frontend/src/api.js` (base URL from `REACT_APP_API_URL`) when the first new module lands.
