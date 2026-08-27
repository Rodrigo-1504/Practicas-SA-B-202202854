const axios = require('axios');
const env = require('../config/env');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mismo patrón que authorizationClient.js de Auth P2: pregunta
 * "¿este rol puede acceder a este recurso?" con reintentos y
 * backoff exponencial. Fail-closed: si no hay respuesta, se niega.
 */
async function checkAccess(role, resource) {
  for (let attempt = 1; attempt <= env.authzMaxRetries; attempt++) {
    try {
      const response = await axios.post(
        env.authorizationServiceUrl,
        { role, resource },
        { timeout: env.authzTimeoutMs },
      );
      return response.data.allowed === true;
    } catch (err) {
      const isLastAttempt = attempt === env.authzMaxRetries;
      if (isLastAttempt) {
        console.error(
          `[gateway] authorization-service no disponible tras ${env.authzMaxRetries} intentos:`,
          err.message,
        );
        return false;
      }
      const delay = env.authzBackoffBaseMs * Math.pow(2, attempt - 1);
      await sleep(delay);
    }
  }
  return false;
}

/**
 * Middleware factory: requireAccessTo('reservas') protege una ruta
 * del Gateway usando el mismo microservicio de autorización que ya
 * usa Auth P2 para sus propias rutas protegidas.
 */
function requireAccessTo(resource) {
  return async function (req, res, next) {
    const { role } = req.user; // ya poblado por authenticate

    const allowed = await checkAccess(role, resource);

    if (!allowed) {
      return res.status(403).json({ error: 'Acceso denegado para tu rol' });
    }

    return next();
  };
}

module.exports = requireAccessTo;
