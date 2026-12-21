const mongoose = require('mongoose');
const { ORDER_STATUSES, PAYMENT_STATUSES } = require('../utils/merchUtils');

// One purchased line. Everything is a SNAPSHOT taken at checkout so later edits to
// the product never change what the customer actually bought or paid.
const OrderItemSchema = new mongoose.Schema({
  merchItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MerchItem', required: true },
  name: { type: String, required: true, trim: true },
  unitPrice: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'quantity must be a whole number.' } },
  size: { type: String, default: '', trim: true },
  imageUrl: { type: String, default: '' }
}, { _id: false });

const ShippingAddressSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  line1: { type: String, required: true, trim: true, maxlength: 200 },
  city: { type: String, required: true, trim: true, maxlength: 100 },
  country: { type: String, required: true, trim: true, maxlength: 100 },
  phone: { type: String, required: true, trim: true, maxlength: 20 }
}, { _id: false });

const MerchOrderSchema = new mongoose.Schema({
  orderRef: { type: String, required: true, unique: true, index: true }, // ECHO-M-XXXXXX
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  items: {
    type: [OrderItemSchema],
    validate: { validator: (a) => Array.isArray(a) && a.length > 0, message: 'An order needs at least one item.' }
  },
  total: { type: Number, required: true, min: 0 }, // server-calculated, 2 decimals
  status: { type: String, enum: ORDER_STATUSES, default: 'Placed' },

  // Payment is ALWAYS simulated. No card data, CVV or credentials are ever stored.
  paymentMethod: { type: String, enum: ['Mock'], default: 'Mock', required: true },
  paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'Simulated Paid' },

  shippingAddress: { type: ShippingAddressSchema, required: true },

  // Optional idempotency key sent by the checkout form (protects against double submit).
  clientRequestId: { type: String, trim: true, maxlength: 64 },

  shippedAt: { type: Date },
  deliveredAt: { type: Date },
  cancelledAt: { type: Date },
  cancelledBy: { type: String, enum: ['customer', 'manager'] }
}, { timestamps: true });

MerchOrderSchema.index({ user: 1, createdAt: -1 });
MerchOrderSchema.index({ status: 1, createdAt: -1 });
MerchOrderSchema.index({ 'items.merchItem': 1 }); // "has this product ever been ordered?"
MerchOrderSchema.index(
  { user: 1, clientRequestId: 1 },
  { unique: true, partialFilterExpression: { clientRequestId: { $type: 'string' } } }
);

module.exports = mongoose.model('MerchOrder', MerchOrderSchema);