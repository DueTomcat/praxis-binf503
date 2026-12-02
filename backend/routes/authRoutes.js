const { Router } = require('express');
const { register, login, publicUser } = require('../controllers/authController');
const { requireUser } = require('../middleware/auth');

const router = Router();
router.post('/register', register);
router.post('/login', login);
router.get('/me', requireUser, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
