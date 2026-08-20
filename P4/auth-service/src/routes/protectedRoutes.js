const { Router } = require('express');
const authenticate = require('../middleware/authMiddleware');
const requireAccessTo = require('../middleware/authorizationMiddleware');
const asyncHandler = require('../utils/asyncHandler');

const router = Router();

// Ruta 1: solo Admin
router.get(
  '/route1',
  authenticate,
  requireAccessTo('route1'),
  asyncHandler(async (req, res) => {
    res.status(200).json({ message: 'Acceso concedido a Ruta 1 (solo Admin)', user: req.user });
  }),
);

// Ruta 2: Admin y Cliente
router.get(
  '/route2',
  authenticate,
  requireAccessTo('route2'),
  asyncHandler(async (req, res) => {
    res.status(200).json({ message: 'Acceso concedido a Ruta 2 (Admin y Cliente)', user: req.user });
  }),
);

module.exports = router;
