require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 3004,
  DB_HOST: process.env.DB_HOST || 'resenas-db',
  DB_PORT: process.env.DB_PORT || 5432,
  DB_NAME: process.env.DB_NAME || 'resenas_db',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
