import uuid
from datetime import datetime

from app.extensions import db


def gen_uuid():
    return str(uuid.uuid4())


class Pago(db.Model):
    __tablename__ = "pagos"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    reserva_id = db.Column(db.String(36), nullable=False)
    user_id = db.Column(db.Integer, nullable=False)
    monto = db.Column(db.Numeric(10, 2), nullable=False)
    estado = db.Column(db.String(20), nullable=False)  # aprobado, rechazado
    metodo = db.Column(db.String(30), nullable=False, default="tarjeta")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "reservaId": self.reserva_id,
            "userId": self.user_id,
            "monto": float(self.monto),
            "estado": self.estado,
            "metodo": self.metodo,
            "createdAt": self.created_at.isoformat(),
        }
