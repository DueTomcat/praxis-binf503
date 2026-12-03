const Quote = require('../models/Quote');
const { allowed, changeOrder, objectId, requireOpen } = require('./orderAccess');
const { textField, count } = require('./validation');
const { HttpError } = require('../middleware/errors');

function options(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 8) throw new HttpError(400, 'Give the customer one to eight options.');
  return items.map(option => {
    const price = option?.price;
    if (!Number.isFinite(price) || price < 0 || price > 100000000 || Math.abs(price * 100 - Math.round(price * 100)) > 0.00001) {
      throw new HttpError(400, 'Use an EGP price with up to two decimal places.');
    }
    return { name: textField(option.name, 'option name', 100), price,
      estimatedDays: count(option.estimatedDays, 'Lead time in days', 1, 3650) };
  });
}

async function current(req, order, session, status) {
  requireOpen(order);
  const quote = await Quote.findOne({ _id: objectId(req.params.quote), order: order._id }).session(session);
  if (!quote) throw new HttpError(404, 'Quotation not found.');
  allowed(quote.revision === order.revision && quote.status === status && !order.acceptedQuote, 'This quotation is no longer open for this action.');
  return quote;
}

const create = changeOrder('business', async (req, order, session) => {
  requireOpen(order);
  const open = await Quote.exists({ order: order._id, revision: order.revision, status: { $in: ['draft', 'sent'] } }).session(session);
  allowed(!order.acceptedQuote && !open, 'There is already an active quotation for this revision.');
  const quote = new Quote({ order: order._id, revision: order.revision, options: options(req.body?.options) });
  if (req.body?.send === true) {
    quote.status = 'sent';
    quote.sentAt = new Date();
    order.status = 'quoted';
  }
  await quote.save({ session });
  return { id: quote.id };
}, 201);
const edit = changeOrder('business', async (req, order, session) => {
  const quote = await current(req, order, session, 'draft');
  quote.options = options(req.body?.options);
  if (req.body?.send === true) {
    quote.status = 'sent'; quote.sentAt = new Date(); order.status = 'quoted';
  }
  await quote.save({ session });
});
const remove = changeOrder('business', async (req, order, session) => {
  const quote = await current(req, order, session, 'draft');
  await quote.deleteOne({ session });
}, 204);
const send = changeOrder('business', async (req, order, session) => {
  const quote = await current(req, order, session, 'draft');
  quote.status = 'sent';
  quote.sentAt = new Date();
  await quote.save({ session });
  order.status = 'quoted';
});
const decide = changeOrder('customer', async (req, order, session) => {
  const quote = await current(req, order, session, 'sent');
  const decision = req.body?.decision;
  if (!['accept', 'reject'].includes(decision)) throw new HttpError(400, 'Choose a quotation response.');
  if (decision === 'accept') {
    quote.selectedOption = count(req.body.selectedOption, 'Option', 0, quote.options.length - 1);
    quote.status = 'accepted';
    order.acceptedQuote = quote._id;
    order.status = 'design_review';
  } else {
    quote.status = 'rejected';
    order.status = 'submitted';
  }
  quote.decidedAt = new Date();
  await quote.save({ session });
});

module.exports = { create, edit, remove, send, decide };
