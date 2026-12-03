const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const Quote = require('../models/Quote');
const Design = require('../models/Design');
const File = require('../models/File');
const ChangeRequest = require('../models/ChangeRequest');
const { HttpError } = require('../middleware/errors');
const { objectId, belongsTo, orderFor, allowed, changeOrder } = require('./orderAccess');
const { textField, count, specifications } = require('./validation');

async function businesses(req, res) {
  res.json(await User.find({ role: 'business' }, 'name businessName').sort({ businessName: 1, _id: 1 }).lean());
}

function brief(body) {
  return {
    title: textField(body.title, 'order title', 100),
    description: textField(body.description, 'description', 2500, false),
    quantity: count(body.quantity ?? 1, 'Quantity', 1, 100000),
    specifications: specifications(body.specifications ?? []),
  };
}

async function businessId(id, session = null) {
  const business = await User.findOne({ _id: objectId(id), role: 'business' }).select('_id').session(session);
  if (!business) throw new HttpError(400, 'Choose a registered business.');
  return business._id;
}

async function create(req, res) {
  if (req.user.role !== 'customer') throw new HttpError(403, 'Use a customer account to request an order.');
  const body = req.body || {};
  const data = { ...brief(body), customer: req.user.id, business: await businessId(body.business) };
  const key = req.get('Idempotency-Key');
  if (key) {
    if (!/^[a-z0-9-]{8,80}$/i.test(key)) throw new HttpError(400, 'Invalid request identifier.');
    const existing = await Order.findOne({ customer: req.user.id, clientKey: key });
    if (existing) return res.json({ id: existing.id });
    data.clientKey = key;
  }
  try {
    const order = await Order.create(data);
    res.status(201).json({ id: order.id });
  } catch (error) {
    if (!key || error.code !== 11000) throw error;
    const existing = await Order.findOne({ customer: req.user.id, clientKey: key });
    res.json({ id: existing.id });
  }
}

async function list(req, res) {
  const orders = await Order.find(belongsTo(req.user))
    .select('title status quantity revision customer business updatedAt pendingChange')
    .populate('customer business', 'name businessName').sort({ updatedAt: -1, _id: -1 }).lean();
  res.json(orders);
}

async function detail(req, res) {
  // Use one snapshot so the header and decision history always describe the same revision.
  const workspace = await mongoose.connection.transaction(async session => {
    const order = await orderFor(req.user, req.params.id, session);
    const filter = { order: order._id };
    const quoteFilter = req.user.role === 'business' ? filter : { ...filter, status: { $ne: 'draft' } };
    await order.populate({ path: 'customer', select: 'name businessName', options: { session } });
    await order.populate({ path: 'business', select: 'name businessName', options: { session } });
    await order.populate({ path: 'referenceFiles', select: 'filename', options: { session } });
    const quotes = await Quote.find(quoteFilter).sort({ createdAt: -1, _id: -1 }).session(session).lean();
    const designs = await Design.find(filter).sort({ version: -1 }).session(session).lean();
    const changes = await ChangeRequest.find(filter).sort({ createdAt: -1, _id: -1 }).session(session).lean();
    return { order: order.toObject(), quotes, designs, changes };
  }, { readConcern: { level: 'snapshot' } });
  res.json(workspace);
}

const edit = changeOrder('customer', async (req, order, session) => {
  allowed(order.status === 'draft', 'Only a draft brief can be edited.');
  const body = req.body || {};
  Object.assign(order, brief(body));
  if (body.business) order.business = await businessId(body.business, session);
});
const remove = changeOrder('customer', async (req, order, session) => {
  allowed(order.status === 'draft', 'Only a draft can be deleted.');
  await File.deleteMany({ order: order._id }).session(session);
  await order.deleteOne({ session });
  order.$isDeleted(true);
}, 204);
const submit = changeOrder('customer', async (req, order) => {
  allowed(order.status === 'draft', 'This order was already submitted.');
  order.status = 'submitted';
  order.submittedAt = new Date();
});

module.exports = { businesses, create, list, detail, edit, remove, submit };
