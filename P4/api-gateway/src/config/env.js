require('dotenv').config();

const env = {
  port: process.env.PORT || 8080,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',

  // Auth P2 (ya existe, no se modifica)
  authServiceUrl: process.env.AUTH_SERVICE_URL || 'http://auth-service:4000',

  // Microservicio de autorización de P2 (mismo contrato que ya usa backend-auth)
  authorizationServiceUrl:
    process.env.AUTHORIZATION_SERVICE_URL || 'http://authorization-service:4001/api/authorize',

  // Microservicios de negocio de esta práctica
  usuariosServiceUrl: process.env.USUARIOS_SERVICE_URL || 'http://usuarios-service:4001',
  reservasServiceUrl: process.env.RESERVAS_SERVICE_URL || 'http://reservas-service:5001',
  resenasServiceUrl: process.env.RESENAS_SERVICE_URL || 'http://resenas-service:4002',

  authzMaxRetries: parseInt(process.env.AUTHZ_MAX_RETRIES || '3', 10),
  authzBackoffBaseMs: parseInt(process.env.AUTHZ_BACKOFF_BASE_MS || '300', 10),
  authzTimeoutMs: parseInt(process.env.AUTHZ_TIMEOUT_MS || '2000', 10),
};

module.exports = env;
