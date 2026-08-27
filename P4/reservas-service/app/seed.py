"""
Carga datos fijos de Hotel/Habitacion para poder probar crearReserva
sin necesidad de exponer mutations administrativas de catálogo
(fuera del alcance de esta práctica). Uso:

    docker compose exec reservas-service python -m app.seed
"""

from app.extensions import db
from app.main import create_app
from app.models.hotel import Hotel, Habitacion

HOTEL_ID = "11111111-1111-1111-1111-111111111111"
HABITACION_ID = "22222222-2222-2222-2222-222222222222"


def seed():
    app = create_app()
    with app.app_context():
        if not Hotel.query.get(HOTEL_ID):
            db.session.add(
                Hotel(
                    id=HOTEL_ID,
                    nombre="Hotel Antigua Real",
                    ciudad="Antigua Guatemala",
                    descripcion="Hotel colonial en el centro histórico",
                )
            )

        if not Habitacion.query.get(HABITACION_ID):
            db.session.add(
                Habitacion(
                    id=HABITACION_ID,
                    hotel_id=HOTEL_ID,
                    tipo="doble",
                    precio_por_noche=450.00,
                    capacidad=2,
                )
            )

        db.session.commit()
        print(f"Seed listo. hotelId={HOTEL_ID} habitacionId={HABITACION_ID}")


if __name__ == "__main__":
    seed()
