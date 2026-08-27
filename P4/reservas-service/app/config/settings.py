import os

from dotenv import load_dotenv

load_dotenv()


class Config:
    PORT = int(os.getenv("PORT", 5001))
    DATABASE_URL = os.getenv(
        "DATABASE_URL", "postgresql://postgres:postgres@reservas-db:5432/reservas_db"
    )
    PAGOS_SERVICE_URL = os.getenv("PAGOS_SERVICE_URL", "http://pagos-service:5002")
    PAGOS_TIMEOUT_SECONDS = float(os.getenv("PAGOS_TIMEOUT_SECONDS", "5"))
