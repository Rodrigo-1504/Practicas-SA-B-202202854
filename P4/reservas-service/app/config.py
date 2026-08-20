import os


class Config:
    """Configuración centralizada del Servicio de Reservas."""

    DB_HOST = os.getenv("DB_HOST", "reservas-db")
    DB_PORT = os.getenv("DB_PORT", "5432")
    DB_NAME = os.getenv("DB_NAME", "reservas_db")
    DB_USER = os.getenv("DB_USER", "postgres")
    DB_PASSWORD = os.getenv("DB_PASSWORD", "postgres")

    SQLALCHEMY_DATABASE_URI = (
        f"postgresql://{DB_USER}:{DB_PASSWORD}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # URL interna del Servicio de Pagos (NO expuesta por el API Gateway)
    PAGOS_SERVICE_URL = os.getenv("PAGOS_SERVICE_URL", "http://pagos-service:6000")

    PORT = int(os.getenv("PORT", 5000))
