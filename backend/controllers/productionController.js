const Quote = require('../models/Quote');
const Design = require('../models/Design');
const { allowed, changeOrder, objectId, requireOpen } = require('./orderAccess');
const { textField } = require('./validation');
const { HttpError } = require('../middleware/errors');

function findStep(order, id) {
  const step = order.productionSteps.id(objectId(id));
  if (!step) throw new HttpError(404, 'Production step not found.');
  return step;
}
const add = changeOrder('business', async (req, order) => {
  requireOpen(order);
  allowed(order.productionSteps.length < 30, 'Use up to 30 steps.');
  order.productionSteps.push({ name: textField(req.body?.name, 'step name', 100), order: order.productionSteps.length + 1 });
}, 201);
const update = changeOrder('business', async (req, order) => {
  const step = findStep(order, req.params.step);
  if (req.body?.completed !== undefined) {
    allowed(order.status === 'in_progress', 'Start production before recording progress.');
    if (typeof req.body.completed !== 'boolean') throw new HttpError(400, 'Use a valid completion status.');
    if (step.completed !== req.body.completed) {
      step.completed = req.body.completed;
      step.completedAt = step.completed ? new Date() : null;
    }
  } else {
    requireOpen(order);
    step.name = textField(req.body?.name, 'step name', 100);
  }
});
const remove = changeOrder('business', async (req, order) => {
  requireOpen(order);
  findStep(order, req.params.step).deleteOne();
  order.productionSteps.forEach((step, index) => { step.order = index + 1; });
}, 204);
const start = changeOrder('business', async (req, order, session) => {
  requireOpen(order);
  allowed(order.status === 'ready' && order.acceptedQuote && order.approvedDesign, 'Approve the current quotation and design before production.');
  const scope = { order: order._id, revision: order.revision };
  const quote = await Quote.exists({ ...scope, _id: order.acceptedQuote, status: 'accepted' }).session(session);
  const design = await Design.exists({ ...scope, _id: order.approvedDesign, status: 'approved' }).session(session);
  allowed(quote && design, 'Current approvals are required.');
  if (!order.productionSteps.length && req.body?.useDefaults === true) {
    order.productionSteps.push({ name: 'Make the piece', order: 1 }, { name: 'Finishing check', order: 2 });
  }
  allowed(order.productionSteps.length > 0, 'Add at least one production step.');
  order.status = 'in_progress';
  order.startedAt = new Date();
});
const complete = changeOrder('business', async (req, order) => {
  allowed(order.status === 'in_progress' && order.productionSteps.length > 0 && order.productionSteps.every(s => s.completed),
    'Finish every production step before completing the order.');
  order.status = 'completed';
  order.completedAt = new Date();
});

module.exports = { add, update, remove, start, complete };
