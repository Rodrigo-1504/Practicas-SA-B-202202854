const pool = require('../config/db');
const cryptoService = require('../services/cryptoService');
const User = require('../models/User');

/**
 * UserRepository: única responsabilidad = persistencia de usuarios.
 * Los controllers/services de negocio nunca escriben SQL directamente
 * (Dependency Inversion: dependen de esta abstracción, no de pg).
 */
class UserRepository {
  async create({ firstName, lastName, email, passwordHash, role }) {
    const encryptedEmail = cryptoService.encrypt(email);
    const emailHash = cryptoService.hashForLookup(email);

    const query = `
      INSERT INTO users (first_name, last_name, email, email_hash, password_hash, role)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, first_name, last_name, email, role, created_at
    `;
    const values = [firstName, lastName, encryptedEmail, emailHash, passwordHash, role];

    const { rows } = await pool.query(query, values);
    return this._toUserWithPassword(rows[0], passwordHash);
  }

  async findByEmail(email) {
    const emailHash = cryptoService.hashForLookup(email);
    const query = `SELECT * FROM users WHERE email_hash = $1 LIMIT 1`;
    const { rows } = await pool.query(query, [emailHash]);

    if (rows.length === 0) return null;
    return this._toUserWithPassword(rows[0], rows[0].password_hash);
  }

  async findById(id) {
    const query = `SELECT * FROM users WHERE id = $1 LIMIT 1`;
    const { rows } = await pool.query(query, [id]);

    if (rows.length === 0) return null;
    return this._rowToUser(rows[0]);
  }

  _rowToUser(row) {
    return new User({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      email: cryptoService.decrypt(row.email),
      role: row.role,
      createdAt: row.created_at,
    });
  }

  _toUserWithPassword(row, passwordHash) {
    const user = this._rowToUser(row);
    user.passwordHash = passwordHash;
    return user;
  }
}

module.exports = new UserRepository();
