import { Router } from 'express';
import { validateRequest } from '../middlewares/validateRequest.js';
import {
  validarCreacion,
  validarActualizacionCompleta,
  validarActualizacionEstado,
  validarId,
  validarFiltrosListado,
} from '../validators/solicitud.validator.js';

/**
 * Fábrica de rutas: recibe un controller ya construido en lugar de crearlo.
 * Este archivo pasa a ser puramente declarativo -- describe qué URL invoca
 * qué handler -- y ya no conoce Pool, repository ni service. La composición
 * de esas piezas ahora vive únicamente en server.js (composition root).
 */
export function createSolicitudesRouter(controller) {
  const router = Router();

  router.get('/', validarFiltrosListado, validateRequest, controller.listar);
  router.get('/:id', validarId, validateRequest, controller.obtener);
  router.post('/', validarCreacion, validateRequest, controller.crear);
  router.put('/:id', validarActualizacionCompleta, validateRequest, controller.reemplazar);
  router.patch(
    '/:id/estado',
    validarActualizacionEstado,
    validateRequest,
    controller.actualizarEstado
  );
  router.delete('/:id', validarId, validateRequest, controller.eliminar);

  return router;
}
