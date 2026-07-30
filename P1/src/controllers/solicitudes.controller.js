export class SolicitudesController {
  /** @param {import('../services/solicitudes.service.js').SolicitudesService} service */
  constructor(service) {
    this.service = service;
  }

  // Class fields con arrow function: se auto-vinculan a la instancia,
  // por lo que pueden pasarse directamente a Express (router.get('/', controller.listar))
  // sin necesidad de bindear manualmente cada método en el constructor.

  listar = async (req, res, next) => {
    try {
      const { estado, area_solicitante } = req.query;
      const solicitudes = await this.service.listar({ estado, area_solicitante });
      res.status(200).json(solicitudes);
    } catch (error) {
      next(error);
    }
  };

  obtener = async (req, res, next) => {
    try {
      const solicitud = await this.service.obtenerPorId(req.params.id);
      res.status(200).json(solicitud);
    } catch (error) {
      next(error);
    }
  };

  crear = async (req, res, next) => {
    try {
      const nueva = await this.service.registrar(req.body);
      res.status(201).json(nueva);
    } catch (error) {
      next(error);
    }
  };

  reemplazar = async (req, res, next) => {
    try {
      const actualizada = await this.service.actualizar(req.params.id, req.body);
      res.status(200).json(actualizada);
    } catch (error) {
      next(error);
    }
  };

  actualizarEstado = async (req, res, next) => {
    try {
      const actualizada = await this.service.actualizarEstado(req.params.id, req.body.estado);
      res.status(200).json(actualizada);
    } catch (error) {
      next(error);
    }
  };

  eliminar = async (req, res, next) => {
    try {
      await this.service.eliminar(req.params.id);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  };
}
