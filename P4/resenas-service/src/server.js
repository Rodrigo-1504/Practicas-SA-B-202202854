const env = require('./config/env');
const sequelize = require('./config/db');
const app = require('./app');

async function main() {
  await sequelize.authenticate();
  await sequelize.sync(); // crea la tabla 'resenas' si no existe

  app.listen(env.port, () => {
    console.log(`[resenas-service] escuchando en puerto ${env.port}`);
  });
}

main().catch((err) => {
  console.error('[resenas-service] error al iniciar:', err);
  process.exit(1);
});
