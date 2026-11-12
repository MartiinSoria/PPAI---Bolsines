require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize } = require('./persistence/database');
const recepcion = require('./boundary/PantallaRecepccionBolsin');
const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', recepcion);
app.use((error, _req, res, _next) => res.status(error.status || 400).json({ error: error.message || 'Error inesperado' }));
const port = Number(process.env.PORT || 3001);
sequelize.authenticate().then(() => app.listen(port, () => console.log(`API de recepción activa en http://localhost:${port}`)))
  .catch((error) => { console.error('No se pudo abrir SQLite:', error); process.exit(1); });
