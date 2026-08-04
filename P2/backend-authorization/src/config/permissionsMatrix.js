/**
 * Matriz de permisos por rol y recurso.
 * Mantenerla separada permite agregar roles/recursos nuevos sin tocar
 * la lógica de evaluación (principio Open/Closed).
 */
const PERMISSIONS_MATRIX = {
  Admin: ['route1', 'route2'],
  Cliente: ['route2'],
};

module.exports = { PERMISSIONS_MATRIX };
