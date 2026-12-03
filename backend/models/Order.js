const mongoose = require('mongoose');
const { Schema } = mongoose;

const specification = new Schema({
  name: { type: String, required: true },
  value: { type: String, required: true },
}, { _id: false });

const step = new Schema({
  name: { type: String, required: true },
  order: { type: Number, required: true },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
});

const schema = new Schema({
  customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  business: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  quantity: { type: Number, min: 1, required: true },
  specifications: [specification],
  referenceFiles: [{ type: Schema.Types.ObjectId, ref: 'File' }],
  revision: { type: Number, default: 1 },
  acceptedQuote: { type: Schema.Types.ObjectId, ref: 'Quote', default: null },
  approvedDesign: { type: Schema.Types.ObjectId, ref: 'Design', default: null },
  pendingChange: { type: Schema.Types.ObjectId, ref: 'ChangeRequest', default: null },
  status: { type: String, enum: ['draft', 'submitted', 'quoted', 'design_review', 'ready', 'in_progress', 'completed'], default: 'draft' },
  productionSteps: [step],
  submittedAt: Date,
  startedAt: Date,
  completedAt: Date,
  startedByBusiness: { type: Boolean, default: false },
  clientKey: { type: String, select: false },
}, { timestamps: true });
schema.index({ customer: 1, clientKey: 1 }, { unique: true, partialFilterExpression: { clientKey: { $type: 'string' } } });

module.exports = mongoose.model('Order', schema);
