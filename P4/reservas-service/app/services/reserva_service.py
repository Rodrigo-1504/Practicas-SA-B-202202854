from datetime import date

from app.models.reserva import Reserva
from app.repositories.hotel_repository import hotel_repository
from app.repositories.reserva_repository import reserva_repository
from app.messaging import publish_reserva_creada   # ← agregar este import
from opentelemetry import metrics

meter = metrics.get_meter("reservations")
reservas_confirmadas = meter.create_counter("reservations_confirmed_total")

class ReservaNoValidaError(Exception):
    pass


def _calcular_monto(habitacion, fecha_inicio, fecha_fin):
    noches = (fecha_fin - fecha_inicio).days
    if noches <= 0:
        raise ReservaNoValidaError("fechaFin debe ser posterior a fechaInicio")
    return float(habitacion.precio_por_noche) * noches


def crear_reserva(user_id, habitacion_id, fecha_inicio: date, fecha_fin: date):
    habitacion = hotel_repository.find_habitacion_by_id(habitacion_id)
    if not habitacion:
        raise ReservaNoValidaError("La habitación no existe")

    monto = _calcular_monto(habitacion, fecha_inicio, fecha_fin)

    reserva = Reserva(
        user_id=user_id,
        habitacion_id=habitacion_id,
        fecha_inicio=fecha_inicio,
        fecha_fin=fecha_fin,
        monto_total=monto,
        estado="pendiente",
    )
    reserva_repository.create(reserva)

    # ── CAMBIO CLAVE: publicar evento asíncrono en vez de llamar a pagos por HTTP ──
    # Ya no se importa ni llama a pagos_client.procesar_pago()
    publish_reserva_creada({
        "id": str(reserva.id),
        "user_id": str(reserva.user_id),
        "habitacion_id": str(reserva.habitacion_id),
        "fecha_inicio": str(reserva.fecha_inicio),
        "fecha_fin": str(reserva.fecha_fin),
        "monto_total": float(reserva.monto_total)
    })
    reservas_confirmadas.add(1)

    # Retorna inmediatamente con estado "pendiente"
    # pagos-service actualizará el estado cuando procese el mensaje
    return reserva