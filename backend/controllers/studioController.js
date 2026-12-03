const mongoose = require('mongoose');
const User = require('../models/User');
const StudioImage = require('../models/StudioImage');
const { HttpError } = require('../middleware/errors');
const { objectId } = require('./orderAccess');
const { textField } = require('./validation');

const publicFields = 'name businessName studio';
function publicStudio(studio) {
  return { _id: studio._id, businessName: studio.businessName || studio.name, studio: studio.studio || {} };
}
async function list(req, res) {
  const studios = await User.find({ role: 'business' })
    .select(publicFields)
    .sort({ businessName: 1, _id: 1 })
    .lean();
  res.json(studios.map(publicStudio));
}
async function show(req, res) {
  const studio = await User.findOne({ _id: objectId(req.params.id), role: 'business' })
    .select(publicFields)
    .lean();
  if (!studio) throw new HttpError(404, 'Studio not found.');
  res.json(publicStudio(studio));
}
function maker(req, res, next) {
  if (req.user.role !== 'business') throw new HttpError(403, 'Use a business account to edit a studio.');
  next();
}
const hosts = {
  instagram: ['instagram.com'],
  facebook: ['facebook.com', 'fb.me'],
  whatsapp: ['wa.me', 'api.whatsapp.com', 'chat.whatsapp.com'],
};
function socialLink(value, network) {
  if (!value) return '';
  const input = textField(value, network + ' link', 350);
  let url;
  try {
    url = new URL(input);
  } catch {
    throw new HttpError(400, 'Enter a full ' + network + ' link.');
  }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    !hosts[network].includes(host)
  ) {
    throw new HttpError(400, 'Use an HTTPS link from ' + network + '.');
  }
  return url.href;
}
async function update(req, res) {
  const body = req.body || {};
  const fields = {};
  if ('businessName' in body) fields.businessName = textField(body.businessName, 'studio name', 100);
  for (const [name, max] of [
    ['category', 55],
    ['location', 100],
    ['description', 500],
  ]) {
    if (name in body) fields['studio.' + name] = textField(body[name], name, max, false);
  }
  for (const network of Object.keys(hosts)) {
    if (network in body) fields['studio.' + network] = socialLink(body[network], network);
  }
  const studio = await User.findByIdAndUpdate(
    req.user.id,
    { $set: fields },
    { new: true, runValidators: true }
  ).select(publicFields);
  res.json(publicStudio(studio));
}
function kind(req, res, next) {
  if (!['logo', 'cover', 'gallery'].includes(req.params.kind))
    throw new HttpError(404, 'Unknown photo type.');
  next();
}
async function changeImage(req, res) {
  const uploading = req.method === 'POST';
  const type = req.params.kind;
  await mongoose.connection.transaction(async (session) => {
    const user = await User.findById(req.user.id).session(session);
    const studio = user.studio;
    const files = studio.gallery;
    let previous;
    if (type === 'gallery') {
      if (uploading && files.length >= 8) throw new HttpError(409, 'Remove a photo before adding another.');
      if (!uploading) {
        previous = objectId(req.params.image);
        if (!files.some((p) => p.image.equals(previous))) throw new HttpError(404, 'Photo not found.');
        studio.gallery = files.filter((p) => !p.image.equals(previous));
      }
    } else {
      previous = studio[type];
      if (!uploading && (!previous || !previous.equals(objectId(req.params.image))))
        throw new HttpError(409, 'This photo has changed. Refresh the studio.');
    }
    if (uploading) {
      const file = new StudioImage({ owner: user._id, data: req.image.data });
      await file.save({ session });
      if (type === 'gallery') {
        let caption;
        try {
          caption = decodeURIComponent(req.get('X-Caption') || '');
        } catch {
          throw new HttpError(400, 'Check the photo caption.');
        }
        files.push({ image: file._id, caption: textField(caption, 'photo caption', 100, false) });
      } else studio[type] = file._id;
    } else if (type !== 'gallery') studio[type] = undefined;
    const attached = [studio.logo, studio.cover, ...studio.gallery.map((photo) => photo.image)];
    if (previous && !attached.some((id) => id?.equals(previous))) {
      await StudioImage.deleteOne({ _id: previous, owner: user._id }).session(session);
    }
    await user.save({ session });
  });
  res.status(uploading ? 201 : 200).json({ saved: true });
}
async function image(req, res) {
  const file = await StudioImage.findOne({
    owner: objectId(req.params.id),
    _id: objectId(req.params.image),
  }).select('+data');
  if (!file) throw new HttpError(404, 'Studio photo not found.');
  res.set('X-Content-Type-Options', 'nosniff').type('image/webp').send(file.data);
}
module.exports = { list, show, maker, update, kind, changeImage, image };
