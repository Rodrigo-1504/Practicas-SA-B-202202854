import requests

from ..config import Config


class PagosClient:
    """
    Encapsula la comunicación con el Servicio de Pagos.
    Este cliente solo lo usa el Servicio de Reservas: Pagos nunca
    se expone al API Gateway ni al frontend directamente.
    """

    def __init__(self, base_url: str = None, timeout: int = 5):
        self.base_url = base_url or Config.PAGOS_SERVICE_URL
        self.timeout = timeout

    def procesar_pago(self, reserva_id: str, monto: float, metodo_pago: str) -> dict:
        """
        Pide al Servicio de Pagos que procese el cobro de una reserva.
        Devuelve el pago creado, incluyendo su estado (aprobado/rechazado).
        """
        respuesta = requests.post(
            f"{self.base_url}/pagos",
            json={
                "reservaId": reserva_id,
                "monto": monto,
                "metodoPago": metodo_pago,
            },
            timeout=self.timeout,
        )
        respuesta.raise_for_status()
        return respuesta.json()
