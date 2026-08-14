# Práctica 2 — Autenticación y Autorización

Software Avanzado · Universidad de San Carlos de Guatemala

## Stack elegido

| Capa                          | Tecnología            | Justificación                                                                                                                                   |
| ----------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend                      | React + Vite          | SPA rápida de levantar, hot-reload, ecosistema maduro para consumo de APIs REST.                                                                |
| Backend de autenticación      | Node.js + Express     | Mismo lenguaje que el frontend (menor context-switching), Express es minimalista y da control total sobre middlewares (clave para JWT/cookies). |
| Microservicio de autorización | Node.js + Express     | Independiente del backend de autenticación, expone un único endpoint de decisión de acceso.                                                     |
| Base de datos                 | PostgreSQL (Supabase) | Relacional, gestionado, soporta índices sobre el hash de correo para búsquedas rápidas sin desencriptar todo.                                   |

## Arquitectura

```
P2/
├── backend-auth/           # Registro, login, JWT, cifrado AES
│   └── src/
│       ├── config/         # env.js, db.js
│       ├── models/         # User.js (estructura de datos)
│       ├── repositories/   # userRepository.js (única capa que habla con Postgres)
│       ├── services/       # cryptoService, jwtService, authService, authorizationClient
│       ├── controllers/    # authController.js
│       ├── middleware/     # authMiddleware (JWT + renovación), authorizationMiddleware
│       ├── routes/         # authRoutes, protectedRoutes
│       └── validators/     # authValidators.js
├── backend-authorization/  # Microservicio independiente de autorización
│   └── src/
│       ├── config/          # permissionsMatrix.js
│       ├── services/        # authorizationService.js
│       ├── controllers/     # authorizationController.js
│       └── routes/
└── frontend/                # React + Vite
    └── src/
        ├── context/          # AuthContext.jsx
        ├── components/       # ProtectedRoute.jsx
        ├── pages/             # Register, Login, Confirmation, ProtectedResource
        └── services/          # apiClient.js, authService.js
```

## Diagrama de secuencia — Login y acceso a ruta protegida

```mermaid
sequenceDiagram
    participant U as Usuario (Browser)
    participant F as Frontend (React)
    participant A as backend-auth
    participant DB as PostgreSQL
    participant Z as backend-authorization

    U->>F: Ingresa credenciales
    F->>A: POST /api/auth/login
    A->>DB: SELECT usuario por email_hash
    DB-->>A: Registro (campos cifrados con AES)
    A->>A: Descifra AES, compara password (bcrypt)
    A->>A: Firma JWT
    A-->>F: Set-Cookie (HTTP-only) + user
    F-->>U: Redirige a /confirmacion

    U->>F: Solicita /route1
    F->>A: GET /api/protected/route1 (cookie incluida)
    A->>A: Verifica JWT (authMiddleware)
    alt token expirado dentro del periodo de gracia
        A->>A: Emite nuevo JWT automáticamente
        A-->>F: Set-Cookie renovada
    end
    A->>Z: POST /api/authorize {role, resource} (retry loop + backoff)
    Z-->>A: {allowed: true/false}
    A-->>F: 200 OK / 403 Forbidden
    F-->>U: Muestra contenido o error
```

## Principios SOLID aplicados

### S — Single Responsibility Principle (Responsabilidad Única)

Cada clase tiene una sola razón para cambiar:

- **`cryptoService.js`**: su única responsabilidad es cifrar/descifrar con AES-256-GCM y generar hashes de búsqueda. No sabe nada de usuarios, JWT ni HTTP.
- **`jwtService.js`**: solo firma, verifica y decide si un token está dentro del periodo de gracia. No sabe cómo se guarda el token (eso es del controller).
- **`userRepository.js`**: es la única pieza del sistema que ejecuta SQL contra `users`. Si cambiamos de PostgreSQL a otra base, solo se toca este archivo.
- **`authorizationClient.js`**: su única tarea es comunicarse de forma resiliente (retry + backoff) con el microservicio de autorización.

```js
// cryptoService.js — solo cifra/descifra, nada más
class CryptoService {
  encrypt(plainText) {
    /* ... */
  }
  decrypt(payloadBase64) {
    /* ... */
  }
  hashForLookup(value) {
    /* ... */
  }
}
```

### O — Open/Closed Principle (Abierto/Cerrado)

El sistema está abierto a extensión pero cerrado a modificación. Ejemplo: la matriz de permisos del microservicio de autorización.

