import os


class Config:
    """Configuración centralizada del Servicio de Pagos."""

    DB_HOST = os.getenv("DB_HOST", "pagos-db")
    DB_PORT = os.getenv("DB_PORT", "5432")
    DB_NAME = os.getenv("DB_NAME", "pagos_db")
    DB_USER = os.getenv("DB_USER", "postgres")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "postgres")

    SQLALCHEMY_DATABASE_URI = (
        f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    PORT = int(os.getenv("PORT", 6000))

    # Probabilidad de que el pago simulado se apruebe (90%)
    PROBABILIDAD_APROBACION = float(os.getenv("PROBABILIDAD_APROBACION", 0.9))
