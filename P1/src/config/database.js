import pg from 'pg';

const { Pool } = pg;

/**
 * Fábrica del pool de conexiones. No se ejecuta como efecto secundario del
 * import (a diferencia de la versión anterior): se invoca explícitamente
 * desde el composition root (server.js), que es el único lugar que debe
 * decidir cuándo y con qué credenciales se abre la conexión real. Esto
 * permite importar app.js/routes/controllers en tests sin tocar Postgres.
 */
export function createPool({ connectionString, ssl = true } = {}) {
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL no está definida. Revisa tu archivo .env (usa .env.example como referencia).'
    );
  }

  const pool = new Pool({
    connectionString,
    ssl: ssl ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  pool.on('error', (err) => {
    // Errores en clientes inactivos del pool (no deben tumbar el proceso).
    console.error('Error inesperado en el pool de PostgreSQL:', err);
  });

  return pool;
}

export async function checkDatabaseConnection(pool) {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
  } finally {
    client.release();
  }
}
