const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['customer', 'business'], required: true, default: 'customer' },
  orderCode: { type: String, select: false, unique: true, sparse: true },
  studio: {
    category: { type: String, default: '' },
    description: { type: String, default: '' },
    location: { type: String, default: '' },
    instagram: String, facebook: String, whatsapp: String,
    logo: { type: mongoose.Schema.Types.ObjectId, ref: 'StudioImage' },
    cover: { type: mongoose.Schema.Types.ObjectId, ref: 'StudioImage' },
    gallery: [{ _id: false, image: { type: mongoose.Schema.Types.ObjectId, ref: 'StudioImage' }, caption: String }],
  },
  businessName: { type: String, trim: true, maxlength: 100, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
