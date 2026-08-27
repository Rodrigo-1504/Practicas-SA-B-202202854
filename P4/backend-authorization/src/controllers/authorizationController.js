const authorizationService = require('../services/authorizationService');

const SIMULATED_FAILURE_RATE = parseFloat(process.env.SIMULATED_FAILURE_RATE || '0');

/**
 * POST /api/authorize
 * body: { role: 'Admin' | 'Cliente', resource: 'route1' | 'route2' }
 * -> { allowed: boolean }
 *
 * El fallo simulado permite validar en backend-auth el ciclo de
 * reintentos (retry loop) con backoff exigido por el enunciado,
 * sin depender de apagar el servicio manualmente.
 */
function authorize(req, res) {
  if (Math.random() < SIMULATED_FAILURE_RATE) {
    return res.status(503).json({ error: 'Servicio de autorización no disponible temporalmente' });
  }

  const { role, resource } = req.body;

  if (!role || !resource) {
    return res.status(400).json({ error: 'role y resource son requeridos' });
  }

  const allowed = authorizationService.isAllowed(role, resource);
  return res.status(200).json({ allowed });
}

function healthCheck(req, res) {
  res.status(200).json({ status: 'ok' });
}

module.exports = { authorize, healthCheck };
