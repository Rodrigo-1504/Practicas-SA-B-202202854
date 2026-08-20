const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const { registerRoutes } = require('./routes');

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }));
app.use(cookieParser());
app.use(express.json());

registerRoutes(app);

module.exports = app;
