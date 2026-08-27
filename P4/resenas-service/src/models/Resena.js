const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db');

class Resena extends Model {}

Resena.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    hotelId: {
      type: DataTypes.STRING, // UUID del hotel en reservas-service (otra BD)
      allowNull: false,
    },
    calificacion: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: 1, max: 5 },
    },
    comentario: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  {
    sequelize,
    modelName: 'Resena',
    tableName: 'resenas',
    timestamps: true,
  },
);

module.exports = Resena;
