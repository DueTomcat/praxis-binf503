const mongoose = require('mongoose');
const { Schema } = mongoose;

module.exports = mongoose.model('File', new Schema({
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  data: { type: Buffer, required: true, select: false },
}, { timestamps: true }));
