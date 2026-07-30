import { ApiError } from '../utils/ApiError.js';

const ESTADOS_VALIDOS = ['registrada', 'en_proceso', 'completada', 'cancelada'];

export class SolicitudesService {
  /** @param {import('../repositories/solicitudes.repository.js').SolicitudesRepository} repository */
  constructor(repository) {
    this.repository = repository;
  }

  async listar(filtros) {
    return this.repository.findAll(filtros);
  }

  async obtenerPorId(id) {
    const solicitud = await this.repository.findById(id);
    if (!solicitud) {
      throw ApiError.notFound(`No existe una solicitud con id ${id}`);
    }
    return solicitud;
  }

  async registrar(datos) {
    return this.repository.create(datos);
  }

  async actualizar(id, datos) {
    const actualizada = await this.repository.update(id, datos);
    if (!actualizada) {
      throw ApiError.notFound(`No existe una solicitud con id ${id}`);
    }
    return actualizada;
  }

  async actualizarEstado(id, estado) {
    if (!ESTADOS_VALIDOS.includes(estado)) {
      throw ApiError.badRequest(`Estado inválido. Valores permitidos: ${ESTADOS_VALIDOS.join(', ')}`);
    }

    const actual = await this.repository.findById(id);
    if (!actual) {
      throw ApiError.notFound(`No existe una solicitud con id ${id}`);
    }

    if (actual.estado === 'cancelada' || actual.estado === 'completada') {
      throw ApiError.conflict(
        `No se puede modificar el estado de una solicitud ya '${actual.estado}'`
      );
    }

    return this.repository.patchEstado(id, estado);
  }

  async eliminar(id) {
    const eliminada = await this.repository.remove(id);
    if (!eliminada) {
      throw ApiError.notFound(`No existe una solicitud con id ${id}`);
    }
  }
}
