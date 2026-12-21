# ECHO: Merch Module Handoff (Nabira)

Status: complete. Includes independent stock per size. Payment is **simulated** (no real payment processing).

## What the module does
- **Customer:** browse the store, see per-size availability, add to cart (limits per size), mock checkout, view and cancel own orders.
- **Manager:** add/edit/deactivate products with stock for each size; view all orders and move them Placed→Shipped→Delivered or cancel Placed orders.

## Files

| Area | File |
|---|---|
| Model | `backend/models/MerchItem.js`, `backend/models/MerchOrder.js` |
| Helpers | `backend/utils/merchUtils.js` (errors, transactions, per-size stock helpers) |
| Public API | `backend/routes/merch.js` |
| Admin API | `backend/routes/adminMerch.js`, `backend/routes/adminOrders.js` |
| Orders API | `backend/routes/orders.js`, `backend/services/merchOrderService.js` |
| Seed | `backend/seedMerch.js` |
| Frontend | `frontend/src/modules/merch/` (`MerchStore.js`, `CartCheckout.js`, `MyOrders.js`, `AdminMerch.js`, `AdminOrders.js`, `shared.js`) |

## Per-size stock: how it works
- `sizes` lists the sizes. `sizeStock` holds `[{ size, stock }]`, one independent quantity per size.
- `stock` is the **total of all sizes** for sized products (so AI context, the `inStock` filter and analytics keep working). One-size products only use `stock`.
- Example: S 5, M 10, L 8, XL 3 → `stock = 26`.
- **Checkout** decrements only the purchased size with a conditional update (`sizeStock` element must have `stock >= quantity`), inside a MongoDB transaction. Two buyers can never push a size below zero. If anything fails (stock, simulated payment), nothing is saved.
- **Cancel** flips `Placed → Cancelled` conditionally, then restores the same size's stock. A repeated or concurrent cancel matches nothing, so stock is restored exactly once.
- Cancel edge cases: if the size was later removed from the product, nothing is restored for it; if the product no longer has sizes, the quantity goes back to total stock; if the product was deleted, nothing happens.
- **Legacy compatibility:** products created before this change (sizes but no `sizeStock`) are shown with their old shared stock split evenly across sizes (total unchanged). The split is saved on first edit, purchase or cancel. Old orders and old saved carts keep working (carts are corrected when opened).

## API summary
Public: `GET /api/merch`, `GET /api/merch/:id`
Customer (login): `POST /api/orders`, `GET /api/orders/mine`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel`
Manager: `GET/POST /api/admin/merch`, `PATCH/DELETE /api/admin/merch/:id`, `GET /api/admin/orders`, `GET /api/admin/orders/:id`, `PATCH /api/admin/orders/:id/status`

Admin product body (create/update) accepts: `name, artist, tour, category, price, stock, sizes, sizeStock, description, imageUrl, active`.
Preferred way to set stock for sized products: `sizeStock: [{ "size": "M", "stock": 10 }, ...]`.

## Requirements and setup
- MongoDB must support **transactions** (Atlas, or a local replica set). A standalone local MongoDB returns 503 on checkout, cancel and delete.
- Optional test switch: start the backend with `MERCH_MOCK_PAYMENT_FORCE_FAIL=true` to see the "payment declined, everything rolled back" path.
- Seeding (additive, never deletes): `SEED_MONGO_URI="mongodb://127.0.0.1:27017/echo_merch_dev" node seedMerch.js` (dry run), add `--yes` to insert. It refuses Atlas databases whose name does not end in `_dev`, `_test` or `_sandbox`.
- Mongoose note: the `pre('validate')` hook in `MerchItem.js` must **not** take or call a `next` callback (it crashes on the installed Mongoose version).

## Manual test checklist
- [ ] Admin: set S 5 / M 10 / L 8 / XL 3 on a product. Total shows 26, per-size breakdown shows in the list.
- [ ] Store: each size button shows its own availability; a size at 0 is disabled.
- [ ] Cart: cannot add more than a size's stock; other sizes are unaffected.
- [ ] Checkout: buying 2 of M leaves M 8, other sizes unchanged.
- [ ] Customer cancel: M returns to 10. Cancelling again gives 409 and stock does not change.
- [ ] Manager cancel of a Placed order restores the same size.
- [ ] Two browsers buying the last unit of a size: exactly one succeeds.
- [ ] Old product (sizes, no `sizeStock`): displays an even split; first edit or purchase saves it.
- [ ] Removing all sizes from a product turns it into a one-size product using the Stock field.

## Not changed (owned by others)
AI chatbot and AI services, Reviews, Admin Catalog, Authentication, Ticket Booking, Manager Insights page.

## PR summary (paste into the GitHub pull request)
**Merch: independent stock per size.** `MerchItem` now has `sizeStock` (per-size quantities); `stock` is the total. Admin form manages stock per size; the store shows per-size availability; the cart limits each size separately; checkout conditionally decrements the chosen size inside a transaction (no overselling); cancelling a Placed order restores that size's stock exactly once. Legacy products, orders and saved carts remain compatible. No changes to AI, Reviews, Admin Catalog, Auth, Tickets or Manager Insights.