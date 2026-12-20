const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();

const Artist = require('../models/Artist');
const Tour = require('../models/Tour');

// ─────────────────────────────────────────────
// Local manager gate (same contract as routes/admin.js).
// Applied ONLY to write routes so that GET stays public.
// TODO: replace with the shared authenticate/requireRole middleware once
// Tehreem's auth module lands. The role must then come from a verified token.
// ─────────────────────────────────────────────
const requireManager = (req, res, next) => {
  const role = req.headers['x-user-role'];
  if (!role) {
    return res.status(401).json({
      success: false,
      message: 'Unauthorized: No role header provided. Please log in.'
    });
  }
  if (role !== 'manager') {
    return res.status(403).json({
      success: false,
      message: `Forbidden: This endpoint requires manager privileges. Received role: '${role}'.`
    });
  }
  next();
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ARTIST_TYPES = ['group', 'soloist'];
const MAX_MEMBERS = 30;

// ─────────────────────────────────────────────
// GET /api/artists?q=&type=
// Lists artists (sorted by name). Optional filters:
//   q    – case-insensitive match on name or agency
//   type – 'group' | 'soloist'
// Each artist also carries tourCount (number of tours in the Tour collection).
// ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { q, type } = req.query;
    const filter = {};

    if (typeof type === 'string' && type.trim() !== '') {
      if (!ARTIST_TYPES.includes(type)) {
        return res.status(400).json({ success: false, message: "type must be 'group' or 'soloist'." });
      }
      filter.type = type;
    }

    if (typeof q === 'string' && q.trim() !== '') {
      const rx = new RegExp(escapeRegex(q.trim().slice(0, 100)), 'i');
      filter.$or = [{ name: rx }, { agency: rx }];
    }

    const [artists, counts] = await Promise.all([
      Artist.find(filter).sort({ name: 1 }).lean(),
      Tour.aggregate([{ $group: { _id: '$artist', tourCount: { $sum: 1 } } }])
    ]);

    const countMap = new Map(counts.map((c) => [String(c._id), c.tourCount]));
    const data = artists.map((a) => ({ ...a, tourCount: countMap.get(String(a._id)) || 0 }));

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    console.error('GET /api/artists error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching artists.' });
  }
});

// ─────────────────────────────────────────────
// GET /api/artists/:id
// One artist plus all of their tours (with venues populated).
// ─────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid artist id format.' });
    }

    const artist = await Artist.findById(req.params.id).lean();
    if (!artist) {
      return res.status(404).json({ success: false, message: 'Artist not found.' });
    }

    const tours = await Tour.find({ artist: artist._id })
      .populate('concerts.venue', 'name city country capacity location')
      .sort({ year: -1 })
      .lean();

    res.status(200).json({ success: true, data: { ...artist, tourCount: tours.length, tours } });
  } catch (error) {
    console.error('GET /api/artists/:id error:', error);
    res.status(500).json({ success: false, message: 'Server error fetching artist.' });
  }
});

// ─────────────────────────────────────────────
// POST /api/artists   (manager only)
// Body: { name, type, agency, debutYear?, members?, description? }
// ─────────────────────────────────────────────
router.post('/', requireManager, async (req, res) => {
  try {
    const body = req.body || {};
    const errors = [];

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const agency = typeof body.agency === 'string' ? body.agency.trim() : '';
    const type = body.type;
    const description = typeof body.description === 'string' ? body.description.trim() : '';

    if (!name) errors.push('name is required.');
    else if (name.length > 100) errors.push('name must be 100 characters or fewer.');

    if (!ARTIST_TYPES.includes(type)) errors.push("type must be 'group' or 'soloist'.");

    if (!agency) errors.push('agency is required.');
    else if (agency.length > 100) errors.push('agency must be 100 characters or fewer.');

    let debutYear;
    if (body.debutYear !== undefined && body.debutYear !== null && body.debutYear !== '') {
      debutYear = Number(body.debutYear);
      const maxYear = new Date().getFullYear() + 1;
      if (!Number.isInteger(debutYear) || debutYear < 1900 || debutYear > maxYear) {
        errors.push(`debutYear must be a whole year between 1900 and ${maxYear}.`);
      }
    }

    if (description.length > 1000) errors.push('description must be 1000 characters or fewer.');

    // members: accept an array of strings or a comma-separated string
    let members = [];
    if (body.members !== undefined && body.members !== null && body.members !== '') {
      const raw = Array.isArray(body.members)
        ? body.members
        : typeof body.members === 'string'
          ? body.members.split(',')
          : null;

      if (raw === null || raw.some((m) => typeof m !== 'string')) {
        errors.push('members must be an array of strings.');
      } else {
        const seen = new Set();
        raw.map((m) => m.trim()).filter(Boolean).forEach((m) => {
          const key = m.toLowerCase();
          if (!seen.has(key)) { seen.add(key); members.push(m); }
        });
        if (members.length > MAX_MEMBERS) errors.push(`A maximum of ${MAX_MEMBERS} members is allowed.`);
        if (members.some((m) => m.length > 60)) errors.push('Each member name must be 60 characters or fewer.');
      }
    }

    if (type === 'group' && errors.length === 0 && members.length === 0) {
      errors.push('A group needs at least one member.');
    }
    if (type === 'soloist' && members.length > 0) {
      errors.push('A soloist cannot have members.');
    }

    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: errors.join(' '), errors });
    }

    // Case-insensitive duplicate check (the schema's unique index is case-sensitive)
    const duplicate = await Artist.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') }).lean();
    if (duplicate) {
      return res.status(409).json({ success: false, message: `An artist named "${duplicate.name}" already exists.` });
    }

    const doc = { name, type, agency, members };
    if (debutYear !== undefined) doc.debutYear = debutYear;
    if (description) doc.description = description;

    const artist = await Artist.create(doc);

    res.status(201).json({
      success: true,
      message: 'Artist created successfully!',
      data: { ...artist.toObject(), tourCount: 0 }
    });
  } catch (error) {
    console.error('POST /api/artists error:', error);
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'An artist with that name already exists.' });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    res.status(500).json({ success: false, message: 'Server error creating artist.' });
  }
});

module.exports = router;
