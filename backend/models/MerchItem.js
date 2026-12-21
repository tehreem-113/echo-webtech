const mongoose = require('mongoose');

// Accepts only absolute http:// or https:// URLs without whitespace.
const HTTP_URL = /^https?:\/\/[^\s]+$/i;

// Price may have at most two decimal places (e.g. 19.99, not 19.999).
const hasMaxTwoDecimals = (n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6;

const MerchItemSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'name is required.'],
    trim: true,
    maxlength: [120, 'name must be 120 characters or fewer.']
  },
  artist: { type: mongoose.Schema.Types.ObjectId, ref: 'Artist', default: null },
  tour: { type: mongoose.Schema.Types.ObjectId, ref: 'Tour', default: null },
  category: { type: String, enum: ['Apparel', 'Lightstick', 'Album', 'Accessory', 'Poster'], default: 'Apparel' },
  price: {
    type: Number,
    required: [true, 'price is required.'],
    min: [0, 'price cannot be negative.'],
    max: [100000, 'price cannot exceed 100,000.'],
    validate: {
      validator: hasMaxTwoDecimals,
      message: 'price can have at most two decimal places.'
    }
  },
  stock: {
    type: Number,
    required: [true, 'stock is required.'],
    min: [0, 'stock cannot be negative.'],
    default: 0,
    validate: {
      validator: Number.isInteger,
      message: 'stock must be a whole number.'
    }
  },
  description: {
    type: String,
    default: '',
    trim: true,
    maxlength: [1000, 'description must be 1000 characters or fewer.']
  },
  aiGenerated: { type: Boolean, default: false },
  imageUrl: {
    type: String,
    default: '',
    trim: true,
    maxlength: [500, 'imageUrl must be 500 characters or fewer.'],
    validate: {
      validator: (v) => !v || HTTP_URL.test(v),
      message: 'imageUrl must be empty or a valid http(s) URL.'
    }
  },
  // NEW: selectable sizes (e.g. ['S','M','L']). Empty array = one-size product.
  sizes: {
    type: [String],
    default: [],
    set: (arr) => (Array.isArray(arr)
      ? arr.map((s) => (typeof s === 'string' ? s.trim() : '')).filter(Boolean)
      : arr),
    validate: {
      validator: (arr) => arr.every((s) => s.length > 0 && s.length <= 20),
      message: 'Each size must be 1-20 characters.'
    }
  },
  // NEW: soft visibility flag. Old documents have no value; treat "missing" as active.
  // Always query with { active: { $ne: false } }, never { active: true }.
  active: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('MerchItem', MerchItemSchema);