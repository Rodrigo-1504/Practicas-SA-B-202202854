import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';

/**
 * Fábrica de la aplicación Express. Recibe el router ya ensamblado por
 * parámetro (Dependency Inversion): no importa nada relacionado con
 * Postgres/Supabase, por lo que puede probarse con supertest usando un
 * router de prueba, sin base de datos real.
 */
export function createApp({ solicitudesRouter }) {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '100kb' })); // limita el payload para mitigar abuso

  app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

  app.use('/api/solicitudes', solicitudesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
