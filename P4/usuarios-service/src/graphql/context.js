/**
 * El Gateway ya autenticó y autorizó al usuario antes de llegar aquí.
 * Este servicio solo lee la identidad de los headers X-User-Id /
 * X-User-Role para aplicar sus propias reglas de negocio
 * (Cliente solo ve/edita su propio perfil; Admin ve todos).
 */
function buildContext({ req }) {
  const userId = req.headers['x-user-id'];
  const role = req.headers['x-user-role'];

  return {
    user: userId ? { id: parseInt(userId, 10), role } : null,
  };
}

module.exports = buildContext;
