import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { detalles: err.details } : {}),
    });
  }

  // Error inesperado: no exponemos detalles internos (stack, mensaje de pg, etc.) al cliente.
  console.error('Error no controlado:', err);
  res.status(500).json({ error: 'Error interno del servidor' });
}
