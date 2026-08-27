/**
 * El Gateway ya autenticó y autorizó al usuario. Este middleware solo
 * lee su identidad de los headers para que los controllers apliquen
 * la regla "Cliente ve/crea solo sus reseñas; Admin tiene acceso total".
 */
function identify(req, res, next) {
  const userId = req.headers['x-user-id'];
  const role = req.headers['x-user-role'];

  if (!userId || !role) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  req.user = { id: parseInt(userId, 10), role };
  return next();
}

module.exports = identify;
