/**
 * Valida el body de POST /resenas antes de llegar al controlador.
 * Mantiene el controlador enfocado solo en la lógica de negocio.
 */
function validarResena(req, res, next) {
  const { userId, hotelId, calificacion, comentario } = req.body;

  if (!userId || !hotelId) {
    return res.status(400).json({ error: 'userId y hotelId son obligatorios' });
  }

  if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
    return res.status(400).json({ error: 'La calificación debe ser un entero entre 1 y 5' });
  }

  if (!comentario || comentario.trim().length === 0) {
    return res.status(400).json({ error: 'El comentario es obligatorio' });
  }

  next();
}

module.exports = { validarResena };
