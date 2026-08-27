function validateCreateResena(body) {
  const errors = [];

  if (!body.hotelId || typeof body.hotelId !== 'string') {
    errors.push('hotelId es requerido');
  }

  const calificacion = Number(body.calificacion);
  if (!Number.isInteger(calificacion) || calificacion < 1 || calificacion > 5) {
    errors.push('calificacion debe ser un entero entre 1 y 5');
  }

  if (!body.comentario || typeof body.comentario !== 'string' || body.comentario.trim() === '') {
    errors.push('comentario es requerido');
  }

  return { valid: errors.length === 0, errors };
}

module.exports = { validateCreateResena };
