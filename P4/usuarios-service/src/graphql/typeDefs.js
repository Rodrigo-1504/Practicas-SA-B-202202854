const typeDefs = `#graphql
  type Perfil {
    id: ID!
    userId: ID!
    telefono: String
    direccion: String
    fechaNacimiento: String
    preferencias: String
  }

  input ActualizarPerfilInput {
    telefono: String
    direccion: String
    fechaNacimiento: String
    preferencias: String
  }

  type Query {
    "Obtiene el perfil de un usuario específico"
    perfil(userId: ID!): Perfil

    "Lista todos los perfiles (uso administrativo)"
    perfiles: [Perfil!]!
  }

  type Mutation {
    "Crea o actualiza el perfil de un usuario (upsert)"
    actualizarPerfil(userId: ID!, datos: ActualizarPerfilInput!): Perfil!
  }
`;

module.exports = typeDefs;
