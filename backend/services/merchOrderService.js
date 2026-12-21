const crypto = require('crypto');

const MerchItem = require('../models/MerchItem');
const MerchOrder = require('../models/MerchOrder');
const User = require('../models/User');
const {
  ApiError, ORDER_STATUSES, ORDER_TRANSITIONS, isObjectId, toCents, fromCents,
  runInTransaction, isDuplicateKeyError
} = require('../utils/merchUtils');

const MAX_LINES = 20;
const MAX_LINE_QTY = 10;
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 chars, no 0/O/1/I

const generateOrderRef = () => {
  const bytes = crypto.randomBytes(6);
  let out = '';
  for (const b of bytes) out += REF_ALPHABET[b % REF_ALPHABET.length];
  return `ECHO-M-${out}`;
};

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// ─────────────────────────────────────────────
// Request validation for POST /api/orders
// Returns clean data or throws ApiError(400). Identity, prices, totals and stock are
// NEVER read from the body.
// ─────────────────────────────────────────────
function parseCheckoutBody(body) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const errors = [];

  if (b.paymentMethod !== undefined && b.paymentMethod !== 'Mock') {
    errors.push("paymentMethod must be 'Mock'.");
  }

  // ── items ──
  const merged = new Map();
  if (!Array.isArray(b.items) || b.items.length === 0) {
    errors.push('items must be a non-empty array.');
  } else if (b.items.length > MAX_LINES) {
    errors.push(`An order can contain at most ${MAX_LINES} lines.`);
  } else {
    b.items.forEach((raw, i) => {
      const line = raw && typeof raw === 'object' ? raw : {};
      const id = line.merchItemId;
      const qty = line.quantity;
      const size = line.size === undefined || line.size === null ? '' : line.size;

      if (!isObjectId(id)) { errors.push(`items[${i}].merchItemId is not a valid id.`); return; }
      if (!Number.isInteger(qty) || qty < 1 || qty > MAX_LINE_QTY) {
        errors.push(`items[${i}].quantity must be a whole number from 1 to ${MAX_LINE_QTY}.`); return;
      }
      if (typeof size !== 'string' || size.trim().length > 20) {
        errors.push(`items[${i}].size is invalid.`); return;
      }
      const key = `${id}|${size.trim()}`;
      const prev = merged.get(key);
      merged.set(key, { merchItemId: id, size: size.trim(), quantity: (prev ? prev.quantity : 0) + qty });
    });
    for (const m of merged.values()) {
      if (m.quantity > MAX_LINE_QTY) errors.push(`You can order at most ${MAX_LINE_QTY} of the same item and size.`);
    }
  }

  // ── shipping address ──
  const a = b.shippingAddress && typeof b.shippingAddress === 'object' ? b.shippingAddress : {};
  const shippingAddress = {
    name: str(a.name), line1: str(a.line1), city: str(a.city), country: str(a.country), phone: str(a.phone)
  };
  const limits = { name: 100, line1: 200, city: 100, country: 100 };
  Object.entries(limits).forEach(([k, max]) => {
    if (!shippingAddress[k]) errors.push(`shippingAddress.${k} is required.`);
    else if (shippingAddress[k].length > max) errors.push(`shippingAddress.${k} must be ${max} characters or fewer.`);
  });
  if (!shippingAddress.phone) errors.push('shippingAddress.phone is required.');
  else if (!/^[0-9+()\-\s]{7,20}$/.test(shippingAddress.phone) || (shippingAddress.phone.match(/\d/g) || []).length < 7) {
    errors.push('shippingAddress.phone must be a valid phone number (7-20 digits/characters).');
  }

  // ── idempotency key (optional) ──
  let clientRequestId;
  if (b.clientRequestId !== undefined && b.clientRequestId !== null && b.clientRequestId !== '') {
    if (typeof b.clientRequestId !== 'string' || b.clientRequestId.length > 64 || !/^[\w-]+$/.test(b.clientRequestId)) {
      errors.push('clientRequestId is invalid.');
    } else {
      clientRequestId = b.clientRequestId;
    }
  }

  if (errors.length > 0) throw new ApiError(400, errors.join(' '), errors);
  return { items: [...merged.values()], shippingAddress, clientRequestId };
}

// ─────────────────────────────────────────────
// Simulated payment. There is NO gateway and NO card data anywhere.
// For testing the "payment failed -> everything rolls back" path, start the backend with
//   MERCH_MOCK_PAYMENT_FORCE_FAIL=true
// ─────────────────────────────────────────────
function simulateMockPayment(/* amountCents */) {
  if (process.env.MERCH_MOCK_PAYMENT_FORCE_FAIL === 'true') {
    throw new ApiError(402, 'The simulated payment was declined. No order was placed and your cart is unchanged.');
  }
  return { ok: true };
}

