# recorder.py — CronJob 1
# Se ejecuta cada 2 minutos.
# Inserta en la tabla cronjob_logs la fecha/hora GMT-6 y el carné.

import psycopg2
import os
from datetime import datetime, timezone, timedelta

# Zona horaria GMT-6 (Guatemala)
GMT6 = timezone(timedelta(hours=-6))

CARNET = os.environ.get("CARNET", "202202854")

DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = os.environ.get("DB_PORT", "5432")
DB_NAME = os.environ.get("DB_NAME", "sa_platform")
DB_USER = os.environ.get("DB_USER", "sa_user")
DB_PASSWORD = os.environ.get("DB_PASSWORD", "")

def main():
    now_gmt6 = datetime.now(GMT6)
    print(f"[recorder] Ejecutando a {now_gmt6.isoformat()} GMT-6 | carné: {CARNET}")

    conn = psycopg2.connect(
        host=DB_HOST,
        port=DB_PORT,
        dbname=DB_NAME,
        user=DB_USER,
        password=DB_PASSWORD
    )
    cur = conn.cursor()

    # Crear tabla si no existe — idempotente
    cur.execute("""
        CREATE TABLE IF NOT EXISTS cronjob_logs (
            id          SERIAL PRIMARY KEY,
            carnet      VARCHAR(20)  NOT NULL,
            executed_at TIMESTAMPTZ  NOT NULL,
            created_at  TIMESTAMPTZ  DEFAULT NOW()
        );
    """)

    # Insertar registro
    cur.execute(
        "INSERT INTO cronjob_logs (carnet, executed_at) VALUES (%s, %s)",
        (CARNET, now_gmt6)
    )

    conn.commit()
    cur.close()
    conn.close()
    print("[recorder] Registro insertado correctamente.")

if __name__ == "__main__":
    main()