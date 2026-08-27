function errorHandler(err, req, res, next) {
  console.error('[resenas-service]', err);
  res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = errorHandler;
