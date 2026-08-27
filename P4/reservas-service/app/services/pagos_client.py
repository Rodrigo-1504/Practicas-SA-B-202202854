import requests

from app.config.settings import Config


class PagosClient:
    """
    Única responsabilidad: hablar con el microservicio de Pagos.
    Reservas nunca expone Pagos hacia afuera; esta es la única
    forma en que un pago se dispara, siempre desde el backend.
    """

    def __init__(self, base_url=None, timeout=None):
        self.base_url = base_url or Config.PAGOS_SERVICE_URL
        self.timeout = timeout or Config.PAGOS_TIMEOUT_SECONDS

    def procesar_pago(self, reserva_id, monto, user_id):
        try:
            response = requests.post(
                f"{self.base_url}/api/pagos/procesar",
                json={"reservaId": reserva_id, "monto": monto, "userId": user_id},
                timeout=self.timeout,
            )
            response.raise_for_status()
            data = response.json()
            return data.get("estado") == "aprobado"
        except requests.RequestException as exc:
            print(f"[reservas-service] error al contactar pagos-service: {exc}")
            return False


pagos_client = PagosClient()
