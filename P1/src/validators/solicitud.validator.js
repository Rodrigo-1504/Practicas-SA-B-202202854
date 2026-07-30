import { body, param, query } from 'express-validator';

const ESTADOS_VALIDOS = ['registrada', 'en_proceso', 'completada', 'cancelada'];

const idValidator = param('id').isUUID().withMessage('El id debe ser un UUID válido');

const camposBase = [
  body('titulo')
    .trim()
    .notEmpty()
    .withMessage('El título es obligatorio')
    .isLength({ min: 3, max: 150 })
    .withMessage('El título debe tener entre 3 y 150 caracteres'),
  body('area_solicitante')
    .trim()
    .notEmpty()
    .withMessage('El área solicitante es obligatoria')
    .isLength({ min: 2, max: 100 })
    .withMessage('El área solicitante debe tener entre 2 y 100 caracteres'),
  body('prioridad')
    .isInt({ min: 1, max: 5 })
    .withMessage('La prioridad debe ser un entero entre 1 y 5')
    .toInt(),
  body('costo_estimado')
    .isFloat({ min: 0 })
    .withMessage('El costo estimado debe ser un número mayor o igual a 0')
    .toFloat(),
];

export const validarCreacion = [
  ...camposBase,
  body('estado')
    .optional()
    .isIn(ESTADOS_VALIDOS)
    .withMessage(`El estado debe ser uno de: ${ESTADOS_VALIDOS.join(', ')}`),
];

export const validarActualizacionCompleta = [
  idValidator,
  ...camposBase,
  body('estado')
    .isIn(ESTADOS_VALIDOS)
    .withMessage(`El estado debe ser uno de: ${ESTADOS_VALIDOS.join(', ')}`),
];

export const validarActualizacionEstado = [
  idValidator,
  body('estado')
    .notEmpty()
    .withMessage('El estado es obligatorio')
    .isIn(ESTADOS_VALIDOS)
    .withMessage(`El estado debe ser uno de: ${ESTADOS_VALIDOS.join(', ')}`),
];

export const validarId = [idValidator];

export const validarFiltrosListado = [
  query('estado').optional().isIn(ESTADOS_VALIDOS),
  query('area_solicitante').optional().trim().isLength({ min: 1, max: 100 }),
];
