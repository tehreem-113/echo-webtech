const express = require('express');
const router = express.Router();

const MerchItem = require('../models/MerchItem');
const Artist = require('../models/Artist');
const {
  ApiError, isObjectId, escapeRegex, queryString, parsePaging, normalizeMerch, sendError
} = require('../utils/merchUtils');

const CATEGORIES = MerchItem.schema.path('category').enumValues;
const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  price_asc: { price: 1, _id: 1 },
  price_desc: { price: -1, _id: 1 },
  name: { name: 1, _id: 1 }
};
const MAX_IDS = 50;

// ─────────────────────────────────────────────
// GET /api/merch   (public, active products only)
// Query: category, artist (id), q, inStock=true, sort, page, limit, ids=a,b,c
// ids is used by the cart to refresh price/stock; it ignores paging.
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { category, artist, q, inStock, sort, ids } = {
      category: queryString(req.query.category),
      artist: queryString(req.query.artist),
      q: queryString(req.query.q).slice(0, 100),
      inStock: queryString(req.query.inStock),
      sort: queryString(req.query.sort) || 'newest',
      ids: queryString(req.query.ids)
    };

    // IMPORTANT: { active: { $ne: false } } so older documents without the field stay visible.
    const filter = { active: { $ne: false } };

    if (category) {
      if (!CATEGORIES.includes(category)) throw new ApiError(400, `category must be one of: ${CATEGORIES.join(', ')}.`);
      filter.category = category;
    }
    if (artist) {
      if (!isObjectId(artist)) throw new ApiError(400, 'Invalid artist id format.');
      filter.artist = artist;
    }
    if (inStock === 'true' || inStock === '1') filter.stock = { $gt: 0 };
    if (!SORTS[sort]) throw new ApiError(400, `sort must be one of: ${Object.keys(SORTS).join(', ')}.`);

    let idList = null;
    if (ids) {
      idList = [...new Set(ids.split(',').map((s) => s.trim()).filter(Boolean))];
      if (idList.length > MAX_IDS) throw new ApiError(400, `ids can contain at most ${MAX_IDS} values.`);
      if (!idList.every(isObjectId)) throw new ApiError(400, 'ids contains an invalid id.');
      filter._id = { $in: idList };
    }

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const artistHits = await Artist.find({ name: rx }).select('_id').limit(50).lean();
      filter.$or = [{ name: rx }, { description: rx }, { artist: { $in: artistHits.map((a) => a._id) } }];
    }

    const { page, limit, skip } = idList ? { page: 1, limit: MAX_IDS, skip: 0 } : parsePaging(req.query, { defaultLimit: 24, maxLimit: 60 });

    const [items, total] = await Promise.all([
      MerchItem.find(filter)
        .populate('artist', 'name type')
        .populate('tour', 'title year')
        .sort(SORTS[sort]).skip(skip).limit(limit).lean(),
      MerchItem.countDocuments(filter)
    ]);

    res.status(200).json({
      success: true,
      count: items.length,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      data: items.map(normalizeMerch)
    });
  } catch (error) {
    sendError(res, error, 'GET /api/merch');
  }
});

// ─────────────────────────────────────────────
// GET /api/merch/:id   (public, active products only)
// ─────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    if (!isObjectId(req.params.id)) throw new ApiError(400, 'Invalid merchandise id format.');

    const item = await MerchItem.findOne({ _id: req.params.id, active: { $ne: false } })
      .populate('artist', 'name type')
      .populate('tour', 'title year')
      .lean();
    if (!item) throw new ApiError(404, 'Merchandise item not found.');

    res.status(200).json({ success: true, data: normalizeMerch(item) });
  } catch (error) {
    sendError(res, error, 'GET /api/merch/:id');
  }
});

module.exports = router;