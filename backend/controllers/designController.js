const Design = require('../models/Design');
const { saveImage } = require('./imageController');
const { allowed, changeOrder, objectId, requireOpen } = require('./orderAccess');
const { textField } = require('./validation');
const { HttpError } = require('../middleware/errors');

const upload = changeOrder('business', async (req, order, session) => {
  requireOpen(order);
  allowed(order.acceptedQuote && !order.approvedDesign, 'Accept the quotation before uploading a design. An approved design is locked.');
  const last = await Design.findOne({ order: order._id }).sort({ version: -1 }).session(session);
  allowed(!last || last.revision !== order.revision || last.status === 'changes_requested', 'The customer is reviewing the current version.');
  const design = new Design({ order: order._id, revision: order.revision, version: (last?.version || 0) + 1,
    image: await saveImage(req, order, session) });
  await design.save({ session });
  return { id: design.id };
}, 201);

async function pending(req, order, session) {
  requireOpen(order);
  const design = await Design.findOne({ _id: objectId(req.params.design), order: order._id }).session(session);
  if (!design) throw new HttpError(404, 'Design not found.');
  allowed(design.revision === order.revision && design.status === 'pending' && order.acceptedQuote && !order.approvedDesign,
    'This version is closed. Open the current design.');
  return design;
}
function addPin(design, userId, pin) {
  const { x, y, text } = pin || {};
  if (![x, y].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) throw new HttpError(400, 'Choose a point inside the image.');
  allowed(design.comments.length < 80, 'This design has reached its feedback limit.');
  design.comments.push({ user: userId, text: textField(text, 'feedback', 600), x, y });
}
const comment = changeOrder('customer', async (req, order, session) => {
  const design = await pending(req, order, session);
  addPin(design, req.user.id, req.body);
  await design.save({ session });
}, 201);
const decide = changeOrder('customer', async (req, order, session) => {
  const design = await pending(req, order, session);
  const { decision, feedback } = req.body || {};
  if (decision === 'approve') {
    design.status = 'approved';
    order.approvedDesign = design._id;
    order.status = 'ready';
  } else if (decision === 'revise') {
    if (req.body.pin) addPin(design, req.user.id, req.body.pin);
    design.feedback = textField(feedback, 'revision note', 1000, false);
    if (!design.feedback && !design.comments.length) throw new HttpError(400, 'Add a pin or explain the revision.');
    design.status = 'changes_requested';
  } else throw new HttpError(400, 'Choose a design response.');
  design.decidedAt = new Date();
  await design.save({ session });
});

module.exports = { upload, comment, decide };
