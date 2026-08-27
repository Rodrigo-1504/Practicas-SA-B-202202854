// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  if (statusCode === 500) {
    console.error('[errorHandler]', err);
  }
  res.status(statusCode).json({ error: err.message || 'Error interno del servidor' });
}

module.exports = errorHandler;
