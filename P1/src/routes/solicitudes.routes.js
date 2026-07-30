import { Router } from 'express';
import { pool } from '../config/database.js';
import { SolicitudesRepository } from '../repositories/solicitudes.repository.js';
import { SolicitudesService } from '../services/solicitudes.service.js';
import { SolicitudesController } from '../controllers/solicitudes.controller.js';
import { validateRequest } from '../middlewares/validateRequest.js';
import {
  validarCreacion,
  validarActualizacionCompleta,
  validarActualizacionEstado,
  validarId,
  validarFiltrosListado,
} from '../validators/solicitud.validator.js';

const repository = new SolicitudesRepository(pool);
const service = new SolicitudesService(repository);
const controller = new SolicitudesController(service);

export const solicitudesRouter = Router();

solicitudesRouter.get('/', validarFiltrosListado, validateRequest, controller.listar);
solicitudesRouter.get('/:id', validarId, validateRequest, controller.obtener);
solicitudesRouter.post('/', validarCreacion, validateRequest, controller.crear);
solicitudesRouter.put('/:id', validarActualizacionCompleta, validateRequest, controller.reemplazar);
solicitudesRouter.patch(
  '/:id/estado',
  validarActualizacionEstado,
  validateRequest,
  controller.actualizarEstado
);
solicitudesRouter.delete('/:id', validarId, validateRequest, controller.eliminar);
