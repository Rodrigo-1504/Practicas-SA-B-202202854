const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/**
 * Reseña: calificación y comentario de un usuario sobre un hotel.
 * userId y hotelId son referencias lógicas a otros servicios
 * (Auth y Reservas respectivamente), sin FK real entre bases distintas.
 */
const Resena = sequelize.define('Resena', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
  },
  hotelId: {
    type: DataTypes.UUID,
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
    validate: { notEmpty: true },
  },
  fecha: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

module.exports = Resena;
