const mongoose = require('mongoose');
const Order = require('../models/Order');
const { HttpError } = require('../middleware/errors');

function objectId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(404, 'This item could not be found.');
  return id;
}

function belongsTo(user) {
  return user.role === 'business' ? { business: user.id, $or: [{ status: { $ne: 'draft' } }, { startedByBusiness: true }] } : { customer: user.id };
}

async function orderFor(user, id, session = null) {
  const order = await Order.findOne({ _id: objectId(id), ...belongsTo(user) }).session(session);
  if (!order) throw new HttpError(404, 'This order could not be found.');
  return order;
}

function allowed(condition, message) {
  if (!condition) throw new HttpError(409, message);
}

// The order is written in every transaction. Concurrent decisions therefore retry against the latest revision.
function changeOrder(role, action, status = 200) {
  return async (req, res) => {
    if (req.user.role !== role) throw new HttpError(403, 'Your account cannot perform this action.');
    const result = await mongoose.connection.transaction(async session => {
      const order = await orderFor(req.user, req.params.id, session);
      const version = req.get('If-Match');
      allowed(version === undefined || version === String(order.__v), 'This order changed. Refresh it and try again.');
      const result = await action(req, order, session);
      if (!order.$isDeleted()) {
        order.increment();
        order.updatedAt = new Date();
        await order.save({ session });
      }
      return result;
    });
    if (status === 204) return res.status(204).end();
    res.status(status).json(result || { saved: true });
  };
}

function requireOpen(order) {
  allowed(!['draft', 'in_progress', 'completed'].includes(order.status), 'This action is unavailable at this stage.');
  allowed(!order.pendingChange, 'Resolve the open specification change first.');
}

module.exports = { objectId, belongsTo, orderFor, allowed, changeOrder, requireOpen };
