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
  return createOnce(data, req.get('Idempotency-Key'), res);
}

async function createOnce(data, key, res) {
  if (key) {
    if (!/^[a-z0-9-]{8,140}$/i.test(key)) throw new HttpError(400, 'Invalid request identifier.');
    const existing = await Order.findOne({ customer: data.customer, clientKey: key });
    if (existing) return res.json({ id: existing.id });
    data.clientKey = key;
  }
  try {
    const order = await Order.create(data);
    res.status(201).json({ id: order.id });
  } catch (error) {
    if (!key || error.code !== 11000) throw error;
    const existing = await Order.findOne({ customer: data.customer, clientKey: key });
    res.json({ id: existing.id });
  }
}

async function orderCode(req, res) {
  if (req.user.role !== 'customer') throw new HttpError(403, 'Use a customer account.');
  const code = require('node:crypto').randomBytes(12).toString('hex');
  await User.updateOne({ _id: req.user.id, orderCode: { $exists: false } }, { $set: { orderCode: code } });
  const account = await User.findById(req.user.id).select('+orderCode');
  res.json({ code: account.orderCode });
}

async function customers(req, res) {
  if (req.user.role !== 'business') throw new HttpError(403, 'Use a business account.');
  const ids = await Order.distinct('customer', { business: req.user.id, submittedAt: { $ne: null } });
  res.json(await User.find({ _id: { $in: ids }, role: 'customer' }).select('name').sort({ name: 1 }));
}

async function fromBusiness(req, res) {
  if (req.user.role !== 'business') throw new HttpError(403, 'Use a business account.');
  const body = req.body || {};
  let customer;
  if (body.customerCode) {
    const code = textField(body.customerCode, 'customer invitation code', 32);
    customer = await User.findOne({ role: 'customer', orderCode: code }).select('_id');
  } else if (body.customer) {
    const previous = await Order.exists({ business: req.user.id, customer: objectId(body.customer), submittedAt: { $ne: null } });
    if (previous) customer = { _id: body.customer };
  }
  if (!customer) throw new HttpError(400, 'Choose a returning customer or enter the code they shared.');
  const key = req.get('Idempotency-Key');
  return createOnce({ ...brief(body), business: req.user.id, customer: customer._id, startedByBusiness: true },
    key && 'studio-' + req.user.id + '-' + key, res);
}

async function list(req, res) {
  const orders = await Order.find(belongsTo(req.user))
    .select('title status quantity revision customer business updatedAt startedByBusiness submittedAt pendingChange acceptedQuote approvedDesign startedAt completedAt productionSteps referenceFiles')
    .populate('customer', 'name businessName').populate('business', 'name businessName studio.logo studio.category')
    .sort({ updatedAt: -1, _id: -1 }).lean();
  const recent = await Design.aggregate([
    { $match: { order: { $in: orders.map(o => o._id) } } },
    { $sort: { order: 1, version: -1 } },
    { $group: { _id: '$order', image: { $first: '$image' }, state: { $first: '$status' }, revision: { $first: '$revision' } } },
  ]);
  const byOrder = new Map(recent.map(d => [String(d._id), d]));
  res.json(orders.map(order => {
    const design = byOrder.get(String(order._id));
    const current = design?.revision === order.revision ? design : null;
    const { referenceFiles, productionSteps, ...summary } = order;
    return { ...summary, previewFile: current?.image || referenceFiles[0] || null, designState: current?.state || null,
      stepCount: productionSteps.length, stepsDone: productionSteps.filter(s => s.completed).length };
  }));
}

async function detail(req, res) {
  // Use one snapshot so the header and decision history always describe the same revision.
  const workspace = await mongoose.connection.transaction(async session => {
    const order = await orderFor(req.user, req.params.id, session);
    const filter = { order: order._id };
    const quoteFilter = req.user.role === 'business' ? filter : { ...filter, status: { $ne: 'draft' } };
    await order.populate({ path: 'customer', select: 'name businessName', options: { session } });
    await order.populate({ path: 'business', select: 'name businessName studio.logo studio.category', options: { session } });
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
  if (body.business) {
    allowed(!order.startedByBusiness || order.business.equals(body.business), 'A studio invitation stays with its sender.');
    order.business = await businessId(body.business, session);
  }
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

module.exports = { orderCode, customers, fromBusiness, businesses, create, list, detail, edit, remove, submit };
