const axios = require('axios');
const env = require('../config/env');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * AuthorizationClient: única responsabilidad = comunicarse con el
 * microservicio de autorización de forma resiliente (retry loop con
 * backoff exponencial configurable). El resto del sistema solo
 * pregunta "¿puede este rol acceder a este recurso?" sin saber que
 * por debajo hay reintentos, timeouts, etc.
 */
class AuthorizationClient {
  constructor({
    baseUrl = env.authorizationServiceUrl,
    maxRetries = env.authzMaxRetries,
    backoffBaseMs = env.authzBackoffBaseMs,
    timeoutMs = env.authzTimeoutMs,
  } = {}) {
    this.baseUrl = baseUrl;
    this.maxRetries = maxRetries;
    this.backoffBaseMs = backoffBaseMs;
    this.timeoutMs = timeoutMs;
  }

  async checkAccess(role, resource) {
    let lastError = null;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const response = await axios.post(
          this.baseUrl,
          { role, resource },
          { timeout: this.timeoutMs },
        );
        return response.data.allowed === true;
      } catch (err) {
        lastError = err;
        const isLastAttempt = attempt === this.maxRetries;

        if (isLastAttempt) break;

        // Backoff exponencial: backoffBaseMs * 2^(intento-1)
        const delay = this.backoffBaseMs * Math.pow(2, attempt - 1);
        console.warn(
          `[authorizationClient] intento ${attempt}/${this.maxRetries} falló (${err.message}). Reintentando en ${delay}ms...`,
        );
        await sleep(delay);
      }
    }

    console.error(
      `[authorizationClient] no se pudo contactar al servicio de autorización tras ${this.maxRetries} intentos:`,
      lastError?.message,
    );
    // Ante fallo persistente de comunicación, se deniega el acceso (fail-closed)
    return false;
  }
}

module.exports = new AuthorizationClient();
