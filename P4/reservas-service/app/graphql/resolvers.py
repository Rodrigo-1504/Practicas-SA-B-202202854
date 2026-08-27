from datetime import datetime

from ariadne import ObjectType, QueryType, MutationType

from app.repositories.hotel_repository import hotel_repository
from app.repositories.reserva_repository import reserva_repository
from app.services.reserva_service import crear_reserva, ReservaNoValidaError

query = QueryType()
mutation = MutationType()
hotel_type = ObjectType("Hotel")


def _require_auth(context):
    if not context.get("user"):
        raise Exception("No autenticado")
    return context["user"]


def _parse_fecha(valor):
    return datetime.strptime(valor, "%Y-%m-%d").date()


@query.field("hoteles")
def resolve_hoteles(*_):
    return [h.to_dict() for h in hotel_repository.find_all()]


@query.field("hotel")
def resolve_hotel(*_, id):
    hotel = hotel_repository.find_by_id(id)
    return hotel.to_dict() if hotel else None


@query.field("habitacionesPorHotel")
def resolve_habitaciones_por_hotel(*_, hotelId):
    return [h.to_dict() for h in hotel_repository.find_habitaciones_by_hotel(hotelId)]


@hotel_type.field("habitaciones")
def resolve_hotel_habitaciones(hotel_dict, *_):
    return [h.to_dict() for h in hotel_repository.find_habitaciones_by_hotel(hotel_dict["id"])]


@query.field("misReservas")
def resolve_mis_reservas(_, info):
    user = _require_auth(info.context)
    return [r.to_dict() for r in reserva_repository.find_by_user(user["id"])]


@query.field("reservas")
def resolve_reservas(_, info):
    user = _require_auth(info.context)
    if user["role"] != "Admin":
        raise Exception("Acceso denegado: se requiere rol Admin")
    return [r.to_dict() for r in reserva_repository.find_all()]


@mutation.field("crearReserva")
def resolve_crear_reserva(_, info, habitacionId, fechaInicio, fechaFin):
    user = _require_auth(info.context)
    try:
        reserva = crear_reserva(
            user_id=user["id"],
            habitacion_id=habitacionId,
            fecha_inicio=_parse_fecha(fechaInicio),
            fecha_fin=_parse_fecha(fechaFin),
        )
    except ReservaNoValidaError as exc:
        raise Exception(str(exc))
    return reserva.to_dict()


resolvers = [query, mutation, hotel_type]
