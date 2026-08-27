const resenaRepository = require('../repositories/resenaRepository');
const { validateCreateResena } = require('../validators/resenaValidators');

async function crear(req, res) {
  const { valid, errors } = validateCreateResena(req.body);
  if (!valid) return res.status(400).json({ errors });

  const resena = await resenaRepository.create({
    userId: req.user.id,
    hotelId: req.body.hotelId,
    calificacion: req.body.calificacion,
    comentario: req.body.comentario,
  });

  return res.status(201).json({ resena });
}

async function porHotel(req, res) {
  const resenas = await resenaRepository.findByHotel(req.params.hotelId);
  return res.status(200).json({ resenas });
}

async function mias(req, res) {
  const resenas = await resenaRepository.findByUser(req.user.id);
  return res.status(200).json({ resenas });
}

async function listarTodas(req, res) {
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'Acceso denegado: se requiere rol Admin' });
  }
  const resenas = await resenaRepository.findAll();
  return res.status(200).json({ resenas });
}

async function eliminar(req, res) {
  const resena = await resenaRepository.findById(req.params.id);

  if (!resena) {
    return res.status(404).json({ error: 'Reseña no encontrada' });
  }

  const esDueño = resena.userId === req.user.id;
  const esAdmin = req.user.role === 'Admin';

  if (!esDueño && !esAdmin) {
    return res.status(403).json({ error: 'Solo puedes eliminar tus propias reseñas' });
  }

  await resenaRepository.delete(resena);
  return res.status(204).send();
}

module.exports = { crear, porHotel, mias, listarTodas, eliminar };
