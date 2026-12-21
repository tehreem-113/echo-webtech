const express = require('express');
const router = express.Router();

const MerchOrder = require('../models/MerchOrder');
const { requireAuth } = require('../middleware/auth');
const { parseCheckoutBody, createOrder, cancelOrder } = require('../services/merchOrderService');
const {
  ApiError, ORDER_STATUSES, isObjectId, queryString, parsePaging, sendError
} = require('../utils/merchUtils');

// Every order endpoint needs a logged-in user. Identity ALWAYS comes from req.user.id.
router.use(requireAuth);

// ─────────────────────────────────────────────
// POST /api/orders   (checkout, mock payment)
// ─────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const input = parseCheckoutBody(req.body);
    const { order, duplicate } = await createOrder({ userId: req.user.id, ...input });

    res.status(duplicate ? 200 : 201).json({
      success: true,
      message: duplicate
        ? 'This order was already placed.'
        : `Order ${order.orderRef} placed. Payment was simulated - no money was charged.`,
      data: order
    });
  } catch (error) {
    sendError(res, error, 'POST /api/orders');
  }
});

// ─────────────────────────────────────────────
// GET /api/orders/mine   (must be declared BEFORE /:id)
// Query: status, page, limit. Newest first. Only the caller's own orders.
// ─────────────────────────────────────────────
router.get('/mine', async (req, res) => {
  try {
    const filter = { user: req.user.id };
    const status = queryString(req.query.status);
    if (status) {
      if (!ORDER_STATUSES.includes(status)) throw new ApiError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}.`);
      filter.status = status;
    }
    const { page, limit, skip } = parsePaging(req.query, { defaultLimit: 20, maxLimit: 50 });

    const [orders, total] = await Promise.all([
      MerchOrder.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      MerchOrder.countDocuments(filter)
    ]);

    res.status(200).json({
      success: true, count: orders.length, total, page,
      pages: Math.max(1, Math.ceil(total / limit)), data: orders
    });
  } catch (error) {
    sendError(res, error, 'GET /api/orders/mine');
  }
});

// ─────────────────────────────────────────────
// GET /api/orders/:id   (owner or manager)
// ─────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid order id format.');

    const order = await MerchOrder.findById(req.params.id).lean();
    if (!order) throw new ApiError(404, 'Order not found.');

    const isOwner = String(order.user) === String(req.user.id);
    if (!isOwner && req.user.role !== 'manager') throw new ApiError(403, 'You do not have access to this order.');

    res.status(200).json({ success: true, data: order });
  } catch (error) {
    sendError(res, error, 'GET /api/orders/:id');
  }
});

// ─────────────────────────────────────────────
// POST /api/orders/:id/cancel   (owner, status Placed only; restores stock once)
// ─────────────────────────────────────────────
router.post('/:id/cancel', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid order id format.');
    const order = await cancelOrder({ orderId: req.params.id, actor: 'customer', userId: req.user.id });
    res.status(200).json({ success: true, message: `Order ${order.orderRef} cancelled. Stock restored.`, data: order });
  } catch (error) {
    sendError(res, error, 'POST /api/orders/:id/cancel');
  }
});

module.exports = router;