const Perfil = require('../models/Perfil');

/**
 * PerfilRepository: única responsabilidad = persistencia de perfiles.
 * Los resolvers de GraphQL nunca hablan con Sequelize directamente.
 */
class PerfilRepository {
  async findByUserId(userId) {
    return Perfil.findOne({ where: { userId } });
  }

  async findAll() {
    return Perfil.findAll();
  }

  async upsert(userId, data) {
    const [perfil] = await Perfil.upsert(
      { userId, ...data },
      { returning: true },
    );
    return perfil;
  }
}

module.exports = new PerfilRepository();
