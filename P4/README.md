# Práctica 4 — Sistema de Reserva de Hoteles (Microservicios)

Software Avanzado — USAC. Sistema basado en microservicios que simula la reserva
de hoteles: gestión de usuarios, catálogo de hoteles/habitaciones, reservas,
pagos y reseñas, integrando el módulo de autenticación/autorización de la
Práctica 2.

## Arquitectura

```
Cliente
   │
API Gateway (Node.js/Express)
   ├── /api/auth      → Auth P2 (login/register/logout/me)
   ├── /api/usuarios  → Usuarios (GraphQL)
   ├── /api/reservas  → Reservas (GraphQL) ──► Pagos (interno, no expuesto)
   └── /api/resenas   → Reseñas (REST)
```

Cada microservicio tiene su propia base de datos PostgreSQL. El Gateway valida
la sesión contra `auth-service` y el permiso contra `authorization-service`
antes de reenviar cualquier petición, agregando los headers `X-User-Id` y
`X-User-Role` para que cada microservicio aplique sus propias reglas de
pertenencia (p. ej. "un Cliente solo ve sus propios datos").

## Principios SOLID aplicados

A continuación, los 5 principios explicados con nuestras propias palabras y
evidenciados con código real del proyecto (no ejemplos genéricos).

### S — Single Responsibility Principle (Responsabilidad Única)

Una clase o módulo debe tener una sola razón para cambiar. En nuestro sistema
separamos claramente "hablar con la base de datos", "hablar con otro
microservicio" y "decidir la lógica de negocio" en archivos distintos, para
que un cambio en una de esas responsabilidades no obligue a tocar las demás.

**Evidencia:** `reservas-service/app/services/pagos_client.py`

```python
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
        ...
```

`PagosClient` solo sabe hacer una cosa: llamar al servicio de Pagos por HTTP.
No sabe nada de reglas de negocio (cuándo confirmar una reserva) ni de cómo
se guarda una reserva en la base de datos — esas responsabilidades viven en
`reserva_service.py` y `reserva_repository.py` respectivamente. Si mañana
Pagos cambia su contrato HTTP, el único archivo que cambia es este.

### O — Open/Closed Principle (Abierto/Cerrado)

El código debe poder extenderse (agregar comportamiento nuevo) sin modificar
el código ya existente y probado.

**Evidencia:** `backend-authorization/src/config/permissionsMatrix.js`

```javascript
const PERMISSIONS_MATRIX = {
  Admin: ["route1", "route2", "usuarios", "reservas", "resenas"],
  Cliente: ["route2", "usuarios", "reservas", "resenas"],
};

module.exports = { PERMISSIONS_MATRIX };
```

Cuando integramos los recursos nuevos de esta práctica (`usuarios`,
`reservas`, `resenas`), no tocamos ni una línea de
`authorizationController.js` ni de `authorizationService.js` (la lógica que
evalúa permisos). Solo agregamos entradas a esta matriz de datos. El módulo
de evaluación de permisos está **cerrado** a modificación pero la matriz
está **abierta** a extensión.

### L — Liskov Substitution Principle (Sustitución de Liskov)

Cualquier implementación de una misma "forma" de objeto debe poder
sustituirse por otra sin romper el comportamiento esperado por quien la usa.

**Evidencia:** `reservas-service/app/repositories/`

```python
class HotelRepository:
    def find_all(self): ...
    def find_by_id(self, hotel_id): ...
    def find_habitaciones_by_hotel(self, hotel_id): ...
    def find_habitacion_by_id(self, habitacion_id): ...

class ReservaRepository:
    def find_by_user(self, user_id): ...
    def find_all(self): ...
    def find_by_id(self, reserva_id): ...
    def create(self, reserva): ...
    def update_estado(self, reserva, nuevo_estado): ...
```

