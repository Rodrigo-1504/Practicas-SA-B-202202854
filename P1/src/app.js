import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { solicitudesRouter } from './routes/solicitudes.routes.js';
import { notFoundHandler, errorHandler } from './middlewares/errorHandler.js';

export const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' })); // limita el payload para mitigar abuso

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use('/api/solicitudes', solicitudesRouter);

app.use(notFoundHandler);
app.use(errorHandler);
