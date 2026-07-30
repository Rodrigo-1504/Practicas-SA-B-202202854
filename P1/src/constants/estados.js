export const ESTADOS_VALIDOS = ['registrada', 'en_proceso', 'completada', 'cancelada'];

// Estados desde los cuales ya no se permite transicionar (regla de negocio).
export const ESTADOS_FINALES = ['completada', 'cancelada'];
