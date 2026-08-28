# messaging.py — Publicador de eventos a RabbitMQ
# reservas-service publica cuando se crea una reserva exitosa.
# El pago ya NO se llama por HTTP; lo procesa pagos-service al consumir.

import pika
import json
import os
import logging

logger = logging.getLogger(__name__)

def get_rabbitmq_connection():
    """Crea conexión a RabbitMQ usando variables de entorno del chart."""
    credentials = pika.PlainCredentials(
        username=os.environ.get("RABBITMQ_USER", "sa_user"),
        password=os.environ.get("RABBITMQ_PASSWORD", "")
    )
    parameters = pika.ConnectionParameters(
        host=os.environ.get("RABBITMQ_HOST", "localhost"),
        port=int(os.environ.get("RABBITMQ_PORT", 5672)),
        credentials=credentials,
        # Reintentos de conexión — importante para cuando el pod arranca
        # antes de que RabbitMQ esté listo
        connection_attempts=5,
        retry_delay=3
    )
    return pika.BlockingConnection(parameters)

def publish_reserva_creada(reserva: dict):
    """
    Publica evento 'reserva.creada' en la cola durable.
    El productor retorna inmediatamente — no espera que el pago se procese.
    La cola es durable: los mensajes sobreviven reinicios de RabbitMQ.
    """
    queue_name = os.environ.get("RABBITMQ_QUEUE_RESERVACIONES", "reservas-creadas")

    try:
        connection = get_rabbitmq_connection()
        channel = connection.channel()

        # durable=True: la cola sobrevive reinicios del broker
        channel.queue_declare(queue=queue_name, durable=True)

        # delivery_mode=2: el mensaje se persiste en disco (durable)
        channel.basic_publish(
            exchange="",
            routing_key=queue_name,
            body=json.dumps(reserva),
            properties=pika.BasicProperties(
                delivery_mode=2,
                content_type="application/json"
            )
        )
        logger.info(f"Evento publicado en '{queue_name}': reserva_id={reserva.get('id')}")
        connection.close()

    except Exception as e:
        # Si RabbitMQ no está disponible, logueamos pero NO fallamos la reserva
        # La reserva ya se guardó en DB; el pago se reintentará
        logger.error(f"Error publicando en RabbitMQ: {e}")