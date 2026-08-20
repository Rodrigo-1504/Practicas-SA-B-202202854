const crearApp = require('./app');
const { PORT } = require('./config/env');

crearApp().then((app) => {
  app.listen(PORT, () => {
    console.log(`Servicio de Usuarios escuchando en el puerto ${PORT}`);
    console.log(`GraphQL disponible en http://localhost:${PORT}/graphql`);
  });
});
