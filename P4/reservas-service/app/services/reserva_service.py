from datetime import date

from app.models.reserva import Reserva
from app.repositories.hotel_repository import hotel_repository
from app.repositories.reserva_repository import reserva_repository
from app.services.pagos_client import pagos_client


class ReservaNoValidaError(Exception):
    pass


def _calcular_monto(habitacion, fecha_inicio, fecha_fin):
    noches = (fecha_fin - fecha_inicio).days
    if noches <= 0:
        raise ReservaNoValidaError("fechaFin debe ser posterior a fechaInicio")
    return float(habitacion.precio_por_noche) * noches


def crear_reserva(user_id, habitacion_id, fecha_inicio: date, fecha_fin: date):
    """
    Regla de negocio principal: una reserva solo se confirma cuando
    el pago se completa correctamente. Se crea en 'pendiente', se
    intenta el pago de inmediato contra pagos-service, y según el
    resultado queda 'confirmada' o 'cancelada'.
    """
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

    pago_aprobado = pagos_client.procesar_pago(reserva.id, monto, user_id)

    nuevo_estado = "confirmada" if pago_aprobado else "cancelada"
    return reserva_repository.update_estado(reserva, nuevo_estado)
