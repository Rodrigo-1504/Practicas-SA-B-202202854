require('dotenv').config();

const env = {
  port: process.env.PORT || 4001,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
};

const requiredKeys = ['databaseUrl'];
for (const key of requiredKeys) {
  if (!env[key]) {
    console.warn(`[config] Advertencia: variable de entorno para "${key}" no está definida.`);
  }
}

module.exports = env;
