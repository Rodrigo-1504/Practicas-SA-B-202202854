const { Router } = require('express');
const asyncHandler = require('../utils/asyncHandler');
const authController = require('../controllers/authController');
const authenticate = require('../middleware/authMiddleware');

const router = Router();

router.post('/register', asyncHandler(authController.register));
router.post('/login', asyncHandler(authController.login));
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

module.exports = router;
