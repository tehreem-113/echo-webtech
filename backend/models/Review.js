const mongoose = require('mongoose');

const ReviewSchema = new mongoose.Schema({
  tour: { type: mongoose.Schema.Types.ObjectId, ref: 'Tour', required: true, index: true },
  artist: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  authorName: { type: String, required: true, trim: true, maxlength: 80 },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 1000 },
  // AI-enriched fields (safe defaults if AI is offline)
  sentiment: { type: String, enum: ['Positive', 'Mixed', 'Negative', 'Unanalyzed'], default: 'Unanalyzed' },
  aiTags: [{ type: String, trim: true }],
  moderationFlag: { type: Boolean, default: false }
}, { timestamps: true });

ReviewSchema.index({ tour: 1, createdAt: -1 });
module.exports = mongoose.model('Review', ReviewSchema);