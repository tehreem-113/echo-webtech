const mongoose = require('mongoose');

// ── Shared constants ─────────────────────────────────────────────
const ORDER_STATUSES = ['Placed', 'Shipped', 'Delivered', 'Cancelled'];
const PAYMENT_STATUSES = ['Simulated Paid', 'Simulated Refund'];

// Allowed manager transitions. Delivered and Cancelled are final.
const ORDER_TRANSITIONS = {
  Placed: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: []
};

// ── Errors ───────────────────────────────────────────────────────
// Thrown anywhere in the merch code; converted to a JSON response by sendError().
class ApiError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (errors) this.errors = errors;
  }
}

// ── Small helpers ────────────────────────────────────────────────
const isObjectId = (v) => typeof v === 'string' && /^[0-9a-fA-F]{24}$/.test(v);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const queryString = (v) => (typeof v === 'string' ? v.trim() : '');
const toCents = (n) => Math.round(Number(n) * 100);
const fromCents = (c) => c / 100;

const parsePaging = (query, { defaultLimit = 20, maxLimit = 50 } = {}) => {
  const page = Math.max(1, parseInt(queryString(query.page), 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(queryString(query.limit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
};

// ── Per-size stock helpers ───────────────────────────────────────
// Effective per-size stock for a product (plain object or document).
//   - no sizes            -> []
//   - sizeStock saved     -> saved values, ordered like `sizes`
//   - legacy (sizes only) -> the old shared stock split evenly across the sizes
const resolveSizeStock = (item) => {
  const sizes = Array.isArray(item.sizes) ? item.sizes : [];
  if (sizes.length === 0) return [];

  const saved = Array.isArray(item.sizeStock) ? item.sizeStock : [];
  if (saved.length > 0) {
    const bySize = new Map(saved.map((r) => [r.size, r.stock]));
    return sizes.map((size) => ({ size, stock: Math.max(0, Math.floor(Number(bySize.get(size)) || 0)) }));
  }

  const total = Math.max(0, Math.floor(Number(item.stock) || 0));
  const base = Math.floor(total / sizes.length);
  const extra = total % sizes.length;
  return sizes.map((size, i) => ({ size, stock: base + (i < extra ? 1 : 0) }));
};

// True for older products that have sizes but were never given per-size stock.
const needsSizeStockInit = (item) =>
  Array.isArray(item.sizes) && item.sizes.length > 0 &&
  !(Array.isArray(item.sizeStock) && item.sizeStock.length > 0);

const sumSizeStock = (rows) => rows.reduce((sum, r) => sum + r.stock, 0);

// Old documents have no sizes/sizeStock/active fields; give every API consumer a stable shape.
// For sized products `stock` is always the total of the per-size stock.
const normalizeMerch = (item) => {
  const sizes = Array.isArray(item.sizes) ? item.sizes : [];
  const sizeStock = resolveSizeStock({ ...item, sizes });
  return {
    ...item,
    sizes,
    sizeStock,
    stock: sizes.length > 0 ? sumSizeStock(sizeStock) : (Number(item.stock) || 0),
    active: item.active !== false
  };
};

// ── Mongo error classification ───────────────────────────────────
const isDuplicateKeyError = (err, field) =>
  !!err && err.code === 11000 &&
  (!field || (err.keyPattern && err.keyPattern[field]) || String(err.message || '').includes(field));

const isTransactionUnsupported = (err) =>
  !!err && (err.code === 20 || /Transaction numbers are only allowed/i.test(String(err.message || '')));

const isTransientConflict = (err) =>
  !!err && (err.code === 112 ||
    (typeof err.hasErrorLabel === 'function' && err.hasErrorLabel('TransientTransactionError')));

// ── Transaction wrapper ──────────────────────────────────────────
// Runs work(session) inside a MongoDB transaction. Everything is rolled back if
// work() throws. The callback may be re-run by the driver on transient errors, so it
// must only touch the database through the supplied session.
async function runInTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    session.endSession();
  }
}

// ── Uniform error response ───────────────────────────────────────
function sendError(res, err, label) {
  if (err instanceof ApiError) {
    const body = { success: false, message: err.message };
    if (err.errors) body.errors = err.errors;
    return res.status(err.status).json(body);
  }
  if (err && err.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ success: false, message: errors.join(' ') || 'Validation failed.', errors });
  }
  if (err && err.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'One of the supplied values has an invalid format.' });
  }
  if (isTransactionUnsupported(err)) {
    console.error(`${label} – database has no transaction support (replica set required):`, err.message);
    return res.status(503).json({
      success: false,
      message: 'This action needs a database that supports transactions (replica set). Please contact the administrator.'
    });
  }
  if (isTransientConflict(err)) {
    return res.status(409).json({ success: false, message: 'The store was busy. Please try again.' });
  }
  console.error(`${label} error:`, err);
  return res.status(500).json({ success: false, message: 'Unexpected server error. Please try again.' });
}

module.exports = {
  ORDER_STATUSES, PAYMENT_STATUSES, ORDER_TRANSITIONS,
  ApiError, isObjectId, escapeRegex, queryString, toCents, fromCents, parsePaging,
  normalizeMerch, resolveSizeStock, needsSizeStockInit, sumSizeStock,
  isDuplicateKeyError, isTransactionUnsupported, runInTransaction, sendError
};