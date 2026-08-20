const express = require('express');
const cors = require('cors');
const { json } = require('body-parser');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');

const typeDefs = require('./graphql/typeDefs');
const resolvers = require('./graphql/resolvers');
const sequelize = require('./config/database');

async function crearApp() {
  const app = express();

  app.get('/health', (req, res) => res.json({ status: 'ok', service: 'usuarios-service' }));

  const apolloServer = new ApolloServer({ typeDefs, resolvers });
  await apolloServer.start();

  app.use(
    '/graphql',
    cors(),
    json(),
    expressMiddleware(apolloServer, {
      // El API Gateway ya validó la sesión y reenvía X-User-Id / X-User-Role.
      // Ese contexto llega a cada resolver para aplicar la regla "propio vs todo".
      context: async ({ req }) => ({
        userId: req.headers['x-user-id'],
        role: req.headers['x-user-role'],
      }),
    })
  );

  await sequelize.sync();

  return app;
}

module.exports = crearApp;
