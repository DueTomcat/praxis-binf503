const express = require('express');
const { requireUser } = require('../middleware/auth');
const orders = require('../controllers/orderController');
const files = require('../controllers/imageController');
const quotes = require('../controllers/quoteController');
const designs = require('../controllers/designController');
const changes = require('../controllers/changeController');
const production = require('../controllers/productionController');
const { orderFor } = require('../controllers/orderAccess');
const { HttpError } = require('../middleware/errors');

const router = express.Router();
router.use(requireUser);
router.post('/account/order-code', orders.orderCode);
router.get('/studio/customers', orders.customers);
router.post('/orders/from-business', orders.fromBusiness);
router.get('/businesses', orders.businesses);
router.route('/orders').get(orders.list).post(orders.create);
router.route('/orders/:id').get(orders.detail).patch(orders.edit).delete(orders.remove);
router.post('/orders/:id/submit', orders.submit);

function uploadAccess(role) {
  return async (req, res, next) => {
    if (req.user.role !== role) throw new HttpError(403, 'Your account cannot upload here.');
    await orderFor(req.user, req.params.id);
    next();
  };
}
const image = [express.raw({ type: ['image/png', 'image/jpeg', 'image/webp'], limit: '3mb' }), files.readUpload];
router.post('/orders/:id/references', uploadAccess('customer'), ...image, files.addReference);
router.delete('/orders/:id/references/:file', files.removeReference);
router.get('/orders/:id/files/:file', files.getFile);

router.post('/orders/:id/quotes', quotes.create);
router.route('/orders/:id/quotes/:quote').patch(quotes.edit).delete(quotes.remove);
router.post('/orders/:id/quotes/:quote/send', quotes.send);
router.post('/orders/:id/quotes/:quote/decision', quotes.decide);

router.post('/orders/:id/designs', uploadAccess('business'), ...image, designs.upload);
router.post('/orders/:id/designs/:design/pins', designs.comment);
router.post('/orders/:id/designs/:design/decision', designs.decide);
router.post('/orders/:id/changes', changes.create);
router.post('/orders/:id/changes/:change/decision', changes.decide);
router.post('/orders/:id/production/steps', production.add);
router.route('/orders/:id/production/steps/:step').patch(production.update).delete(production.remove);
router.post('/orders/:id/production/start', production.start);
router.post('/orders/:id/production/complete', production.complete);
module.exports = router;
