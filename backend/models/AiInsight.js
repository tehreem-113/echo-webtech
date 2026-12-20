const mongoose = require('mongoose');

const AiInsightSchema = new mongoose.Schema({
  entityType: { type: String, enum: ['tour', 'artist', 'merch', 'dashboard', 'profile'], required: true },
  entityId: { type: String, required: true }, // ObjectId string or 'global'
  insightType: { type: String, enum: ['review_pulse', 'analytics_brief', 'catalog_draft', 'user_digest'], required: true },
  summary: { type: String, required: true },
  highlights: [{ type: String }],
  caveats: [{ type: String }],
  sourceCount: { type: Number, default: 0 }, // e.g., review count when generated
  modelUsed: { type: String, default: 'fallback' }
}, { timestamps: true });

AiInsightSchema.index({ entityType: 1, entityId: 1, insightType: 1 }, { unique: true });
module.exports = mongoose.model('AiInsight', AiInsightSchema);