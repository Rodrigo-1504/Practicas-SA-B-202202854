const express = require('express');
const cors = require('cors');

const env = require('./config/env');
const registerRoutes = require('./routes/proxyRoutes');

const app = express();

app.use(cors({ origin: env.frontendOrigin, credentials: true }));

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'api-gateway' });
});

registerRoutes(app);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

module.exports = app;