```js
// permissionsMatrix.js
const PERMISSIONS_MATRIX = {
  Admin: ["route1", "route2"],
  Cliente: ["route2"],
};
```

Si mañana se agrega un rol `Supervisor` o una `route3`, se extiende este objeto de configuración **sin tocar** `authorizationService.js` ni el controller que lo consume — la lógica de evaluación (`isAllowed`) no cambia.

### L — Liskov Substitution Principle (Sustitución de Liskov)

`AuthorizationClient` se instancia con parámetros configurables (`baseUrl`, `maxRetries`, `backoffBaseMs`, `timeoutMs`) con valores por defecto tomados de `env.js`:

```js
constructor({ baseUrl = env.authorizationServiceUrl, maxRetries = env.authzMaxRetries, ... } = {}) {
```

Esto permite instanciar una versión de prueba (por ejemplo, apuntando a un mock en tests) que puede sustituir a la instancia real en cualquier parte del código sin romper el contrato: siempre expone `checkAccess(role, resource)` y siempre retorna un booleano.

### I — Interface Segregation Principle (Segregación de Interfaces)

Los validators están separados por caso de uso en vez de tener un validador genérico "de todo":

```js
// authValidators.js
function validateRegister(body) {
  /* ... */
}
function validateLogin(body) {
  /* ... */
}
```

El controller de login solo depende de `validateLogin`, no se ve forzado a conocer ni depender de las reglas de registro (nombre, apellido, rol) que no necesita.

### D — Dependency Inversion Principle (Inversión de Dependencias)

Los módulos de alto nivel (`authService.js`) dependen de abstracciones (`userRepository`, `jwtService`) y no de detalles concretos como el driver `pg` o la librería `jsonwebtoken` directamente:

```js
// authService.js
const userRepository = require("../repositories/userRepository");
const jwtService = require("./jwtService");

class AuthService {
  async login({ email, password }) {
    const user = await userRepository.findByEmail(email); // abstracción, no SQL directo
    const token = jwtService.sign({ sub: user.id, role: user.role }); // abstracción, no jsonwebtoken directo
    return { user, token };
  }
}
```

Así, `AuthService` no necesita cambiar si el repositorio pasa de usar `pg` a un ORM, o si `jwtService` cambia de librería.

## Decisiones de seguridad relevantes

- **Contraseñas**: se hashean con `bcrypt` (irreversible), **no** con AES. AES se reserva para datos que el sistema necesita leer de vuelta (nombre, apellido, correo); una contraseña nunca debe ser reversible, ni siquiera para el propio sistema.
- **Búsqueda por correo cifrado**: como AES-GCM usa un IV aleatorio en cada cifrado, dos cifrados del mismo correo no son iguales. Se guarda además un `email_hash` (HMAC-SHA256 determinístico) solo para indexar/buscar, sin comprometer la confidencialidad del dato.
- **Token nunca visible**: se transmite exclusivamente vía cookie `HttpOnly`, `SameSite=Strict` y `Secure` en producción — nunca en `localStorage` ni en el cuerpo de la respuesta.
- **Fail-closed en autorización**: si el microservicio de autorización no responde tras agotar los reintentos configurados, el acceso se **deniega** por defecto (no se asume acceso permitido ante fallas de comunicación).

## Variables de entorno

### `backend-auth/.env`

```
PORT=4000
DATABASE_URL=postgresql://usuario:password@host:5432/basededatos
JWT_SECRET=...
JWT_LIFETIME_SECONDS=900          # tiempo de vida del JWT
JWT_REFRESH_GRACE_SECONDS=300     # periodo de gracia para renovación automática
AES_SECRET_KEY=...                # 64 caracteres hex (AES-256)
AUTHORIZATION_SERVICE_URL=http://localhost:4001/api/authorize
AUTHZ_MAX_RETRIES=3
AUTHZ_BACKOFF_BASE_MS=300
```

### `backend-authorization/.env`

```
PORT=4001
```

### `frontend/.env`

```
VITE_API_URL=http://localhost:4000/api
```

## Cómo ejecutar

```bash
# 1. Base de datos: correr sql/schema.sql en una instancia PostgreSQL/Supabase

# 2. Microservicio de autorización
cd backend-authorization
cp .env.example .env
npm install
npm run dev

# 3. Backend de autenticación
cd backend-auth
cp .env.example .env   # completar DATABASE_URL, JWT_SECRET, AES_SECRET_KEY
npm install
npm run dev

# 4. Frontend
cd frontend
cp .env.example .env
npm install
npm run dev
```
