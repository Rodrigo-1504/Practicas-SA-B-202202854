const express = require('express');
const cors = require('cors');
const { json } = require('body-parser');
const { ApolloServer } = require('@apollo/server');
const { expressMiddleware } = require('@apollo/server/express4');

const typeDefs = require('./graphql/typeDefs');
const resolvers = require('./graphql/resolvers');
const buildContext = require('./graphql/context');

async function createApp() {
  const app = express();
  app.use(cors());

  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', service: 'usuarios-service' });
  });

  const apolloServer = new ApolloServer({ typeDefs, resolvers });
  await apolloServer.start();

  app.use('/graphql', json(), expressMiddleware(apolloServer, { context: buildContext }));

  return app;
}

module.exports = createApp;
