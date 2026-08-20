const Resena = require('../models/resena.model');

/**
 * Extrae la identidad que reenvía el API Gateway (ya validada).
 */
function identidadDesde(req) {
  return {
    userId: req.headers['x-user-id'],
    role: req.headers['x-user-role'],
  };
}

async function crearResena(req, res) {
  const { userId: solicitanteId } = identidadDesde(req);
  const { userId, hotelId, calificacion, comentario } = req.body;

  // Un Cliente solo puede publicar reseñas a su propio nombre
  if (userId !== solicitanteId) {
    return res.status(403).json({ error: 'No puedes crear una reseña a nombre de otro usuario' });
  }

  const resena = await Resena.create({ userId, hotelId, calificacion, comentario });
  res.status(201).json(resena);
}

async function listarPorHotel(req, res) {
  // Público para cualquier usuario autenticado: ver reseñas de un hotel no es dato sensible
  const { hotelId } = req.params;
  const resenas = await Resena.findAll({ where: { hotelId }, order: [['fecha', 'DESC']] });
  res.json(resenas);
}

async function listarPorUsuario(req, res) {
  const { userId: solicitanteId, role } = identidadDesde(req);
  const { userId } = req.params;

  if (role !== 'Admin' && userId !== solicitanteId) {
    return res.status(403).json({ error: 'Solo puedes ver tus propias reseñas' });
  }

  const resenas = await Resena.findAll({ where: { userId }, order: [['fecha', 'DESC']] });
  res.json(resenas);
}

async function eliminarResena(req, res) {
  const { userId: solicitanteId, role } = identidadDesde(req);
  const { id } = req.params;

  const resena = await Resena.findByPk(id);
  if (!resena) {
    return res.status(404).json({ error: 'Reseña no encontrada' });
  }

  if (role !== 'Admin' && resena.userId !== solicitanteId) {
    return res.status(403).json({ error: 'Solo puedes eliminar tus propias reseñas' });
  }

  await resena.destroy();
  res.status(204).send();
}

module.exports = { crearResena, listarPorHotel, listarPorUsuario, eliminarResena };
