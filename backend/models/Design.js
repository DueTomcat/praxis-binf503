const mongoose = require('mongoose');
const { Schema } = mongoose;

const schema = new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
  revision: { type: Number, required: true },
  version: { type: Number, required: true },
  image: { type: Schema.Types.ObjectId, ref: 'File', required: true },
  comments: [{ user: { type: Schema.Types.ObjectId, ref: 'User', required: true }, text: { type: String, required: true },
    x: { type: Number, min: 0, max: 1, required: true }, y: { type: Number, min: 0, max: 1, required: true },
    createdAt: { type: Date, default: Date.now } }],
  feedback: String,
  status: { type: String, enum: ['pending', 'changes_requested', 'approved'], default: 'pending' },
  decidedAt: Date,
}, { timestamps: true });
schema.index({ order: 1, version: 1 }, { unique: true });

module.exports = mongoose.model('Design', schema);
