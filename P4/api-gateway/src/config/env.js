/**
 * Carga y centraliza las variables de entorno del API Gateway.
 * Todas las URLs de los microservicios se configuran aquí para que
 * nunca queden "hardcodeadas" dentro de las rutas.
 */
require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 8080,

  // URLs internas de cada microservicio (nombres de servicio en docker-compose)
  AUTH_SERVICE_URL: process.env.AUTH_SERVICE_URL || 'http://auth-service:4000',
  AUTHORIZATION_SERVICE_URL: process.env.AUTHORIZATION_SERVICE_URL || 'http://authorization-service:4001',
  USUARIOS_SERVICE_URL: process.env.USUARIOS_SERVICE_URL || 'http://usuarios-service:3003',
  RESERVAS_SERVICE_URL: process.env.RESERVAS_SERVICE_URL || 'http://reservas-service:5000',
  RESENAS_SERVICE_URL: process.env.RESENAS_SERVICE_URL || 'http://resenas-service:3004',

  // Configuración de reintentos hacia el servicio de autorización
  AUTHZ_RETRY_ATTEMPTS: parseInt(process.env.AUTHZ_RETRY_ATTEMPTS || '3', 10),
  AUTHZ_RETRY_BACKOFF_MS: parseInt(process.env.AUTHZ_RETRY_BACKOFF_MS || '300', 10),
};
