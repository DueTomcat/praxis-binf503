const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError } = require('../middleware/errors');

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role, businessName: user.businessName };
}

function session(user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1d' });
  return { token, user: publicUser(user) };
}

function emailAddress(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function validPassword(value) {
  return typeof value === 'string' && value.trim().length > 0 && Buffer.byteLength(value) <= 72;
}

async function register(req, res) {
  const { name, email, password, role = 'customer', businessName = '' } = req.body || {};
  const normalized = emailAddress(email);
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) {
    throw new HttpError(400, 'Enter a name of up to 80 characters.');
  }
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (!validPassword(password)) throw new HttpError(400, 'Enter a password of up to 72 bytes.');
  if (!['customer', 'business'].includes(role)) throw new HttpError(400, 'Choose a valid account type.');
  if (typeof businessName !== 'string' || businessName.trim().length > 100) {
    throw new HttpError(400, 'Business names can contain up to 100 characters.');
  }
  const hash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await User.create({
      name: name.trim(), email: normalized, password: hash, role,
      businessName: role === 'business' ? businessName.trim() || name.trim() : '',
    });
  } catch (error) {
    if (error.code === 11000) throw new HttpError(409, 'This email address already has an account.');
    throw error;
  }
  res.status(201).json(session(user));
}

async function login(req, res) {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: emailAddress(email) }).select('+password');
  if (!user || !validPassword(password) || !(await bcrypt.compare(password, user.password))) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  res.json(session(user));
}

module.exports = { publicUser, register, login };