Los resolvers de GraphQL (`resolvers.py`) solo conocen estos métodos, nunca
tocan SQLAlchemy directamente. Si mañana cambiamos `ReservaRepository` para
que use otra estrategia de acceso a datos (por ejemplo, cachear resultados),
mientras mantenga esta misma interfaz de métodos, los resolvers que lo
consumen no notan la diferencia ni necesitan cambiar.

### I — Interface Segregation Principle (Segregación de Interfaces)

Ningún cliente debe depender de métodos que no usa. En vez de un esquema
GraphQL gigante y compartido, cada microservicio expone solo el contrato que
le corresponde a su propio dominio.

**Evidencia:** `usuarios-service/src/graphql/typeDefs.js` vs.
`reservas-service/app/graphql/schema.graphql`

```javascript
// usuarios-service: solo conoce Perfil
type Query {
  miPerfil: Perfil
  perfiles: [Perfil!]!
}
```

```graphql
# reservas-service: solo conoce Hotel/Habitacion/Reserva
type Query {
  hoteles: [Hotel!]!
  hotel(id: ID!): Hotel
  misReservas: [Reserva!]!
}
```

Un cliente que solo necesita el perfil de un usuario no se ve obligado a
conocer (ni a que le llegue en el schema) los tipos de Hotel o Reserva, y
viceversa. Cada servicio es dueño de una interfaz pequeña y específica de su
propio dominio.

### D — Dependency Inversion Principle (Inversión de Dependencias)

Los módulos de alto nivel (la lógica de negocio) no deben depender de
detalles de bajo nivel (cómo se hace una llamada HTTP); ambos deben depender
de una abstracción.

**Evidencia:** `reservas-service/app/services/reserva_service.py`

```python
from app.services.pagos_client import pagos_client

def crear_reserva(user_id, habitacion_id, fecha_inicio, fecha_fin):
    ...
    pago_aprobado = pagos_client.procesar_pago(reserva.id, monto, user_id)
    nuevo_estado = "confirmada" if pago_aprobado else "cancelada"
    return reserva_repository.update_estado(reserva, nuevo_estado)
```

La regla de negocio más importante del sistema — _"una reserva solo se
confirma cuando el pago se completa correctamente"_ — está escrita en
términos de `pagos_client.procesar_pago(...)`, una abstracción que responde
`True`/`False`. `reserva_service.py` no sabe (ni le importa) que por debajo
eso es una petición HTTP `POST /api/pagos/procesar` con reintentos y manejo
de errores de red; ese detalle vive encapsulado en `PagosClient`. Si
cambiáramos la forma de comunicarnos con Pagos (por ejemplo, a mensajería
asíncrona), la lógica de negocio en `reserva_service.py` no cambiaría.

## Regla de negocio principal

> Una reserva solamente se confirma cuando el pago se completa correctamente.

Implementada en `reservas-service/app/services/reserva_service.py`: la
reserva se crea en estado `pendiente`, se dispara el pago de inmediato contra
`pagos-service` (comunicación interna, nunca expuesta por el Gateway), y
según el resultado la reserva pasa a `confirmada` o `cancelada`.

## Diagramas

### Diagrama de Arquitectura

![Diagrama de Arquitectura](img/Diagrama%20de%20Arquitectura.png)

### Diagrama de Despliegue

![Diagrama de Despliegue](img/Diagrama%20de%20Despliegue.png)

### Diagramas ER

**Usuarios**
![Diagrama ER Usuarios](img/Diagrama%20ER_Usuarios.png)

**Reservas**
![Diagrama ER Reservas](img/Diagrama%20ER_Reservas.png)

**Pagos**
![Diagrama ER Pagos](img/Diagrama%20ER_Pagos.png)

**Reseñas**
![Diagrama ER Reseñas](img/Diagrama%20ER_Resenas.png)

## Cómo levantar el proyecto

```bash
docker compose up --build
docker compose exec reservas-service python -m app.seed   # datos de prueba
```

Ver la colección de Postman (`docs/coleccion.postman.json`) para probar el
flujo completo.
