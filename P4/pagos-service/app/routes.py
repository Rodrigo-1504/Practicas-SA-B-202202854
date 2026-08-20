import random

from flask import Blueprint, jsonify, request

from .config import Config
from .database import db
from .models import Pago

pagos_bp = Blueprint("pagos", __name__)


def _simular_aprobacion() -> bool:
    """
    Simula la respuesta de una pasarela de pago real.
    Aprueba aleatoriamente según PROBABILIDAD_APROBACION (90% por defecto).
    """
    return random.random() < Config.PROBABILIDAD_APROBACION


@pagos_bp.post("/pagos")
def crear_pago():
    """
    Procesa el pago de una reserva. Solo lo llama el Servicio de Reservas
    (este endpoint nunca pasa por el API Gateway).
    """
    datos = request.get_json()

    for campo in ("reservaId", "monto", "metodoPago"):
        if campo not in datos:
            return jsonify(error=f"Falta el campo '{campo}'"), 400

    estado = "aprobado" if _simular_aprobacion() else "rechazado"

    pago = Pago(
        reserva_id=datos["reservaId"],
        monto=datos["monto"],
        metodo_pago=datos["metodoPago"],
        estado=estado,
    )
    db.session.add(pago)
    db.session.commit()

    return jsonify(pago.to_dict()), 201


@pagos_bp.get("/pagos/<pago_id>")
def obtener_pago(pago_id):
    pago = Pago.query.get(pago_id)
    if pago is None:
        return jsonify(error="Pago no encontrado"), 404
    return jsonify(pago.to_dict())


@pagos_bp.get("/pagos/reserva/<reserva_id>")
def obtener_pagos_por_reserva(reserva_id):
    pagos = Pago.query.filter_by(reserva_id=reserva_id).all()
    return jsonify([p.to_dict() for p in pagos])
