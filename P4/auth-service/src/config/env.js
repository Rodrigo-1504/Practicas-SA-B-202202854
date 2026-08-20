require('dotenv').config();

const env = {
  port: process.env.PORT || 4000,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',

  databaseUrl: process.env.DATABASE_URL,
  dbSsl: process.env.DB_SSL === 'true',

  jwtSecret: process.env.JWT_SECRET,
  jwtLifetimeSeconds: parseInt(process.env.JWT_LIFETIME_SECONDS || '900', 10),
  jwtRefreshGraceSeconds: parseInt(process.env.JWT_REFRESH_GRACE_SECONDS || '300', 10),

  aesSecretKey: process.env.AES_SECRET_KEY,

  authorizationServiceUrl: process.env.AUTHORIZATION_SERVICE_URL,
  authzMaxRetries: parseInt(process.env.AUTHZ_MAX_RETRIES || '3', 10),
  authzBackoffBaseMs: parseInt(process.env.AUTHZ_BACKOFF_BASE_MS || '300', 10),
  authzTimeoutMs: parseInt(process.env.AUTHZ_TIMEOUT_MS || '2000', 10),
};

const requiredKeys = ['databaseUrl', 'jwtSecret', 'aesSecretKey', 'authorizationServiceUrl'];
for (const key of requiredKeys) {
  if (!env[key]) {
    console.warn(`[config] Advertencia: variable de entorno para "${key}" no está definida.`);
  }
}

module.exports = env;
