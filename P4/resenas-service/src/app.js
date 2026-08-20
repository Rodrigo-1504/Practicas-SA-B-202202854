const express = require('express');
const resenaRoutes = require('./routes/resena.routes');

const app = express();
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok', service: 'resenas-service' }));
app.use('/', resenaRoutes);

module.exports = app;
