const env = require('./config/env');
const sequelize = require('./config/db');
const createApp = require('./app');

async function main() {
  await sequelize.authenticate();
  await sequelize.sync(); // crea la tabla 'perfiles' si no existe

  const app = await createApp();

  app.listen(env.port, () => {
    console.log(`[usuarios-service] escuchando en puerto ${env.port}`);
  });
}

main().catch((err) => {
  console.error('[usuarios-service] error al iniciar:', err);
  process.exit(1);
});
