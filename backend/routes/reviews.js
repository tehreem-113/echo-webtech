const jwt = require('jsonwebtoken');
const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const AiInsight = require('../models/AiInsight');
const { classifyReview } = require('../services/aiService');

// GET /api/reviews/tour/:tourId
// POST /api/reviews
router.post('/', async (req, res) => {
  try {
    const { tour, artist, authorName, rating, comment } = req.body;

    // Identity comes ONLY from the verified token. A "user" field in the body is ignored.
    let userId = null;
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      try {
        userId = jwt.verify(header.slice(7), process.env.JWT_SECRET).id;
      } catch {
        userId = null; // invalid or expired token: save as an anonymous review
      }
    }

    const analysis = await classifyReview(comment, rating);

    const review = await Review.create({
      tour, artist, authorName, rating, comment,
      user: userId,
      sentiment: analysis.sentiment,
      aiTags: analysis.tags || [],
      moderationFlag: Boolean(analysis.moderationFlag)
    });

    // Invalidate cached summary so next AI pulse reflects this review
    await AiInsight.deleteOne({ entityType: 'tour', entityId: String(tour), insightType: 'review_pulse' });
    res.status(201).json(review);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});
router.get('/tour/:tourId', async (req, res) => {
  try {
    const { tourId } = req.params;

    const reviews = await Review.find({
      tour: tourId
    }).sort({ createdAt: -1 });

    const pulse = await AiInsight.findOne({
      entityType: 'tour',
      entityId: String(tourId),
      insightType: 'review_pulse'
    });

    res.json({ reviews, pulse });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
module.exports = router;