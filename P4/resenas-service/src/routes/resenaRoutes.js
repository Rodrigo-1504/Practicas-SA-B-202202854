const { Router } = require('express');
const asyncHandler = require('../utils/asyncHandler');
const identify = require('../middleware/identify');
const resenaController = require('../controllers/resenaController');

const router = Router();

router.use(identify);

router.post('/', asyncHandler(resenaController.crear));
router.get('/hotel/:hotelId', asyncHandler(resenaController.porHotel));
router.get('/mias', asyncHandler(resenaController.mias));
router.get('/', asyncHandler(resenaController.listarTodas)); // solo Admin
router.delete('/:id', asyncHandler(resenaController.eliminar));

module.exports = router;
