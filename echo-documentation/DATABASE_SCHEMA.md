# ECHO – Database Schema

Database: MongoDB Atlas via Mongoose. Section 1 is **EXISTING** (read from `backend/models/*.js`). Section 3 is **PROPOSED** and does not exist in the code.

## 1. Existing models

### Artist (`artists`)
| Field | Type | Notes |
|---|---|---|
| name | String, required, unique | |
| type | String enum `group`/`soloist`, required | |
| agency | String, required | |
| members | [String] | empty for soloists |
| debutYear | Number | omitted by the `GET /api/tours` populate |
| description | String | |

### Venue (`venues`)
| Field | Type |
|---|---|
| name, city, country | String, required |
| capacity | Number, required |
| location | `{ type: 'Point', coordinates: [lng, lat] }`, coordinates required; 2dsphere index |

### Tour (`tours`), with embedded Concert
| Field | Type | Notes |
|---|---|---|
| title | String, required | |
| artist | ObjectId → Artist, required | |
| year | Number, required | |
| status | enum `Upcoming`/`Ongoing`/`Completed`, default Upcoming | |
| concerts | [Concert] | embedded |

Concert subdocument (has its own auto `_id` **and** a separate `concertId`; see warning below):
| Field | Type | Notes |
|---|---|---|
| concertId | ObjectId, default new | what Tickets reference |
| venue | ObjectId → Venue, required | |
| date | Date, required | |
| availableTickets | Number, required | decremented by booking |
| ticketPrice | Number, required | single price for all seat categories |
| status | enum `Scheduled`/`Sold Out`/`Cancelled`, default Scheduled | |
| setlist | [String] | |
| assignedStaff | [ObjectId → User] | unused by any route or UI |

> ⚠️ **`_id` ≠ `concertId`.** Mongoose's `.id(x)` matches `_id` only. Any new code must look up concerts by `concertId`, or the team should agree to one id (see KNOWN_ISSUES #2).

### Ticket (`tickets`)
| Field | Type | Notes |
|---|---|---|
| user | ObjectId → User, required | |
| tour | ObjectId → Tour, required | |
| concertId | ObjectId, required | matches `Tour.concerts.concertId`; not a ref |
| seatCategory | enum `VIP`/`Standing`/`Seated`, required | |
| purchaseDate | Date, default now | |
| status | enum `Confirmed`/`Refunded`, default Confirmed | |
| totalPaid | Number, required | set to `concert.ticketPrice` regardless of category |

### User (`users`)
| Field | Type | Notes |
|---|---|---|
| username | String, required, unique | |
| email | String, required, unique | |
| password | String, required | **stored plaintext** in seeds |
| role | enum `customer`/`manager`/`staff`, default customer | proposal says fan/admin |
| createdAt | Date, default now | |

## 2. Relationships (existing)
```
Artist 1──* Tour 1──* Concert(embedded) *──1 Venue
User 1──* Ticket *──1 Tour ; Ticket.concertId ──(by value)── Tour.concerts.concertId
```
Not enforced: deleting a Tour or Venue leaves orphaned tickets. No indexes beyond the unique fields and the venue 2dsphere index.

## 3. PROPOSED additions (none implemented)
Each is subject to team agreement; shared collections need one owner.

**User** (Tehreem): add `displayName`; hash `password` (bcrypt); decide role vocabulary (suggest keeping `customer`/`manager` and mapping fan→customer, admin→manager, to avoid rewriting the existing admin middleware).

**Ticket** (Tehreem): add `quantity` (default 1), `seatLabel`/`section` (if seat maps), `unitPrice`, `orderRef`; index `{ user: 1, purchaseDate: -1 }` and `{ concertId: 1 }`.

**Concert** (Tehreem/Simra): optional `seatCategories: [{ name, price, available }]` so VIP/Standing/Seated can have separate price and stock. Keep `ticketPrice` and `availableTickets` for backward compatibility.

**MerchItem** (Nabira): model `models/MerchItem.js`
```
name String req max 120 · description String max 1000 · artist ObjectId→Artist (optional) · tour ObjectId→Tour (optional)
category enum [Apparel, Lightstick, Album, Accessory, Poster] default Apparel
price Number req 0–100000, max 2 decimals · imageUrl String (empty or http/https URL)
sizes [String]            selectable sizes; empty array = one-size product
sizeStock [{ size String, stock Number int ≥ 0 }]   independent stock for EACH size (unique per product)
stock Number int ≥ 0      for sized products this is the TOTAL of sizeStock (kept in sync by the API);
                          for one-size products it is the only stock figure
active Boolean default true (soft visibility; always query { active: { $ne: false } })
aiGenerated Boolean · createdAt · updatedAt
```
Per-size stock rules:
- A sized product's `stock` always equals the sum of its `sizeStock`. The model's `pre('validate')` hook and the admin routes both enforce this.
- **Legacy products** (sizes but no `sizeStock`) are exposed through `normalizeMerch`, which splits the old shared stock evenly across the sizes (total unchanged). The real split is saved the first time the product is edited, bought or restored.
- Example: `S: 5, M: 10, L: 8, XL: 3` gives `stock: 26`.

**MerchOrder** (Nabira): model `models/MerchOrder.js`
```
orderRef String unique (ECHO-M-XXXXXX) · user ObjectId→User req
items [{ merchItem ObjectId→MerchItem, name, unitPrice, quantity (int ≥ 1), size String, imageUrl }]   (snapshot at checkout)
total Number (server-calculated) · status enum [Placed, Shipped, Delivered, Cancelled] default Placed
paymentMethod 'Mock' · paymentStatus enum [Simulated Paid, Simulated Refund]   (payment is always simulated)
shippingAddress { name, line1, city, country, phone } req
clientRequestId String (idempotency key; unique per user) · shippedAt · deliveredAt · cancelledAt · cancelledBy enum [customer, manager]
```
Allowed status transitions: Placed→Shipped, Placed→Cancelled, Shipped→Delivered. Delivered and Cancelled are final.

Cart: client-side state (localStorage key `echo_cart`). Each line stores its own size's stock, and the cart is reconciled against `GET /api/merch?ids=` when it is opened. Checkout re-reads prices and per-size stock from the database, never trusts client prices or stock, and decrements the chosen size's stock inside a MongoDB transaction with a conditional update (so stock can never go below zero). Cancelling a Placed order restores the same size's stock exactly once.

**Review** (Simra)
```
user ObjectId→User req · artist ObjectId→Artist req · tour ObjectId→Tour (optional) · concertId ObjectId (optional)
rating Number 1–5 req · comment String max 1000 · createdAt
unique index (user, artist, tour)  // one review per user per target
```
**AI module** (Simra, TBD): no schema proposed because the feature is undefined. A chat-log collection is optional.

**Analytics** needs no new collection. It will aggregate over Ticket, Order and Review.

**Seeding rule:** write new, additive seed scripts (`seedMerch.js`, etc.) that check before inserting. Do not reuse `seed.js` or `seedMore.js`; both call `deleteMany`.
