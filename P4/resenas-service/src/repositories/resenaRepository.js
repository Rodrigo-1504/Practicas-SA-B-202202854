const Resena = require('../models/Resena');

class ResenaRepository {
  async create(data) {
    return Resena.create(data);
  }

  async findByHotel(hotelId) {
    return Resena.findAll({ where: { hotelId }, order: [['createdAt', 'DESC']] });
  }

  async findByUser(userId) {
    return Resena.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });
  }

  async findAll() {
    return Resena.findAll({ order: [['createdAt', 'DESC']] });
  }

  async findById(id) {
    return Resena.findByPk(id);
  }

  async delete(resena) {
    return resena.destroy();
  }
}

module.exports = new ResenaRepository();
