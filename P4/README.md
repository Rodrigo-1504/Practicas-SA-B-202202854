# Sistema de Reserva de Hoteles — Práctica 4 (Software Avanzado)

Sistema basado en arquitectura de microservicios que simula la operación de una
plataforma de reservas de hotel: gestión de usuarios, catálogo y reservas de
habitaciones, procesamiento de pagos y reseñas de huéspedes.

## Arquitectura

```
Frontend
   │
API Gateway (Node.js) ──► auth-service (Node.js) ──► authorization-service (Node.js)
   │
   ├──► usuarios-service   (Node.js, GraphQL)
   ├──► reservas-service   (Python,  GraphQL) ──► pagos-service (Python, solo interno)
   └──► resenas-service    (Node.js, REST)
```

- El **API Gateway** es el único punto de entrada. Valida la sesión contra
  `auth-service` y el permiso del rol contra `authorization-service` antes de
  reenviar cualquier petición.
- **pagos-service** no está expuesto por el Gateway: solo `reservas-service`
  le habla directamente, dentro de la red interna de Docker.
- Cada microservicio de negocio tiene su propia base de datos PostgreSQL.

## Cómo levantar el proyecto

```bash
docker compose up --build
```

El Gateway queda disponible en `http://localhost:8080`.

## Estructura de carpetas

```
P4/
├── api-gateway/
├── auth-service/            (Práctica 2)
├── authorization-service/   (Práctica 2)
├── usuarios-service/
├── reservas-service/
├── pagos-service/
├── resenas-service/
├── docker-compose.yml
└── docs/
    ├── diagrama-arquitectura.png
    ├── diagrama-despliegue.png
    ├── diagrama-ER.png
    └── contrato-postman/
```

## Principios SOLID aplicados

A continuación se explican los 5 principios y un ejemplo real del código donde
cada uno se aplica.

### S — Responsabilidad Única (Single Responsibility)

Una clase o módulo debe tener una sola razón para cambiar: una sola tarea de
la que sea responsable, sin mezclar varias preocupaciones distintas en el
mismo lugar.

**Evidencia:** `reservas-service/app/services/pagos_client.py`

Este módulo solo sabe comunicarse con el Servicio de Pagos. No sabe nada de
GraphQL, de la base de datos de reservas, ni de reglas de negocio de
reservación — si mañana cambia la forma de llamar a Pagos, solo se toca este
archivo.

```python
class PagosClient:
    def procesar_pago(self, reserva_id: str, monto: float, metodo_pago: str) -> dict:
        respuesta = requests.post(
            f"{self.base_url}/pagos",
            json={"reservaId": reserva_id, "monto": monto, "metodoPago": metodo_pago},
            timeout=self.timeout,
        )
        respuesta.raise_for_status()
        return respuesta.json()
```

### O — Abierto/Cerrado (Open/Closed)

Un módulo debe poder extenderse (agregar comportamiento nuevo) sin tener que
modificar el código ya existente y probado.

**Evidencia:** `authorization-service/src/config/permissionsMatrix.js`

Para agregar un rol o un recurso nuevo (por ejemplo, un futuro rol
`Recepcionista`) solo se agrega una línea a esta matriz. La lógica que evalúa
permisos (`authorizationService.js`) nunca se modifica.

```javascript
const PERMISSIONS_MATRIX = {
  Admin: ['route1', 'route2', 'usuarios', 'reservas', 'resenas'],
  Cliente: ['route2', 'usuarios', 'reservas', 'resenas'],
};
```

### L — Sustitución de Liskov (Liskov Substitution)

Cualquier implementación que cumpla un mismo "contrato" (misma firma, mismo
comportamiento esperado) debe poder usarse en el lugar de otra sin romper el
sistema que la usa.

**Evidencia:** `api-gateway/src/middleware/authMiddleware.js`

`requireAccessTo(resource)` devuelve una función con la firma estándar de
middleware de Express `(req, res, next)`. Express no necesita saber qué hace
por dentro cada middleware — cualquier función con esa firma puede
sustituirse por otra en la cadena de rutas sin romper nada.

```javascript
function requireAccessTo(resource) {
  return async function (req, res, next) {
    // ...valida sesión y permiso...
    next();
  };
}
```

### I — Segregación de Interfaces (Interface Segregation)

Ningún cliente debe verse obligado a depender de operaciones que no usa. Es
mejor tener varias interfaces pequeñas y específicas que una sola gigante.

**Evidencia:** `usuarios-service/src/graphql/typeDefs.js`

El esquema GraphQL de Usuarios solo expone las operaciones de ese dominio
(`perfil`, `perfiles`, `actualizarPerfil`). Un cliente que solo necesita leer
un perfil no se ve obligado a conocer operaciones de reservas o pagos —cada
microservicio expone únicamente lo que le corresponde.

```graphql
type Query {
  perfil(userId: ID!): Perfil
  perfiles: [Perfil!]!
}

type Mutation {
  actualizarPerfil(userId: ID!, datos: ActualizarPerfilInput!): Perfil!
}
```

### D — Inversión de Dependencias (Dependency Inversion)

Los módulos de alto nivel (la lógica de negocio) no deben depender de
detalles concretos (como una librería HTTP específica), sino de una
abstracción que oculte esos detalles.

**Evidencia:** `reservas-service/app/resolvers.py`

El resolver `crearReserva` (lógica de negocio de alto nivel) no sabe qué
librería HTTP usa `PagosClient` ni cómo está armada la petición — solo conoce
el método `procesar_pago(...)`. Si mañana Pagos cambia de REST a otro
protocolo, el resolver no se entera.

```python
pago = pagos_client.procesar_pago(
    reserva_id=reserva.id,
    monto=monto_total,
    metodo_pago=datos["metodoPago"],
)
```
