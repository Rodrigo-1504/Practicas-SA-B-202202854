const axios = require('axios');
const {
  AUTH_SERVICE_URL,
  AUTHORIZATION_SERVICE_URL,
  AUTHZ_RETRY_ATTEMPTS,
  AUTHZ_RETRY_BACKOFF_MS,
} = require('../config/env');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Pregunta a backend-auth quién es el dueño de la cookie actual.
async function obtenerUsuarioActual(cookieHeader) {
  const respuesta = await axios.get(`${AUTH_SERVICE_URL}/api/auth/me`, {
    headers: { Cookie: cookieHeader },
    timeout: 3000,
  });
  return respuesta.data.user; // { id, role }
}

/*
 * Pregunta a backend-authorization si ese rol puede acceder a ese recurso.
 * Con retry + backoff exponencial
 */
async function verificarPermiso(role, resource) {
  let ultimoError;

  for (let intento = 1; intento <= AUTHZ_RETRY_ATTEMPTS; intento++) {
    try {
      const respuesta = await axios.post(
        `${AUTHORIZATION_SERVICE_URL}/api/authorize`,
        { role, resource },
        { timeout: 2000 }
      );
      return respuesta.data.allowed === true;
    } catch (error) {
      ultimoError = error;
      if (intento === AUTHZ_RETRY_ATTEMPTS) break;
      await sleep(AUTHZ_RETRY_BACKOFF_MS * Math.pow(2, intento - 1));
    }
  }

  console.error('[gateway] no se pudo contactar authorization-service:', ultimoError?.message);
  return false; // fail-closed: ante fallo persistente, se deniega el acceso
}

/**
 * Middleware factory: requireAccessTo('usuarios') protege una ruta del
 * Gateway completa (misma idea que requireAccessTo en tu backend-auth,
 * pero aplicada a nivel de Gateway para los microservicios de negocio).
 */
function requireAccessTo(resource) {
  return async function (req, res, next) {
    const cookieHeader = req.headers.cookie;

    if (!cookieHeader) {
      return res.status(401).json({ error: 'No hay sesión activa' });
    }

    let usuario;
    try {
      usuario = await obtenerUsuarioActual(cookieHeader);
    } catch (error) {
      const status = error.response?.status || 503;
      const mensaje =
        status === 503 ? 'Servicio de autenticación no disponible' : 'Sesión inválida o expirada';
      return res.status(status).json({ error: mensaje });
    }

    const permitido = await verificarPermiso(usuario.role, resource);
    if (!permitido) {
      return res.status(403).json({ error: 'Acceso denegado para tu rol' });
    }

    req.user = usuario;
    next();
  };
}

module.exports = { requireAccessTo };
