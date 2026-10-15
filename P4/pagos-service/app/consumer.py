# consumer.py — Consumidor de eventos de RabbitMQ
# pagos-service escucha la cola y procesa pagos de forma independiente.

import pika
import json
import os
import logging
import threading
from opentelemetry import metrics

logger = logging.getLogger(__name__)
meter = metrics.get_meter("payments")
payments_processed_amount = meter.create_counter("payments_processed_amount_total")

def get_rabbitmq_connection():
    credentials = pika.PlainCredentials(
        username=os.environ.get("RABBITMQ_USER", "sa_user"),
        password=os.environ.get("RABBITMQ_PASSWORD", "")
    )
    parameters = pika.ConnectionParameters(
        host=os.environ.get("RABBITMQ_HOST", "localhost"),
        port=int(os.environ.get("RABBITMQ_PORT", 5672)),
        credentials=credentials,
        connection_attempts=5,
        retry_delay=3,
        heartbeat=60
    )
    return pika.BlockingConnection(parameters)

def procesar_pago(reserva: dict):
    """
    Lógica de procesamiento de pago.
    Ajusta esto a tu código real de pagos-service.
    """
    import random
    tasa = float(os.environ.get("TASA_APROBACION", 0.9))
    aprobado = random.random() < tasa

    logger.info(
        f"Pago procesado — reserva_id={reserva.get('id')} "
        f"monto={reserva.get('monto_total')} "
        f"resultado={'APROBADO' if aprobado else 'RECHAZADO'}"
    )
    payments_processed_amount.add(float(reserva["monto_total"]))
    # Aquí guardarías el resultado en tu DB de pagos
    return aprobado

def on_message(channel, method, properties, body):
    """
    Callback ejecutado por cada mensaje recibido.
    
    IMPORTANTE: el ack se envía SOLO después de procesar correctamente.
    Si el proceso falla, el mensaje vuelve a la cola (nack).
    Esto garantiza que no se pierden mensajes aunque el consumidor caiga.
    """
    try:
        reserva = json.loads(body)
        logger.info(f"Mensaje recibido: reserva_id={reserva.get('id')}")

        procesar_pago(reserva)

        # ACK: confirma que el mensaje fue procesado — RabbitMQ lo elimina de la cola
        channel.basic_ack(delivery_tag=method.delivery_tag)

    except Exception as e:
        logger.error(f"Error procesando mensaje: {e}")
        # NACK con requeue=True: el mensaje vuelve al frente de la cola
        channel.basic_nack(delivery_tag=method.delivery_tag, requeue=True)

def start_consumer():
    """
    Inicia el consumidor en un hilo separado para no bloquear Flask.
    Se reconecta automáticamente si pierde conexión con RabbitMQ.
    """
    queue_name = os.environ.get("RABBITMQ_QUEUE_RESERVACIONES", "reservas-creadas")

    def run():
        while True:
            try:
                connection = get_rabbitmq_connection()
                channel = connection.channel()

                channel.queue_declare(queue=queue_name, durable=True)

                # prefetch_count=1: procesa de a un mensaje a la vez
                # evita que un pod acapare todos los mensajes
                channel.basic_qos(prefetch_count=1)
                channel.basic_consume(
                    queue=queue_name,
                    on_message_callback=on_message
                )

                logger.info(f"Consumidor escuchando en cola '{queue_name}'")
                channel.start_consuming()

            except Exception as e:
                logger.error(f"Conexión perdida con RabbitMQ: {e}. Reintentando en 5s...")
                import time
                time.sleep(5)

    # Hilo daemon: se cierra automáticamente cuando el proceso principal termina
    thread = threading.Thread(target=run, daemon=True)
    thread.start()
    logger.info("Hilo consumidor iniciado")