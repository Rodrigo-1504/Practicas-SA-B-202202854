const app = require('./app');
const sequelize = require('./config/database');
const { PORT } = require('./config/env');

sequelize.sync().then(() => {
  app.listen(PORT, () => {
    console.log(`Servicio de Reseñas escuchando en el puerto ${PORT}`);
  });
});
