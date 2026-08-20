require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 3003,
  DB_HOST: process.env.DB_HOST || 'usuarios-db',
  DB_PORT: process.env.DB_PORT || 5432,
  DB_NAME: process.env.DB_NAME || 'usuarios_db',
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
};
