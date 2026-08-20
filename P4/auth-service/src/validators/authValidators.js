const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_ROLES = ['Admin', 'Cliente'];

function validateRegister(body) {
  const errors = [];
  const { firstName, lastName, email, password, role } = body;

  if (!firstName || firstName.trim().length < 2) errors.push('firstName inválido');
  if (!lastName || lastName.trim().length < 2) errors.push('lastName inválido');
  if (!email || !EMAIL_REGEX.test(email)) errors.push('email inválido');
  if (!password || password.length < 8) errors.push('password debe tener al menos 8 caracteres');
  if (!role || !VALID_ROLES.includes(role)) errors.push(`role debe ser uno de: ${VALID_ROLES.join(', ')}`);

  return { valid: errors.length === 0, errors };
}

function validateLogin(body) {
  const errors = [];
  const { email, password } = body;

  if (!email || !EMAIL_REGEX.test(email)) errors.push('email inválido');
  if (!password) errors.push('password es requerido');

  return { valid: errors.length === 0, errors };
}

module.exports = { validateRegister, validateLogin };
