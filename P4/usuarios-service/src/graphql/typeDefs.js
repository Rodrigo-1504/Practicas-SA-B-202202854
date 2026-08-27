const typeDefs = `#graphql
  type Perfil {
    id: ID!
    userId: Int!
    telefono: String
    direccion: String
    preferencias: String
    createdAt: String
    updatedAt: String
  }

  input PerfilInput {
    telefono: String
    direccion: String
    preferencias: String
  }

  type Query {
    "Perfil del usuario autenticado (Cliente o Admin consultando el suyo)"
    miPerfil: Perfil

    "Solo Admin: lista todos los perfiles"
    perfiles: [Perfil!]!
  }

  type Mutation {
    "Crea o actualiza el perfil del usuario autenticado"
    actualizarMiPerfil(input: PerfilInput!): Perfil!
  }
`;

module.exports = typeDefs;
