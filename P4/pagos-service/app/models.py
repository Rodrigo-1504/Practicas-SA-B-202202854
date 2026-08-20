import uuid
from datetime import datetime

from .database import db


def generar_uuid():
    return str(uuid.uuid4())


class Pago(db.Model):
    __tablename__ = "pagos"

    id = db.Column(db.String, primary_key=True, default=generar_uuid)
    reserva_id = db.Column(db.String, nullable=False)
    monto = db.Column(db.Float, nullable=False)
    metodo_pago = db.Column(db.String, nullable=False)
    estado = db.Column(db.String, nullable=False)  # aprobado | rechazado
    fecha_pago = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "reservaId": self.reserva_id,
            "monto": self.monto,
            "metodoPago": self.metodo_pago,
            "estado": self.estado,
            "fechaPago": self.fecha_pago.isoformat(),
        }
