const authorizationClient = require('../services/authorizationClient');

/**
 * Middleware factory: requireAccessTo('route1') protege un endpoint
 * delegando la decisión de acceso al microservicio de autorización
 * (desacoplado), no evaluando roles localmente.
 */
function requireAccessTo(resource) {
  return async function (req, res, next) {
    const { role } = req.user; // ya poblado por authMiddleware

    const allowed = await authorizationClient.checkAccess(role, resource);

    if (!allowed) {
      return res.status(403).json({ error: 'Acceso denegado para tu rol' });
    }

    return next();
  };
}

module.exports = requireAccessTo;
