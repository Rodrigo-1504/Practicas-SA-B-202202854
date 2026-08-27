from datetime import datetime

from app.extensions import db
from app.models.hotel import gen_uuid

ESTADOS_VALIDOS = ("pendiente", "confirmada", "cancelada", "pendiente_pago")


class Reserva(db.Model):
    __tablename__ = "reservas"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    user_id = db.Column(db.Integer, nullable=False)
    habitacion_id = db.Column(db.String(36), db.ForeignKey("habitaciones.id"), nullable=False)
    fecha_inicio = db.Column(db.Date, nullable=False)
    fecha_fin = db.Column(db.Date, nullable=False)
    monto_total = db.Column(db.Numeric(10, 2), nullable=False)
    estado = db.Column(db.String(20), nullable=False, default="pendiente")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    habitacion = db.relationship("Habitacion")

    def to_dict(self):
        return {
            "id": self.id,
            "userId": self.user_id,
            "habitacionId": self.habitacion_id,
            "fechaInicio": self.fecha_inicio.isoformat(),
            "fechaFin": self.fecha_fin.isoformat(),
            "montoTotal": float(self.monto_total),
            "estado": self.estado,
            "createdAt": self.created_at.isoformat(),
        }
