const { Router } = require('express');
const { authorize, healthCheck } = require('../controllers/authorizationController');

const router = Router();

router.get('/health', healthCheck);
router.post('/authorize', authorize);

module.exports = router;
