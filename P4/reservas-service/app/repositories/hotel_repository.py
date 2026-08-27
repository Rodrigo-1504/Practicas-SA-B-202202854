from app.extensions import db
from app.models.hotel import Hotel, Habitacion


class HotelRepository:
    def find_all(self):
        return Hotel.query.all()

    def find_by_id(self, hotel_id):
        return Hotel.query.get(hotel_id)

    def find_habitaciones_by_hotel(self, hotel_id):
        return Habitacion.query.filter_by(hotel_id=hotel_id).all()

    def find_habitacion_by_id(self, habitacion_id):
        return Habitacion.query.get(habitacion_id)


hotel_repository = HotelRepository()
