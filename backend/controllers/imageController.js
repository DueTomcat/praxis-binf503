const sharp = require('sharp');
const File = require('../models/File');
const { HttpError } = require('../middleware/errors');
const { objectId, orderFor, allowed, changeOrder } = require('./orderAccess');

async function readUpload(req, res, next) {
  const formats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
  const format = formats[req.get('Content-Type')?.split(';')[0]];
  if (!format || !Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(415, 'Choose a JPEG, PNG or WebP image.');
  let name;
  try { name = decodeURIComponent(req.get('X-File-Name') || 'Image'); }
  catch { throw new HttpError(400, 'The image filename is invalid.'); }
  name = name.split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 140) || 'Image';
  try {
    const image = sharp(req.body, { limitInputPixels: 16000000, failOn: 'warning' });
    const meta = await image.metadata();
    if (meta.format !== format || (meta.pages || 1) > 1) throw new Error('format');
    const data = await image.rotate().resize({ width: 2200, height: 2200, fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    req.image = { data, filename: name, mimeType: 'image/webp' };
  } catch {
    throw new HttpError(415, 'Choose a valid still image up to 16 megapixels.');
  }
  next();
}

async function saveImage(req, order, session) {
  const file = new File({ ...req.image, order: order._id, uploadedBy: req.user.id });
  await file.save({ session });
  return file._id;
}
const addReference = changeOrder('customer', async (req, order, session) => {
  allowed(order.status === 'draft', 'Reference images can be added to drafts.');
  allowed(order.referenceFiles.length < 5, 'An order can hold up to five reference images.');
  order.referenceFiles.push(await saveImage(req, order, session));
}, 201);
const removeReference = changeOrder('customer', async (req, order, session) => {
  allowed(order.status === 'draft', 'Reference images can be removed from drafts.');
  const id = objectId(req.params.file);
  if (!order.referenceFiles.some(ref => ref.equals(id))) throw new HttpError(404, 'Reference image not found.');
  order.referenceFiles.pull(id);
  await File.deleteOne({ _id: id, order: order._id }).session(session);
}, 204);
async function getFile(req, res) {
  const order = await orderFor(req.user, req.params.id);
  const file = await File.findOne({ _id: objectId(req.params.file), order: order._id }).select('+data');
  if (!file) throw new HttpError(404, 'Image not found.');
  res.set('X-Content-Type-Options', 'nosniff').type(file.mimeType).send(file.data);
}

module.exports = { readUpload, saveImage, addReference, removeReference, getFile };
