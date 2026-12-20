const express = require('express');
const router = express.Router();
const Review = require('../models/Review');
const AiInsight = require('../models/AiInsight');
const AiChatLog = require('../models/AiChatLog');
const { generateText } = require('../services/aiService');
const { buildSiteContext } = require('../services/aiContextBuilder');

// 1. POST /api/ai/concierge — Grounded across the whole website
router.post('/concierge', async (req, res) => {
  try {
    const { message, sessionId = 'guest', role = 'fan', routeContext = 'Home', userId = null } = req.body;
    const context = await buildSiteContext({ query: message, routeContext, role });

    const aiRes = await generateText({
      systemInstruction: `You are ECHO AI, the assistant for ECHO K-Pop World Tour Management. Answer strictly using the provided JSON database context. If a ticket count, price, or item is not in the context, say you do not have that record. Keep answers under 4 concise sentences.`,
      prompt: `DB_CONTEXT:\n${context}\n\nUSER_MESSAGE: ${message}`
    });

    const reply = aiRes.ok ? aiRes.text : 'ECHO AI is temporarily unavailable. Please check the Ticket Office or Tour tabs directly.';
    await AiChatLog.findOneAndUpdate(
      { sessionId },
      {
        $setOnInsert: { userId, role, routeContext },
        $push: { messages: { $each: [{ sender: 'user', text: message }, { sender: 'assistant', text: reply }] } }
      },
      { upsert: true, new: true }
    );

    res.json({ reply, cached: false, model: aiRes.model });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. POST /api/ai/reviews/analyze — Generate & cache Tour Review Pulse
router.post('/reviews/analyze', async (req, res) => {
  try {
    const { tourId, force = false } = req.body;
    const reviews = await Review.find({ tour: tourId }).lean();
    if (!reviews.length) return res.json({ insight: null, message: 'No reviews yet.' });

    const existing = await AiInsight.findOne({ entityType: 'tour', entityId: tourId, insightType: 'review_pulse' });
    if (existing && !force && existing.sourceCount === reviews.length) {
      return res.json({ insight: existing, cached: true });
    }

    const avg = (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length).toFixed(1);
    const aiRes = await generateText({
      systemInstruction: 'Summarize these concert reviews in strict JSON: {"summary":"2 sentences max","highlights":["..."],"caveats":["..."]}.',
      prompt: JSON.stringify(reviews.map(r => ({ rating: r.rating, comment: r.comment }))),
      jsonMode: true
    });

    let parsed = { summary: `Average rating ${avg}/5 across ${reviews.length} reviews.`, highlights: [], caveats: [] };
    if (aiRes.ok) { try { parsed = JSON.parse(aiRes.text); } catch {} }

    const saved = await AiInsight.findOneAndUpdate(
      { entityType: 'tour', entityId: tourId, insightType: 'review_pulse' },
      { ...parsed, sourceCount: reviews.length, modelUsed: aiRes.model },
      { upsert: true, new: true }
    );
    res.json({ insight: saved, cached: false });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. POST /api/ai/catalog/draft — Admin description generator
router.post('/catalog/draft', async (req, res) => {
  try {
    const { type = 'merch', name, artist = '', category = '' } = req.body;
    const aiRes = await generateText({
      systemInstruction: 'Write concise, punchy, dark-luxury K-pop marketing copy (2-3 sentences max).',
      prompt: `Draft a ${type} description for "${name}" ${artist ? `by ${artist}` : ''} ${category ? `(category: ${category})` : ''}.`
    });
    res.json({
      draft: aiRes.ok ? aiRes.text : `${name}${artist ? ` — Official ${artist} edition.` : ''}`,
      model: aiRes.model
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4. GET /api/ai/analytics/brief — Executive summary for Manager Insights
router.get('/analytics/brief', async (req, res) => {
  try {
    const context = await buildSiteContext({ routeContext: 'Manager Insights', role: 'admin' });
    const aiRes = await generateText({
      systemInstruction: 'Write a 3-bullet operational brief for the agency manager covering ticket availability, catalog status, and fan sentiment.',
      prompt: `METRICS_CONTEXT:\n${context}`
    });
    const brief = aiRes.ok ? aiRes.text : 'Live AI brief unavailable; review dashboard cards for current metrics.';
    const saved = await AiInsight.findOneAndUpdate(
      { entityType: 'dashboard', entityId: 'global', insightType: 'analytics_brief' },
      { summary: brief, modelUsed: aiRes.model },
      { upsert: true, new: true }
    );
    res.json({ brief: saved });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;