// ─────────────────────────────────────────────
// Create an order. All-or-nothing:
//   user check -> load products -> validate -> conditional stock decrement
//   -> simulated payment -> insert order
// Any failure aborts the transaction, so no stock is lost and no order exists.
// ─────────────────────────────────────────────
async function createOrder({ userId, items, shippingAddress, clientRequestId }) {
  if (!isObjectId(String(userId))) {
    throw new ApiError(401, 'Your session is invalid. Please log in again.');
  }

  // Duplicate submit with the same key: return the order that already exists.
  if (clientRequestId) {
    const existing = await MerchOrder.findOne({ user: userId, clientRequestId }).lean();
    if (existing) return { order: existing, duplicate: true };
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const order = await runInTransaction(async (session) => {
        const user = await User.findById(userId).select('_id').session(session).lean();
        if (!user) throw new ApiError(401, 'Your account no longer exists. Please log in again.');

        const ids = [...new Set(items.map((i) => i.merchItemId))];
        const products = await MerchItem.find({ _id: { $in: ids } }).session(session);
        const byId = new Map(products.map((p) => [String(p._id), p]));

        const qtyByProduct = new Map();
        const lines = [];
        let totalCents = 0;

        for (const line of items) {
          const p = byId.get(line.merchItemId);
          if (!p) throw new ApiError(404, 'One of the items in your cart no longer exists.');
          if (p.active === false) throw new ApiError(409, `"${p.name}" is no longer available.`);

          const hasSizes = Array.isArray(p.sizes) && p.sizes.length > 0;
          if (hasSizes && !line.size) throw new ApiError(400, `Please choose a size for "${p.name}".`);
          if (hasSizes && !p.sizes.includes(line.size)) throw new ApiError(400, `Size "${line.size}" is not available for "${p.name}".`);
          if (!hasSizes && line.size) throw new ApiError(400, `"${p.name}" does not have selectable sizes.`);

          const cents = toCents(p.price);
          totalCents += cents * line.quantity;
          qtyByProduct.set(String(p._id), (qtyByProduct.get(String(p._id)) || 0) + line.quantity);
          lines.push({
            merchItem: p._id,
            name: p.name,
            unitPrice: fromCents(cents),
            quantity: line.quantity,
            size: line.size,
            imageUrl: p.imageUrl || ''
          });
        }

        // Conditional decrement: only succeeds while enough stock remains, so two
        // concurrent buyers can never push stock below zero.
        for (const [pid, qty] of qtyByProduct) {
          const p = byId.get(pid);
          const r = await MerchItem.updateOne(
            { _id: pid, active: { $ne: false }, stock: { $gte: qty } },
            { $inc: { stock: -qty } },
            { session }
          );
          if (r.modifiedCount !== 1) {
            throw new ApiError(
              409,
              p.stock > 0
                ? `Not enough stock for "${p.name}". Only ${p.stock} left.`
                : `"${p.name}" is sold out.`
            );
          }
        }

        simulateMockPayment(totalCents);

        const [created] = await MerchOrder.create([{
          orderRef: generateOrderRef(),
          user: userId,
          items: lines,
          total: fromCents(totalCents),
          status: 'Placed',
          paymentMethod: 'Mock',
          paymentStatus: 'Simulated Paid',
          shippingAddress,
          ...(clientRequestId ? { clientRequestId } : {})
        }], { session });

        return created.toObject();
      });
      return { order, duplicate: false };
    } catch (err) {
      if (isDuplicateKeyError(err, 'orderRef')) continue; // astronomically rare: new reference, retry
      if (clientRequestId && isDuplicateKeyError(err, 'clientRequestId')) {
        const existing = await MerchOrder.findOne({ user: userId, clientRequestId }).lean();
        if (existing) return { order: existing, duplicate: true };
      }
      throw err;
    }
  }
  throw new ApiError(500, 'Could not allocate an order reference. Please try again.');
}

// ─────────────────────────────────────────────
// Cancel a Placed order and give the stock back EXACTLY once.
// The status flip is a conditional update (status must still be "Placed"), so a second
// or concurrent cancel matches nothing and never restores stock again.
// actor: 'customer' (must own the order) or 'manager'.
// ─────────────────────────────────────────────
async function cancelOrder({ orderId, actor, userId }) {
  return runInTransaction(async (session) => {
    const filter = { _id: orderId, status: 'Placed' };
    if (actor === 'customer') filter.user = userId;

    const order = await MerchOrder.findOneAndUpdate(
      filter,
      { $set: { status: 'Cancelled', paymentStatus: 'Simulated Refund', cancelledAt: new Date(), cancelledBy: actor } },
      { returnDocument: 'after', session }
    );

    if (!order) {
      const existing = await MerchOrder.findById(orderId).select('user status').session(session).lean();
      if (!existing) throw new ApiError(404, 'Order not found.');
      if (actor === 'customer' && String(existing.user) !== String(userId)) {
        throw new ApiError(403, 'You can only cancel your own orders.');
      }
      throw new ApiError(409, `Only orders with status "Placed" can be cancelled (this order is ${existing.status}).`);
    }

    for (const it of order.items) {
      await MerchItem.updateOne({ _id: it.merchItem }, { $inc: { stock: it.quantity } }, { session });
    }
    return order.toObject();
  });
}

// ─────────────────────────────────────────────
// Manager status change: Placed->Shipped, Placed->Cancelled, Shipped->Delivered.
// ─────────────────────────────────────────────
async function changeOrderStatus({ orderId, status }) {
  if (!ORDER_STATUSES.includes(status)) {
    throw new ApiError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}.`);
  }
  if (status === 'Cancelled') return cancelOrder({ orderId, actor: 'manager' });

  const allowedFrom = Object.keys(ORDER_TRANSITIONS).filter((from) => ORDER_TRANSITIONS[from].includes(status));
  const set = { status };
  if (status === 'Shipped') set.shippedAt = new Date();
  if (status === 'Delivered') set.deliveredAt = new Date();

  const updated = await MerchOrder.findOneAndUpdate(
    { _id: orderId, status: { $in: allowedFrom } },
    { $set: set },
    { returnDocument: 'after' }
  ).lean();

  if (!updated) {
    const current = await MerchOrder.findById(orderId).select('status').lean();
    if (!current) throw new ApiError(404, 'Order not found.');
    throw new ApiError(409, `An order cannot move from ${current.status} to ${status}.`);
  }
  return updated;
}

module.exports = { parseCheckoutBody, createOrder, cancelOrder, changeOrderStatus, generateOrderRef };