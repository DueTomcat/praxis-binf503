const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError } = require('./errors');

async function requireUser(req, res, next) {
  const match = /^Bearer (\S+)$/i.exec(req.get('Authorization') || '');
  if (!match) throw new HttpError(401, 'Please sign in.');
  let claims;
  try {
    claims = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Your session expired. Please sign in again.');
  }
  req.user = await User.findById(claims.sub);
  if (!req.user) throw new HttpError(401, 'Please sign in again.');
  next();
}

module.exports = { requireUser };
