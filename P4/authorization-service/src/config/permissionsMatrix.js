/**
 * Matriz de permisos por rol y recurso.
 * Mantenerla separada permite agregar roles/recursos nuevos sin tocar
 * la lógica de evaluación (principio Open/Closed).
 *
 * Nota sobre 'propio vs todo': esta matriz solo decide si el rol puede
 * entrar al recurso (al microservicio). La regla de negocio "Cliente solo
 * ve/edita lo suyo, Admin ve todo" se aplica DENTRO de cada microservicio
 * (usuarios-service, reservas-service, resenas-service), usando los headers
 * X-User-Id / X-User-Role que el API Gateway reenvía en cada petición.
 */
const PERMISSIONS_MATRIX = {
  Admin: ['route1', 'route2', 'usuarios', 'reservas', 'resenas'],
  Cliente: ['route2', 'usuarios', 'reservas', 'resenas'],
};

module.exports = { PERMISSIONS_MATRIX };
