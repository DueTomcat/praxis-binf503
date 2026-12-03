const express = require('express');
const studio = require('../controllers/studioController');
const { readUpload } = require('../controllers/imageController');
const { requireUser } = require('../middleware/auth');

const router = express.Router();
router.get('/studios', studio.list);
router.get('/studios/:id', studio.show);
router.get('/studios/:id/images/:image', studio.image);
router.patch('/studio', requireUser, studio.maker, studio.update);
router.post('/studio/images/:kind', requireUser, studio.maker, studio.kind,
  express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '3mb' }), readUpload, studio.changeImage);
router.delete('/studio/images/:kind/:image', requireUser, studio.maker, studio.kind, studio.changeImage);
module.exports = router;
