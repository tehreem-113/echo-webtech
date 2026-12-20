const mongoose = require('mongoose');

const MerchItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  artist: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', default: null },
  tour: { type: mongoose.Schema.Types.ObjectId, ref: 'Tour', default: null },
  category: { type: String, enum: ['Apparel', 'Lightstick', 'Album', 'Accessory', 'Poster'], default: 'Apparel' },
  price: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0, default: 0 },
  description: { type: String, default: '' },
  aiGenerated: { type: Boolean, default: false },
  imageUrl: { type: String, default: '' }
}, { timestamps: true });

module.exports = mongoose.model('MerchItem', MerchItemSchema);