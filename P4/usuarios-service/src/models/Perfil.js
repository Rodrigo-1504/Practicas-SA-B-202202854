const { DataTypes, Model } = require('sequelize');
const sequelize = require('../config/db');

/**
 * Perfil: extiende la información del usuario autenticado (que vive
 * en la BD de Auth P2). No duplicamos credenciales ni email; solo
 * guardamos userId como referencia lógica (no FK física, porque es
 * otra base de datos/servicio).
 */
class Perfil extends Model {}

Perfil.init(
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      unique: true,
    },
    telefono: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    direccion: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    preferencias: {
      type: DataTypes.STRING,
      allowNull: true,
    },
  },
  {
    sequelize,
    modelName: 'Perfil',
    tableName: 'perfiles',
    timestamps: true,
  },
);

module.exports = Perfil;
