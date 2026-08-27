import os

from dotenv import load_dotenv

load_dotenv()


class Config:
    PORT = int(os.getenv("PORT", 5002))
    DATABASE_URL = os.getenv(
        "DATABASE_URL", "postgresql://postgres:postgres@pagos-db:5432/pagos_db"
    )
    # Probabilidad de aprobación en la simulación (0.0 a 1.0)
    TASA_APROBACION = float(os.getenv("TASA_APROBACION", "0.9"))
