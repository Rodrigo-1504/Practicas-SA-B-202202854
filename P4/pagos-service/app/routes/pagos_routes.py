import random

from flask import Blueprint, jsonify, request

from app.config.settings import Config
from app.models.pago import Pago
from app.repositories.pago_repository import pago_repository

pagos_bp = Blueprint("pagos", __name__, url_prefix="/api/pagos")


def _simular_aprobacion():
    """
    Simulación del procesamiento de un pago: aprueba con una
    probabilidad configurable (por defecto 90%). No hay pasarela
    real de pagos involucrada; esto está fuera del alcance de la
    práctica.
    """
    return random.random() < Config.TASA_APROBACION


@pagos_bp.post("/procesar")
def procesar_pago():
    data = request.get_json(silent=True) or {}

    reserva_id = data.get("reservaId")
    monto = data.get("monto")
    user_id = data.get("userId")

    if not reserva_id or monto is None or user_id is None:
        return jsonify({"error": "reservaId, monto y userId son requeridos"}), 400

    aprobado = _simular_aprobacion()
    estado = "aprobado" if aprobado else "rechazado"

    pago = Pago(
        reserva_id=reserva_id,
        user_id=user_id,
        monto=monto,
        estado=estado,
    )
    pago_repository.create(pago)

    return jsonify(pago.to_dict()), 201


@pagos_bp.get("/reserva/<reserva_id>")
def pagos_por_reserva(reserva_id):
    pagos = pago_repository.find_by_reserva(reserva_id)
    return jsonify([p.to_dict() for p in pagos]), 200
