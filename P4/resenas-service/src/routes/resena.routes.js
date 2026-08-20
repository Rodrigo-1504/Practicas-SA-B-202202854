const { Router } = require('express');
const { validarResena } = require('../middleware/validarResena');
const {
  crearResena,
  listarPorHotel,
  listarPorUsuario,
  eliminarResena,
} = require('../controllers/resena.controller');

const router = Router();

router.post('/resenas', validarResena, crearResena);
router.get('/resenas/hotel/:hotelId', listarPorHotel);
router.get('/resenas/usuario/:userId', listarPorUsuario);
router.delete('/resenas/:id', eliminarResena);

module.exports = router;
