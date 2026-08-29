const express = require('express');
const cors = require('cors');
const authorizationRoutes = require('./routes/authorizationRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', service: 'authorization' });
});

app.use('/api', authorizationRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

module.exports = app;
