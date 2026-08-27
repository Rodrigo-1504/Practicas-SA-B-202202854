const crypto = require('crypto');
const env = require('../config/env');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // recomendado para GCM

/**
 * CryptoService: única responsabilidad = cifrar/descifrar texto con AES.
 * Nada más en el sistema conoce el algoritmo ni el formato interno;
 * si mañana cambiamos de AES-GCM a otro esquema, solo se toca este archivo.
 */
class CryptoService {
  constructor(secretKeyHex = env.aesSecretKey) {
    this.key = crypto.createHash('sha256').update(String(secretKeyHex)).digest();
  }

  encrypt(plainText) {
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv(ALGORITHM, this.key, iv);

    const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();

    // Empaquetamos iv + authTag + contenido cifrado en un solo string base64
    return Buffer.concat([iv, authTag, encrypted]).toString('base64');
  }

  decrypt(payloadBase64) {
    const payload = Buffer.from(payloadBase64, 'base64');

    const iv = payload.subarray(0, IV_LENGTH);
    const authTag = payload.subarray(IV_LENGTH, IV_LENGTH + 16);
    const encrypted = payload.subarray(IV_LENGTH + 16);

    const decipher = crypto.createDecipheriv(ALGORITHM, this.key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    return decrypted.toString('utf8');
  }

  /**
   * Hash determinístico (no reversible) para poder indexar/buscar por
   * correo sin tener que desencriptar cada fila (AES-GCM no es
   * determinístico porque el IV es aleatorio en cada llamada).
   */
  hashForLookup(value) {
    return crypto.createHmac('sha256', this.key).update(String(value).toLowerCase()).digest('hex');
  }
}

module.exports = new CryptoService();
