const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  data: { type: Buffer, required: true, select: false },
});

module.exports = mongoose.model('StudioImage', schema);
