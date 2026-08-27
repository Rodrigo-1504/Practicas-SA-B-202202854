const env = require('./config/env');
const app = require('./app');

app.listen(env.port, () => {
  console.log(`[api-gateway] escuchando en puerto ${env.port}`);
});
