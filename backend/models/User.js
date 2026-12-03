const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'business'], required: true, default: 'customer' },
  businessName: { type: String, trim: true, maxlength: 100, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
