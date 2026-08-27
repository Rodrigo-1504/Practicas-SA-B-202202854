from app.extensions import db
from app.models.reserva import Reserva


class ReservaRepository:
    def find_by_user(self, user_id):
        return Reserva.query.filter_by(user_id=user_id).all()

    def find_all(self):
        return Reserva.query.all()

    def find_by_id(self, reserva_id):
        return Reserva.query.get(reserva_id)

    def create(self, reserva):
        db.session.add(reserva)
        db.session.commit()
        return reserva

    def update_estado(self, reserva, nuevo_estado):
        reserva.estado = nuevo_estado
        db.session.commit()
        return reserva


reserva_repository = ReservaRepository()
