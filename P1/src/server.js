import 'dotenv/config';
import { app } from './app.js';
import { checkDatabaseConnection } from './config/database.js';

const PORT = process.env.PORT || 3000;

async function main() {
  try {
    await checkDatabaseConnection();
    console.log('Conexión a PostgreSQL (Supabase) verificada correctamente.');
  } catch (error) {
    console.error('No fue posible conectar a la base de datos:', error.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`API de solicitudes escuchando en http://localhost:${PORT}`);
  });
}

main();
