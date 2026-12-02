const mongoose = require('mongoose');
const { Schema } = mongoose;

const schema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  revision: { type: Number, required: true },
  options: [{ _id: false, name: { type: String, required: true }, price: { type: Number, min: 0, required: true },
    estimatedDays: { type: Number, min: 1, required: true } }],
  selectedOption: { type: Number, default: null },
  status: { type: String, enum: ['draft', 'sent', 'accepted', 'rejected'], default: 'draft' },
  sentAt: Date,
  decidedAt: Date,
}, { timestamps: true });

module.exports = mongoose.model('Quote', schema);
