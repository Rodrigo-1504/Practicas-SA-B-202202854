const authService = require('../services/authService');
const { validateRegister, validateLogin } = require('../validators/authValidators');
const env = require('../config/env');

const COOKIE_NAME = 'access_token';

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'strict',
    maxAge: env.jwtLifetimeSeconds * 1000,
  };
}

async function register(req, res) {
  const { valid, errors } = validateRegister(req.body);
  if (!valid) return res.status(400).json({ errors });

  const user = await authService.register(req.body);
  return res.status(201).json({ user: user.toPublicJSON() });
}

async function login(req, res) {
  const { valid, errors } = validateLogin(req.body);
  if (!valid) return res.status(400).json({ errors });

  const { user, token } = await authService.login(req.body);

  res.cookie(COOKIE_NAME, token, cookieOptions());
  return res.status(200).json({ user: user.toPublicJSON() });
}

function logout(req, res) {
  res.clearCookie(COOKIE_NAME);
  return res.status(200).json({ message: 'Sesión cerrada' });
}

function me(req, res) {
  // req.user es poblado por el middleware de autenticación
  return res.status(200).json({ user: req.user });
}

module.exports = { register, login, logout, me, COOKIE_NAME, cookieOptions };
