const bcrypt = require('bcryptjs');
const userRepository = require('../repositories/userRepository');
const jwtService = require('./jwtService');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;

/**
 * AuthService: orquesta el caso de uso de registro y login.
 * Depende de abstracciones (userRepository, jwtService), no de
 * detalles de implementación como PostgreSQL o jsonwebtoken directo.
 */
class AuthService {
  async register({ firstName, lastName, email, password, role }) {
    const existing = await userRepository.findByEmail(email);
    if (existing) {
      throw new AppError('Ya existe un usuario con ese correo', 409);
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const user = await userRepository.create({ firstName, lastName, email, passwordHash, role });

    return user;
  }

  async login({ email, password }) {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      throw new AppError('Credenciales inválidas', 401);
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      throw new AppError('Credenciales inválidas', 401);
    }

    const token = jwtService.sign({ sub: user.id, role: user.role });
    return { user, token };
  }

  issueTokenForUser(user) {
    return jwtService.sign({ sub: user.id, role: user.role });
  }
}

module.exports = new AuthService();
