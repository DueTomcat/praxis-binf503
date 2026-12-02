const mongoose = require('mongoose');
const { Schema } = mongoose;
const specification = { _id: false, name: { type: String, required: true }, value: { type: String, required: true } };

module.exports = mongoose.model('ChangeRequest', new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  requestedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  fromRevision: { type: Number, required: true },
  reason: { type: String, required: true },
  previousSpecifications: [specification],
  proposedSpecifications: [specification],
  status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
  decidedAt: Date,
}, { timestamps: true }));
