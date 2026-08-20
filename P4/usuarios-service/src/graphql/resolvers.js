const Perfil = require('../models/perfil.model');

/**
 * Lanza un error de GraphQL con el código de acceso denegado.
 */
function accesoDenegado() {
  throw new Error('Acceso denegado: solo puedes ver o editar tu propio perfil');
}

const resolvers = {
  Query: {
    perfil: async (_padre, { userId }, contexto) => {
      const { userId: solicitanteId, role } = contexto;
      if (role !== 'Admin' && userId !== solicitanteId) {
        accesoDenegado();
      }
      return Perfil.findOne({ where: { userId } });
    },
    perfiles: async (_padre, _args, contexto) => {
      if (contexto.role !== 'Admin') {
        throw new Error('Acceso denegado: solo un Admin puede listar todos los perfiles');
      }
      return Perfil.findAll();
    },
  },
  Mutation: {
    actualizarPerfil: async (_padre, { userId, datos }, contexto) => {
      const { userId: solicitanteId, role } = contexto;
      if (role !== 'Admin' && userId !== solicitanteId) {
        accesoDenegado();
      }
      const [perfil] = await Perfil.upsert({ userId, ...datos }, { returning: true });
      return perfil;
    },
  },
};

module.exports = resolvers;
