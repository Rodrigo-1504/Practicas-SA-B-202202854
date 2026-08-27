from app.extensions import db
from app.models.pago import Pago


class PagoRepository:
    def create(self, pago):
        db.session.add(pago)
        db.session.commit()
        return pago

    def find_by_reserva(self, reserva_id):
        return Pago.query.filter_by(reserva_id=reserva_id).all()

    def find_by_id(self, pago_id):
        return Pago.query.get(pago_id)


pago_repository = PagoRepository()
