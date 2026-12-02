const ChangeRequest = require('../models/ChangeRequest');
const { allowed, changeOrder, objectId, requireOpen } = require('./orderAccess');
const { textField, specifications } = require('./validation');
const { HttpError } = require('../middleware/errors');

const create = changeOrder('customer', async (req, order, session) => {
  requireOpen(order);
  allowed(order.acceptedQuote, 'Agree on a quotation before requesting a specification change.');
  const next = specifications(req.body?.specifications);
  const previous = order.specifications.map(({ name, value }) => ({ name, value }));
  if (JSON.stringify(previous) === JSON.stringify(next)) throw new HttpError(400, 'Change at least one specification.');
  const change = new ChangeRequest({ order: order._id, requestedBy: req.user.id, fromRevision: order.revision,
    reason: textField(req.body?.reason, 'reason for the change', 1000), previousSpecifications: previous, proposedSpecifications: next });
  await change.save({ session });
  order.pendingChange = change._id;
  return { id: change.id };
}, 201);

const decide = changeOrder('business', async (req, order, session) => {
  const id = objectId(req.params.change);
  allowed(order.pendingChange?.equals(id) && !order.startedAt, 'This specification change is closed.');
  const change = await ChangeRequest.findOne({ _id: id, order: order._id, status: 'pending', fromRevision: order.revision }).session(session);
  allowed(change, 'This specification change is out of date.');
  const decision = req.body?.decision;
  if (decision === 'accept') {
    order.specifications = change.proposedSpecifications.map(({ name, value }) => ({ name, value }));
    order.revision += 1;
    order.acceptedQuote = null;
    order.approvedDesign = null;
    order.status = 'submitted';
    change.status = 'accepted';
  } else if (decision === 'reject') {
    change.status = 'rejected';
  } else throw new HttpError(400, 'Choose a change response.');
  order.pendingChange = null;
  change.decidedAt = new Date();
  await change.save({ session });
});

module.exports = { create, decide };
