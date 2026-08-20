import uuid
from datetime import date

from .database import db


def generar_uuid():
    return str(uuid.uuid4())


class Hotel(db.Model):
    __tablename__ = "hoteles"

    id = db.Column(db.String, primary_key=True, default=generar_uuid)
    nombre = db.Column(db.String, nullable=False)
    ciudad = db.Column(db.String, nullable=False)
    direccion = db.Column(db.String)

    habitaciones = db.relationship("Habitacion", backref="hotel", lazy=True)


class Habitacion(db.Model):
    __tablename__ = "habitaciones"

    id = db.Column(db.String, primary_key=True, default=generar_uuid)
    hotel_id = db.Column(db.String, db.ForeignKey("hoteles.id"), nullable=False)
    tipo = db.Column(db.String, nullable=False)  # sencilla, doble, suite...
    precio_por_noche = db.Column(db.Float, nullable=False)
    capacidad = db.Column(db.Integer, nullable=False)


class Reserva(db.Model):
    __tablename__ = "reservas"

    id = db.Column(db.String, primary_key=True, default=generar_uuid)
    # Referencia lógica al usuario del servicio de Auth (Práctica 2)
    user_id = db.Column(db.String, nullable=False)
    habitacion_id = db.Column(db.String, db.ForeignKey("habitaciones.id"), nullable=False)
    fecha_inicio = db.Column(db.Date, nullable=False)
    fecha_fin = db.Column(db.Date, nullable=False)
    # pendiente -> se creó pero el pago aún no se confirma
    # confirmada -> el pago fue aprobado
    # cancelada -> el usuario la canceló o el pago falló
    estado = db.Column(db.String, nullable=False, default="pendiente")
    pago_id = db.Column(db.String, nullable=True)  # id devuelto por el Servicio de Pagos

    habitacion = db.relationship("Habitacion")
