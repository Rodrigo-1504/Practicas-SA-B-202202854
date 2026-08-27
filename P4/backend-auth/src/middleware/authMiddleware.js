const jwtService = require('../services/jwtService');
const userRepository = require('../repositories/userRepository');
const authService = require('../services/authService');
const { COOKIE_NAME, cookieOptions } = require('../controllers/authController');

/**
 * Middleware de autenticación:
 * 1. Lee el JWT de la cookie HTTP-only (nunca de un header visible/localStorage).
 * 2. Si es válido -> continúa.
 * 3. Si expiró pero sigue dentro del periodo de gracia -> emite uno nuevo
 *    automáticamente y lo vuelve a setear en la cookie (renovación transparente).
 * 4. Si expiró fuera del periodo de gracia, o el token es inválido -> 401.
 */
async function authenticate(req, res, next) {
  const token = req.cookies?.[COOKIE_NAME];

  if (!token) {
    return res.status(401).json({ error: 'No autenticado: falta token' });
  }

  const { valid, expired, withinGracePeriod, payload } = jwtService.verify(token);

  if (valid) {
    req.user = { id: payload.sub, role: payload.role };
    return next();
  }

  if (expired && withinGracePeriod) {
    const user = await userRepository.findById(payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Usuario ya no existe' });
    }

    const newToken = authService.issueTokenForUser(user);
    res.cookie(COOKIE_NAME, newToken, cookieOptions());

    req.user = { id: user.id, role: user.role };
    return next();
  }

  return res.status(401).json({ error: 'Sesión expirada, inicia sesión nuevamente' });
}

module.exports = authenticate;
