const { GraphQLError } = require('graphql');
const perfilRepository = require('../repositories/perfilRepository');

function requireAuth(user) {
  if (!user) {
    throw new GraphQLError('No autenticado', {
      extensions: { code: 'UNAUTHENTICATED' },
    });
  }
}

function requireAdmin(user) {
  if (user.role !== 'Admin') {
    throw new GraphQLError('Acceso denegado: se requiere rol Admin', {
      extensions: { code: 'FORBIDDEN' },
    });
  }
}

const resolvers = {
  Query: {
    miPerfil: async (_parent, _args, { user }) => {
      requireAuth(user);
      return perfilRepository.findByUserId(user.id);
    },

    perfiles: async (_parent, _args, { user }) => {
      requireAuth(user);
      requireAdmin(user);
      return perfilRepository.findAll();
    },
  },

  Mutation: {
    actualizarMiPerfil: async (_parent, { input }, { user }) => {
      requireAuth(user);
      return perfilRepository.upsert(user.id, input);
    },
  },
};

module.exports = resolvers;
