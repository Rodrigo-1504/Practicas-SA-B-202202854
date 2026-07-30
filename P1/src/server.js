import 'dotenv/config';
import { createApp } from './app.js';
import { createPool, checkDatabaseConnection } from './config/database.js';
import { SolicitudesRepository } from './repositories/solicitudes.repository.js';
import { SolicitudesService } from './services/solicitudes.service.js';
import { SolicitudesController } from './controllers/solicitudes.controller.js';
import { createSolicitudesRouter } from './routes/solicitudes.routes.js';

const PORT = process.env.PORT || 3000;

/**
 * Composition root: el único lugar del proyecto que conoce todas las
 * implementaciones concretas y las conecta entre sí. Todo lo demás
 * (controllers, services, repositories, app, routes) solo conoce
 * abstracciones/contratos recibidos por parámetro.
 */
async function main() {
  const pool = createPool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL !== 'false',
  });

  try {
    await checkDatabaseConnection(pool);
    console.log('Conexión a PostgreSQL (Supabase) verificada correctamente.');
  } catch (error) {
    console.error('No fue posible conectar a la base de datos:', error.message);
    process.exit(1);
  }

  const repository = new SolicitudesRepository(pool);
  const service = new SolicitudesService(repository);
  const controller = new SolicitudesController(service);
  const solicitudesRouter = createSolicitudesRouter(controller);

  const app = createApp({ solicitudesRouter });

  app.listen(PORT, () => {
    console.log(`API de solicitudes escuchando en http://localhost:${PORT}`);
  });
}

main();
