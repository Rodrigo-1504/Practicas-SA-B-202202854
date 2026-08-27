import uuid

from app.extensions import db


def gen_uuid():
    return str(uuid.uuid4())


class Hotel(db.Model):
    __tablename__ = "hoteles"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    nombre = db.Column(db.String(150), nullable=False)
    ciudad = db.Column(db.String(100), nullable=False)
    descripcion = db.Column(db.Text, nullable=True)

    habitaciones = db.relationship("Habitacion", backref="hotel", lazy="select")

    def to_dict(self):
        return {
            "id": self.id,
            "nombre": self.nombre,
            "ciudad": self.ciudad,
            "descripcion": self.descripcion,
        }


class Habitacion(db.Model):
    __tablename__ = "habitaciones"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    hotel_id = db.Column(db.String(36), db.ForeignKey("hoteles.id"), nullable=False)
    tipo = db.Column(db.String(50), nullable=False)  # sencilla, doble, suite
    precio_por_noche = db.Column(db.Numeric(10, 2), nullable=False)
    capacidad = db.Column(db.Integer, nullable=False, default=1)

    def to_dict(self):
        return {
            "id": self.id,
            "hotelId": self.hotel_id,
            "tipo": self.tipo,
            "precioPorNoche": float(self.precio_por_noche),
            "capacidad": self.capacidad,
        }
