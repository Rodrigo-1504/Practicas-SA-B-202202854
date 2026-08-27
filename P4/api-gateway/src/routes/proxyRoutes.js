const { createProxyMiddleware } = require('http-proxy-middleware');
const env = require('../config/env');
const authenticate = require('../middleware/authenticate');
const requireAccessTo = require('../middleware/authorize');

/**
 * Agrega los headers de identidad que los microservicios de negocio
 * usan para aplicar sus reglas (p.ej. "Cliente solo ve sus propios
 * datos"). Se ejecuta justo antes de reenviar la petición.
 */
function injectIdentityHeaders(proxyReq, req) {
  if (req.user) {
    proxyReq.setHeader('X-User-Id', req.user.id);
    proxyReq.setHeader('X-User-Role', req.user.role);
  }
}

function buildProxy(target, pathRewrite) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite,
    onProxyReq: injectIdentityHeaders,
  });
}

function registerRoutes(app) {
  // Auth P2: pasa tal cual (login/register/logout/me). No se modifica
  // ni se le exige autenticación previa aquí; Auth P2 gestiona su propio
  // flujo (incluida la cookie httpOnly).
  app.use(
    '/api/auth',
    createProxyMiddleware({
      target: env.authServiceUrl,
      changeOrigin: true,
      pathRewrite: { '^/api/auth': '/api/auth' },
    }),
  );

  // Usuarios (protegido: cualquier usuario autenticado con acceso a 'usuarios')
  app.use(
    '/api/usuarios',
    authenticate,
    requireAccessTo('usuarios'),
    buildProxy(env.usuariosServiceUrl, { '^/api/usuarios': '' }),
  );

  // Reservas (protegido: acceso a 'reservas')
  app.use(
    '/api/reservas',
    authenticate,
    requireAccessTo('reservas'),
    buildProxy(env.reservasServiceUrl, { '^/api/reservas': '' }),
  );

  // Reseñas (protegido: acceso a 'resenas')
  app.use(
    '/api/resenas',
    authenticate,
    requireAccessTo('resenas'),
    buildProxy(env.resenasServiceUrl),
  );

  // Pagos: intencionalmente NO se expone. Solo es alcanzable
  // internamente desde reservas-service dentro de la red de Docker.
}

module.exports = registerRoutes;
