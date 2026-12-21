const express = require('express');
const router = express.Router();

const MerchOrder = require('../models/MerchOrder');
const { requireAuth, requireManager } = require('../middleware/auth');
const { changeOrderStatus } = require('../services/merchOrderService');
const {
  ApiError, ORDER_STATUSES, ORDER_TRANSITIONS, isObjectId, escapeRegex, queryString, parsePaging, sendError
} = require('../utils/merchUtils');

// Explicit guards for every route in this file.
router.use(requireAuth, requireManager);

const withCustomer = (q) => q.populate('user', 'username email');

// ─────────────────────────────────────────────
// GET /api/admin/orders
// Query: status, q (order reference), page, limit
// `user` is populated as { _id, username, email } here (a plain id on /api/orders).
// `counts` = number of orders per status across ALL orders (for tab badges).
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const filter = {};
    const status = queryString(req.query.status);
    const q = queryString(req.query.q).slice(0, 40);

    if (status) {
      if (!ORDER_STATUSES.includes(status)) throw new ApiError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}.`);
      filter.status = status;
    }
    if (q) filter.orderRef = new RegExp(escapeRegex(q), 'i');

    const { page, limit, skip } = parsePaging(req.query, { defaultLimit: 25, maxLimit: 100 });

    const [orders, total, grouped] = await Promise.all([
      withCustomer(MerchOrder.find(filter)).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
      MerchOrder.countDocuments(filter),
      MerchOrder.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }])
    ]);

    const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
    grouped.forEach((g) => { if (g._id in counts) counts[g._id] = g.n; });

    res.status(200).json({
      success: true, count: orders.length, total, page,
      pages: Math.max(1, Math.ceil(total / limit)), counts, data: orders
    });
  } catch (error) {
    sendError(res, error, 'GET /api/admin/orders');
  }
});

// ─────────────────────────────────────────────
// GET /api/admin/orders/:id
// ─────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid order id format.');
    const order = await withCustomer(MerchOrder.findById(req.params.id)).lean();
    if (!order) throw new ApiError(404, 'Order not found.');
    res.status(200).json({ success: true, data: order });
  } catch (error) {
    sendError(res, error, 'GET /api/admin/orders/:id');
  }
});

// ─────────────────────────────────────────────
// PATCH /api/admin/orders/:id/status     Body: { status }
// Placed->Shipped, Placed->Cancelled (restores stock once), Shipped->Delivered.
// Delivered and Cancelled are final.
// ─────────────────────────────────────────────
router.patch('/:id/status', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid order id format.');
    const status = req.body && typeof req.body === 'object' ? req.body.status : undefined;
    if (typeof status !== 'string') throw new ApiError(400, `status must be one of: ${ORDER_STATUSES.join(', ')}.`);

    await changeOrderStatus({ orderId: req.params.id, status });
    const order = await withCustomer(MerchOrder.findById(req.params.id)).lean();

    res.status(200).json({
      success: true,
      message: `Order ${order.orderRef} is now ${order.status}.`,
      data: order,
      allowedNext: ORDER_TRANSITIONS[order.status] || []
    });
  } catch (error) {
    sendError(res, error, 'PATCH /api/admin/orders/:id/status');
  }
});

module.exports = router;