# reporter.py — CronJob 2
# Se ejecuta cada 10 minutos.
# Consulta cronjob_logs, calcula ejecuciones por hora y publica resumen en RabbitMQ.

import psycopg2
import pika
import os
import json
from datetime import datetime, timezone, timedelta

GMT6 = timezone(timedelta(hours=-6))

DB_HOST     = os.environ.get("DB_HOST", "localhost")
DB_PORT     = os.environ.get("DB_PORT", "5432")
DB_NAME     = os.environ.get("DB_NAME", "sa_platform")
DB_USER     = os.environ.get("DB_USER", "sa_user")
DB_PASSWORD = os.environ.get("DB_PASSWORD", "")

RABBITMQ_HOST     = os.environ.get("RABBITMQ_HOST", "localhost")
RABBITMQ_PORT     = int(os.environ.get("RABBITMQ_PORT", 5672))
RABBITMQ_USER     = os.environ.get("RABBITMQ_USER", "sa_user")
RABBITMQ_PASSWORD = os.environ.get("RABBITMQ_PASSWORD", "")
RABBITMQ_QUEUE    = os.environ.get("RABBITMQ_QUEUE", "cronjob-reports")

def get_db_connection():
    return psycopg2.connect(
        host=DB_HOST, port=DB_PORT,
        dbname=DB_NAME, user=DB_USER, password=DB_PASSWORD
    )

def calcular_resumen(cur):
    """
    Cuenta cuántas ejecuciones hubo por hora en las últimas 24 horas.
    Retorna lista de dicts: [{hora, cantidad}]
    """
    cur.execute("""
        SELECT
            DATE_TRUNC('hour', executed_at AT TIME ZONE 'America/Guatemala') AS hora,
            COUNT(*) AS cantidad
        FROM cronjob_logs
        WHERE executed_at >= NOW() - INTERVAL '24 hours'
        GROUP BY hora
        ORDER BY hora DESC;
    """)
    rows = cur.fetchall()
    return [
        {
            "hora": row[0].isoformat(),
            "cantidad": row[1]
        }
        for row in rows
    ]

def publicar_en_rabbitmq(resumen: dict):
    credentials = pika.PlainCredentials(RABBITMQ_USER, RABBITMQ_PASSWORD)
    parameters = pika.ConnectionParameters(
        host=RABBITMQ_HOST,
        port=RABBITMQ_PORT,
        credentials=credentials,
        connection_attempts=5,
        retry_delay=3
    )
    connection = pika.BlockingConnection(parameters)
    channel = connection.channel()

    # Cola durable — los mensajes sobreviven reinicios del broker
    channel.queue_declare(queue=RABBITMQ_QUEUE, durable=True)

    channel.basic_publish(
        exchange="",
        routing_key=RABBITMQ_QUEUE,
        body=json.dumps(resumen),
        properties=pika.BasicProperties(
            delivery_mode=2,              # mensaje persistente
            content_type="application/json"
        )
    )
    connection.close()
    print(f"[reporter] Resumen publicado en cola '{RABBITMQ_QUEUE}'.")

def main():
    now_gmt6 = datetime.now(GMT6)
    print(f"[reporter] Ejecutando a {now_gmt6.isoformat()} GMT-6")

    conn = get_db_connection()
    cur = conn.cursor()

    resumen_por_hora = calcular_resumen(cur)

    cur.close()
    conn.close()

    resumen = {
        "generado_en": now_gmt6.isoformat(),
        "total_registros": sum(r["cantidad"] for r in resumen_por_hora),
        "ejecuciones_por_hora": resumen_por_hora
    }

    print(f"[reporter] Resumen calculado: {json.dumps(resumen, indent=2)}")
    publicar_en_rabbitmq(resumen)

if __name__ == "__main__":
    main()