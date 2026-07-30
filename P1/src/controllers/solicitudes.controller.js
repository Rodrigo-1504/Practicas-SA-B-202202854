export class SolicitudesController {
  /** @param {import('../services/solicitudes.service.js').SolicitudesService} service */
  constructor(service) {
    this.service = service;

    // Bind para poder pasar los métodos directamente a Express sin perder "this".
    this.listar = this.listar.bind(this);
    this.obtener = this.obtener.bind(this);
    this.crear = this.crear.bind(this);
    this.reemplazar = this.reemplazar.bind(this);
    this.actualizarEstado = this.actualizarEstado.bind(this);
    this.eliminar = this.eliminar.bind(this);
  }

  async listar(req, res, next) {
    try {
      const { estado, area_solicitante } = req.query;
      const solicitudes = await this.service.listar({ estado, area_solicitante });
      res.status(200).json(solicitudes);
    } catch (error) {
      next(error);
    }
  }

  async obtener(req, res, next) {
    try {
      const solicitud = await this.service.obtenerPorId(req.params.id);
      res.status(200).json(solicitud);
    } catch (error) {
      next(error);
    }
  }

  async crear(req, res, next) {
    try {
      const nueva = await this.service.registrar(req.body);
      res.status(201).json(nueva);
    } catch (error) {
      next(error);
    }
  }

  async reemplazar(req, res, next) {
    try {
      const actualizada = await this.service.actualizar(req.params.id, req.body);
      res.status(200).json(actualizada);
    } catch (error) {
      next(error);
    }
  }

  async actualizarEstado(req, res, next) {
    try {
      const actualizada = await this.service.actualizarEstado(req.params.id, req.body.estado);
      res.status(200).json(actualizada);
    } catch (error) {
      next(error);
    }
  }

  async eliminar(req, res, next) {
    try {
      await this.service.eliminar(req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
