/**
 * Contrato esperado por SolicitudesService:
 *   findAll(filters) -> Promise<Solicitud[]>
 *   findById(id) -> Promise<Solicitud | null>
 *   create(data) -> Promise<Solicitud>
 *   update(id, data) -> Promise<Solicitud | null>
 *   patchEstado(id, estado) -> Promise<Solicitud | null>
 *   remove(id) -> Promise<boolean>
 *
 * Cualquier clase que respete este contrato puede sustituir a
 * SolicitudesRepository (por ejemplo, un repositorio en memoria para tests).
 */
export class SolicitudesRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async findAll({ estado, area_solicitante } = {}) {
    const conditions = [];
    const values = [];

    if (estado) {
      values.push(estado);
      conditions.push(`estado = $${values.length}`);
    }

    if (area_solicitante) {
      values.push(area_solicitante);
      conditions.push(`area_solicitante = $${values.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await this.pool.query(
      `SELECT id, titulo, area_solicitante, prioridad, costo_estimado, estado, creado_en, actualizado_en
       FROM solicitudes
       ${whereClause}
       ORDER BY creado_en DESC`,
      values
    );

    return rows;
  }

  async findById(id) {
    const { rows } = await this.pool.query(
      `SELECT id, titulo, area_solicitante, prioridad, costo_estimado, estado, creado_en, actualizado_en
       FROM solicitudes
       WHERE id = $1`,
      [id]
    );

    return rows[0] ?? null;
  }

  async create({ titulo, area_solicitante, prioridad, costo_estimado, estado }) {
    const { rows } = await this.pool.query(
      `INSERT INTO solicitudes (titulo, area_solicitante, prioridad, costo_estimado, estado)
       VALUES ($1, $2, $3, $4, COALESCE($5, 'registrada'))
       RETURNING id, titulo, area_solicitante, prioridad, costo_estimado, estado, creado_en, actualizado_en`,
      [titulo, area_solicitante, prioridad, costo_estimado, estado ?? null]
    );

    return rows[0];
  }

  async update(id, { titulo, area_solicitante, prioridad, costo_estimado, estado }) {
    const { rows } = await this.pool.query(
      `UPDATE solicitudes
       SET titulo = $1,
           area_solicitante = $2,
           prioridad = $3,
           costo_estimado = $4,
           estado = $5
       WHERE id = $6
       RETURNING id, titulo, area_solicitante, prioridad, costo_estimado, estado, creado_en, actualizado_en`,
      [titulo, area_solicitante, prioridad, costo_estimado, estado, id]
    );

    return rows[0] ?? null;
  }

  async patchEstado(id, estado) {
    const { rows } = await this.pool.query(
      `UPDATE solicitudes
       SET estado = $1
       WHERE id = $2
       RETURNING id, titulo, area_solicitante, prioridad, costo_estimado, estado, creado_en, actualizado_en`,
      [estado, id]
    );

    return rows[0] ?? null;
  }

  async remove(id) {
    const { rowCount } = await this.pool.query('DELETE FROM solicitudes WHERE id = $1', [id]);
    return rowCount > 0;
  }
}
