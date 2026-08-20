const { createProxyMiddleware } = require('http-proxy-middleware');
const { requireAccessTo } = require('../middleware/authMiddleware');
const {
  AUTH_SERVICE_URL,
  USUARIOS_SERVICE_URL,
  RESERVAS_SERVICE_URL,
  RESENAS_SERVICE_URL,
} = require('../config/env');

/**
 * Agrega X-User-Id / X-User-Role a la petición antes de reenviarla al
 * microservicio destino. Así cada servicio sabe "quién pregunta" sin
 * tener que volver a validar el JWT — el Gateway ya lo hizo.
 */
function inyectarIdentidad(proxyReq, req) {
  if (req.user) {
    proxyReq.setHeader('X-User-Id', req.user.id);
    proxyReq.setHeader('X-User-Role', req.user.role);
  }
}

function registerRoutes(app) {
  // --- Autenticación: pública (login/registro no requieren sesión previa) ---
  app.use(
    '/auth',
    createProxyMiddleware({
      target: AUTH_SERVICE_URL,
      changeOrigin: true,
      pathRewrite: { '^/auth': '/api/auth' },
    })
  );

  // --- Usuarios: requiere sesión + permiso sobre el recurso 'usuarios' ---
  app.use(
    '/usuarios',
    requireAccessTo('usuarios'),
    createProxyMiddleware({
      target: USUARIOS_SERVICE_URL,
      changeOrigin: true,
      pathRewrite: { '^/usuarios': '' },
      on: { proxyReq: inyectarIdentidad },
    })
  );

  // --- Reservas: requiere sesión + permiso sobre 'reservas' ---
  app.use(
    '/reservas',
    requireAccessTo('reservas'),
    createProxyMiddleware({
      target: RESERVAS_SERVICE_URL,
      changeOrigin: true,
      pathRewrite: { '^/reservas': '' },
      on: { proxyReq: inyectarIdentidad },
    })
  );

  // --- Reseñas: requiere sesión + permiso sobre 'resenas' ---
  app.use(
    '/resenas',
    requireAccessTo('resenas'),
    createProxyMiddleware({
      target: RESENAS_SERVICE_URL,
      changeOrigin: true,
      pathRewrite: { '^/resenas': '' },
      on: { proxyReq: inyectarIdentidad },
    })
  );

  // Nota: NO existe app.use('/pagos', ...) — Pagos solo es accesible
  // desde dentro de la red de Docker, directamente por Reservas.

  app.get('/health', (req, res) => res.json({ status: 'ok', service: 'api-gateway' }));
}

module.exports = { registerRoutes };
