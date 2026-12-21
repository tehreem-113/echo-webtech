const express = require('express');
const router = express.Router();

const MerchItem = require('../models/MerchItem');
const MerchOrder = require('../models/MerchOrder');
const Artist = require('../models/Artist');
const Tour = require('../models/Tour');
const { requireAuth, requireManager } = require('../middleware/auth');
const {
  ApiError, isObjectId, escapeRegex, queryString, normalizeMerch, runInTransaction, sendError
} = require('../utils/merchUtils');

// Explicit guards for every route in this file (does not rely on /api/admin's router).
router.use(requireAuth, requireManager);

const CATEGORIES = MerchItem.schema.path('category').enumValues;
const MAX_SIZES = 20;
const MAX_STOCK = 1000000;

// ─────────────────────────────────────────────
// Body validation. ONLY these keys are ever read from the request:
//   name, artist, tour, category, price, stock, sizes, description, imageUrl, active
// plus the helper flag aiDescription (see below). _id, createdAt, updatedAt and
// aiGenerated can never be set directly by a client.
// partial=true (PATCH) validates only the keys that were sent.
// ─────────────────────────────────────────────
function parseMerchBody(body, { partial }) {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
  const errors = [];
  const data = {};

  if (!partial || has('name')) {
    const name = typeof b.name === 'string' ? b.name.trim() : '';
    if (!name) errors.push('name is required.');
    else if (name.length > 120) errors.push('name must be 120 characters or fewer.');
    else data.name = name;
  }

  if (has('category')) {
    if (!CATEGORIES.includes(b.category)) errors.push(`category must be one of: ${CATEGORIES.join(', ')}.`);
    else data.category = b.category;
  }

  if (!partial || has('price')) {
    const raw = b.price;
    const price = typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN;
    if (!Number.isFinite(price)) errors.push('price must be a number.');
    else if (price < 0) errors.push('price cannot be negative.');
    else if (price > 100000) errors.push('price cannot exceed 100,000.');
    else if (Math.abs(price * 100 - Math.round(price * 100)) > 1e-6) errors.push('price can have at most two decimal places.');
    else data.price = Math.round(price * 100) / 100;
  }

  if (has('stock')) {
    const raw = b.stock;
    const stock = typeof raw === 'number' || (typeof raw === 'string' && raw.trim() !== '') ? Number(raw) : NaN;
    if (!Number.isInteger(stock) || stock < 0) errors.push('stock must be a whole number of 0 or more.');
    else if (stock > MAX_STOCK) errors.push(`stock cannot exceed ${MAX_STOCK}.`);
    else data.stock = stock;
  }

  if (has('description')) {
    if (b.description !== null && typeof b.description !== 'string') errors.push('description must be text.');
    else {
      const d = (b.description || '').trim();
      if (d.length > 1000) errors.push('description must be 1000 characters or fewer.');
      else data.description = d;
    }
  }

  if (has('imageUrl')) {
    if (b.imageUrl !== null && typeof b.imageUrl !== 'string') errors.push('imageUrl must be text.');
    else {
      const u = (b.imageUrl || '').trim();
      let ok = u === '';
      if (!ok && u.length <= 500) {
        try { const p = new URL(u); ok = p.protocol === 'http:' || p.protocol === 'https:'; } catch { ok = false; }
      }
      if (u.length > 500) errors.push('imageUrl must be 500 characters or fewer.');
      else if (!ok) errors.push('imageUrl must be empty or a valid http(s) URL.');
      else data.imageUrl = u;
    }
  }

  if (has('sizes')) {
    const raw = Array.isArray(b.sizes) ? b.sizes : typeof b.sizes === 'string' ? b.sizes.split(',') : null;
    if (raw === null || raw.some((s) => typeof s !== 'string')) errors.push('sizes must be an array of strings.');
    else {
      const seen = new Set();
      const sizes = [];
      raw.map((s) => s.trim()).filter(Boolean).forEach((s) => {
        const key = s.toLowerCase();
        if (!seen.has(key)) { seen.add(key); sizes.push(s); }
      });
      if (sizes.length > MAX_SIZES) errors.push(`A maximum of ${MAX_SIZES} sizes is allowed.`);
      else if (sizes.some((s) => s.length > 20)) errors.push('Each size must be 20 characters or fewer.');
      else data.sizes = sizes;
    }
  }

  if (has('active')) {
    if (typeof b.active !== 'boolean') errors.push('active must be true or false.');
    else data.active = b.active;
  }

  ['artist', 'tour'].forEach((k) => {
    if (!has(k)) return;
    const v = b[k];
    if (v === null || v === '') data[k] = null;
    else if (!isObjectId(v)) errors.push(`${k} must be a valid id or empty.`);
    else data[k] = v;
  });

  return { data, errors, aiDescription: b.aiDescription === true };
}

