const { PERMISSIONS_MATRIX } = require('../config/permissionsMatrix');

/**
 * AuthorizationService: única responsabilidad = decidir si un rol
 * tiene permiso sobre un recurso. No sabe nada de JWT, HTTP ni de
 * cómo llega la petición (eso es responsabilidad del controller).
 */
class AuthorizationService {
  constructor(matrix = PERMISSIONS_MATRIX) {
    this.matrix = matrix;
  }

  isAllowed(role, resource) {
    const allowedResources = this.matrix[role];
    if (!allowedResources) return false;
    return allowedResources.includes(resource);
  }
}

module.exports = new AuthorizationService();
