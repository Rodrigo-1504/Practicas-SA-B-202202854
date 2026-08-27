const jwt = require('jsonwebtoken');
const env = require('../config/env');

/**
 * JwtService: única responsabilidad = todo lo relacionado a firmar/
 * verificar/decidir renovación de JWT. El middleware y los
 * controllers no conocen la librería jsonwebtoken directamente.
 */
class JwtService {
  sign(payload) {
    return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtLifetimeSeconds });
  }

  /**
   * Verifica el token. Si expiró, calcula si sigue dentro del
   * periodo de gracia para permitir renovación automática.
   * Retorna: { valid, expired, withinGracePeriod, payload }
   */
  verify(token) {
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      return { valid: true, expired: false, withinGracePeriod: false, payload };
    } catch (err) {
      if (err.name !== 'TokenExpiredError') {
        return { valid: false, expired: false, withinGracePeriod: false, payload: null };
      }

      const payload = jwt.decode(token);
      const nowSeconds = Math.floor(Date.now() / 1000);
      const secondsSinceExpiry = nowSeconds - payload.exp;
      const withinGracePeriod = secondsSinceExpiry <= env.jwtRefreshGraceSeconds;

      return { valid: false, expired: true, withinGracePeriod, payload };
    }
  }
}

module.exports = new JwtService();
