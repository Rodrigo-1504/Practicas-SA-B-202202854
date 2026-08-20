from datetime import datetime

from ariadne import QueryType, MutationType, ObjectType

from .database import db
from .models import Reserva, Habitacion, Hotel
from .services.pagos_client import PagosClient

query = QueryType()
mutation = MutationType()
reserva_type = ObjectType("Reserva")
habitacion_type = ObjectType("Habitacion")

pagos_client = PagosClient()


def _a_fecha(valor: str):
    return datetime.strptime(valor, "%Y-%m-%d").date()


def _verificar_propio_o_admin(info, user_id_objetivo):
    """
    Aplica la regla: Cliente solo puede ver/crear lo suyo; Admin ve todo.
    El contexto (user_id, role) lo pobló el Gateway vía headers.
    """
    contexto = info.context
    if contexto.get("role") != "Admin" and contexto.get("user_id") != user_id_objetivo:
        raise Exception("Acceso denegado: solo puedes ver o crear tus propias reservas")


@query.field("misReservas")
def resolve_mis_reservas(_, info, userId):
    _verificar_propio_o_admin(info, userId)
    return Reserva.query.filter_by(user_id=userId).all()


@query.field("reserva")
def resolve_reserva(_, info, id):
    reserva = Reserva.query.get(id)
    if reserva:
        _verificar_propio_o_admin(info, reserva.user_id)
    return reserva


@query.field("hoteles")
def resolve_hoteles(_, info):
    # Catálogo público para cualquier usuario autenticado, sin restricción de dueño
    return Hotel.query.all()


@mutation.field("crearReserva")
def resolve_crear_reserva(_, info, datos):
    _verificar_propio_o_admin(info, datos["userId"])

    habitacion = Habitacion.query.get(datos["habitacionId"])
    if habitacion is None:
        raise Exception("La habitación indicada no existe")

    noches = (_a_fecha(datos["fechaFin"]) - _a_fecha(datos["fechaInicio"])).days
    if noches <= 0:
        raise Exception("El rango de fechas de la reserva no es válido")

    monto_total = noches * habitacion.precio_por_noche

    reserva = Reserva(
        user_id=datos["userId"],
        habitacion_id=datos["habitacionId"],
        fecha_inicio=_a_fecha(datos["fechaInicio"]),
        fecha_fin=_a_fecha(datos["fechaFin"]),
        estado="pendiente",
    )
    db.session.add(reserva)
    db.session.commit()

    try:
        pago = pagos_client.procesar_pago(
            reserva_id=reserva.id,
            monto=monto_total,
            metodo_pago=datos["metodoPago"],
        )
        reserva.pago_id = pago["id"]
        reserva.estado = "confirmada" if pago["estado"] == "aprobado" else "cancelada"
    except Exception:
        reserva.estado = "pendiente"

    db.session.commit()
    return reserva


@mutation.field("cancelarReserva")
def resolve_cancelar_reserva(_, info, id):
    reserva = Reserva.query.get(id)
    if reserva is None:
        raise Exception("La reserva indicada no existe")
    _verificar_propio_o_admin(info, reserva.user_id)
    reserva.estado = "cancelada"
    db.session.commit()
    return reserva


@reserva_type.field("fechaInicio")
def resolve_fecha_inicio(reserva, info):
    return reserva.fecha_inicio.isoformat()


@reserva_type.field("fechaFin")
def resolve_fecha_fin(reserva, info):
    return reserva.fecha_fin.isoformat()


@habitacion_type.field("precioPorNoche")
def resolve_precio_por_noche(habitacion, info):
    return habitacion.precio_por_noche


resolvers = [query, mutation, reserva_type, habitacion_type]
