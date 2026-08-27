const axios = require('axios');
const env = require('../config/env');

/**
 * El Gateway NO valida el JWT por su cuenta (eso ya lo hace Auth P2,
 * incluyendo la renovación transparente dentro del periodo de gracia).
 * Simplemente reenvía la cookie del cliente a GET /api/auth/me y
 * confía en la respuesta. Si Auth P2 renovó el token, propaga el
 * nuevo Set-Cookie de vuelta al cliente.
 */
async function authenticate(req, res, next) {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) {
    return res.status(401).json({ error: 'No autenticado: falta cookie de sesión' });
  }

  try {
    const response = await axios.get(`${env.authServiceUrl}/api/auth/me`, {
      headers: { cookie: cookieHeader },
      timeout: env.authzTimeoutMs,
    });

    // Si Auth P2 renovó el token (periodo de gracia), reenvía el nuevo Set-Cookie
    const setCookie = response.headers['set-cookie'];
    if (setCookie) {
      res.setHeader('Set-Cookie', setCookie);
    }

    req.user = response.data.user; // { id, role }
    return next();
  } catch (err) {
    if (err.response) {
      return res.status(err.response.status).json(err.response.data);
    }
    console.error('[gateway] auth-service no disponible:', err.message);
    return res.status(503).json({ error: 'Servicio de autenticación no disponible' });
  }
}

module.exports = authenticate;
