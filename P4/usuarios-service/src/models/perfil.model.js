const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Perfil: datos extendidos del huésped.
 * userId referencia al usuario creado en el servicio de Auth (Práctica 2),
 * pero NO hay clave foránea real entre bases de datos distintas —
 * es una referencia lógica, típica en arquitecturas de microservicios.
 */
const Perfil = sequelize.define('Perfil', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    unique: true,
  },
  telefono: DataTypes.STRING,
  direccion: DataTypes.STRING,
  fechaNacimiento: DataTypes.DATEONLY,
  preferencias: DataTypes.TEXT,
});

module.exports = Perfil;
