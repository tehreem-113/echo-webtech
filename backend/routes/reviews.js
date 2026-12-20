const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const AiInsight = require('../models/AiInsight');
const { classifyReview } = require('../services/aiService');

// GET /api/reviews/tour/:tourId
router.get('/tour/:tourId', async (req, res) => {
  try {
    const reviews = await Review.find({ tour: req.params.tourId }).sort({ createdAt: -1 });
    const pulse = await AiInsight.findOne({
      entityType: 'tour', entityId: req.params.tourId, insightType: 'review_pulse'
    });
    res.json({ reviews, pulse });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/reviews
router.post('/', async (req, res) => {
  try {
    const { tour, artist, authorName, rating, comment, user } = req.body;
    const analysis = await classifyReview(comment, rating);

    const review = await Review.create({
      tour, artist, authorName, rating, comment, user: user || null,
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

// DELETE /api/reviews/:id
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Review.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Review not found' });
    await AiInsight.deleteOne({ entityType: 'tour', entityId: String(deleted.tour), insightType: 'review_pulse' });
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;