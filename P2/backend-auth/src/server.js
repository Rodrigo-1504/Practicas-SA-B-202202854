const env = require('./config/env');
const app = require('./app');

app.listen(env.port, () => {
  console.log(`[backend-auth] escuchando en puerto ${env.port}`);
});