// Confirms that a supplied artist / tour id really exists.
async function checkReferences(data, errors) {
  if (data.artist && !(await Artist.exists({ _id: data.artist }))) errors.push('The selected artist does not exist.');
  if (data.tour && !(await Tour.exists({ _id: data.tour }))) errors.push('The selected tour does not exist.');
}

const POPULATE_FIELDS = [['artist', 'name type'], ['tour', 'title year']];
const withRefs = (q) => POPULATE_FIELDS.reduce((acc, [p, s]) => acc.populate(p, s), q);

// ─────────────────────────────────────────────
// GET /api/admin/merch   (active AND inactive)
// Query: q, category, status=active|inactive|all (default all)
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const filter = {};
    const q = queryString(req.query.q).slice(0, 100);
    const category = queryString(req.query.category);
    const status = queryString(req.query.status) || 'all';

    if (category) {
      if (!CATEGORIES.includes(category)) throw new ApiError(400, `category must be one of: ${CATEGORIES.join(', ')}.`);
      filter.category = category;
    }
    if (!['active', 'inactive', 'all'].includes(status)) throw new ApiError(400, "status must be 'active', 'inactive' or 'all'.");
    if (status === 'active') filter.active = { $ne: false };
    if (status === 'inactive') filter.active = false;
    if (q) filter.name = new RegExp(escapeRegex(q), 'i');

    const items = await withRefs(MerchItem.find(filter)).sort({ createdAt: -1, _id: -1 }).limit(500).lean();
    res.status(200).json({ success: true, count: items.length, data: items.map(normalizeMerch) });
  } catch (error) {
    sendError(res, error, 'GET /api/admin/merch');
  }
});

// ─────────────────────────────────────────────
// POST /api/admin/merch
// aiDescription:true (optional) = the description came from the AI draft endpoint,
// which sets aiGenerated=true. Clients cannot set aiGenerated any other way.
// ─────────────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { data, errors, aiDescription } = parseMerchBody(req.body, { partial: false });
    if (errors.length === 0) await checkReferences(data, errors);
    if (errors.length > 0) throw new ApiError(400, errors.join(' '), errors);

    data.aiGenerated = aiDescription && !!data.description;
    const created = await MerchItem.create(data);
    const item = await withRefs(MerchItem.findById(created._id)).lean();

    res.status(201).json({ success: true, message: 'Merchandise item created.', data: normalizeMerch(item) });
  } catch (error) {
    sendError(res, error, 'POST /api/admin/merch');
  }
});

// ─────────────────────────────────────────────
// PATCH /api/admin/merch/:id   (only the sent fields change)
// aiGenerated is recomputed ONLY when the description text actually changes.
// ─────────────────────────────────────────────
router.patch('/:id', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid merchandise id format.');

    const { data, errors, aiDescription } = parseMerchBody(req.body, { partial: true });
    if (Object.keys(data).length === 0 && errors.length === 0) errors.push('No updatable fields were provided.');
    if (errors.length === 0) await checkReferences(data, errors);
    if (errors.length > 0) throw new ApiError(400, errors.join(' '), errors);

    const existing = await MerchItem.findById(req.params.id).select('description').lean();
    if (!existing) throw new ApiError(404, 'Merchandise item not found.');

    if (data.description !== undefined && data.description !== (existing.description || '')) {
      data.aiGenerated = aiDescription && data.description.length > 0;
    }

    const updated = await withRefs(
      MerchItem.findByIdAndUpdate(req.params.id, { $set: data }, { returnDocument: 'after', runValidators: true })
    ).lean();
    if (!updated) throw new ApiError(404, 'Merchandise item not found.');

    res.status(200).json({ success: true, message: 'Merchandise item updated.', data: normalizeMerch(updated) });
  } catch (error) {
    sendError(res, error, 'PATCH /api/admin/merch/:id');
  }
});

// ─────────────────────────────────────────────
// DELETE /api/admin/merch/:id
// Blocked (409) when the product appears in any order. Deactivate it instead.
// The check and the delete share one transaction, so a checkout racing with the delete
// conflicts on the product document and one of them is safely retried/failed.
// ─────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid merchandise id format.');

    await runInTransaction(async (session) => {
      const item = await MerchItem.findById(req.params.id).select('_id').session(session).lean();
      if (!item) throw new ApiError(404, 'Merchandise item not found.');

      const ordered = await MerchOrder.exists({ 'items.merchItem': item._id }).session(session);
      if (ordered) {
        throw new ApiError(409, 'This item has order history and cannot be deleted. Deactivate it instead.');
      }
      await MerchItem.deleteOne({ _id: item._id }, { session });
    });

    res.status(200).json({ success: true, message: 'Merchandise item deleted.' });
  } catch (error) {
    sendError(res, error, 'DELETE /api/admin/merch/:id');
  }
});

module.exports = router;