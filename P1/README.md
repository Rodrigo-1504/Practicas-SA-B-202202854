# API de Solicitudes Operativas — Academia (ficticia)

API REST en Node.js + Express + PostgreSQL (Supabase) para gestionar solicitudes internas.

## Estructura del proyecto

```
src/
├── app.js                      # Configuración de Express (middlewares, rutas, errores)
├── server.js                   # Punto de entrada: verifica BD y levanta el servidor
├── config/database.js          # Pool de conexión a PostgreSQL/Supabase
├── db/schema.sql                # DDL de la tabla solicitudes
├── routes/solicitudes.routes.js # Definición de rutas + inyección de dependencias
├── controllers/                 # Capa HTTP (req/res)
├── services/                    # Reglas de negocio
├── repositories/                # Acceso a datos (SQL parametrizado)
├── validators/                  # Reglas de validación por operación
└── middlewares/                 # Validación centralizada y manejo de errores
```

## 1. Crear el proyecto en Supabase

1. Entra a [supabase.com](https://supabase.com) y crea un proyecto nuevo.
2. Ve a **SQL Editor** y ejecuta el contenido de `src/db/schema.sql`. Esto crea la tabla `solicitudes`, sus restricciones y el trigger que mantiene `actualizado_en`.
3. Ve a **Project Settings → Database → Connection string → URI** y copia la cadena de conexión (reemplaza `[YOUR-PASSWORD]` por tu contraseña de base de datos).
   - Para desarrollo local puedes usar la conexión directa (puerto `5432`).
   - Para despliegues serverless (Vercel, Lambda, etc.) usa el **Connection Pooler** (puerto `6543`, modo `transaction`), porque esos entornos abren muchas conexiones cortas y el pool de Supabase evita agotar los `max_connections` de Postgres.

## 2. Configurar variables de entorno

```bash
cp .env.example .env
```

Edita `.env` y coloca tu `DATABASE_URL` real. **Nunca** subas `.env` al repositorio (ya está en `.gitignore`).

## 3. Instalar y ejecutar

```bash
npm install
npm run dev     # con recarga automática (nodemon)
# o
npm start       # producción
```

Al iniciar, `server.js` valida la conexión a la base de datos antes de aceptar tráfico; si falla, el proceso termina con un mensaje claro en lugar de aceptar peticiones sin BD disponible.

## 4. Endpoints

Base: `http://localhost:3000/api/solicitudes`

| Método | Ruta                | Descripción                                   |
|--------|---------------------|------------------------------------------------|
| GET    | `/`                 | Lista todas las solicitudes (filtros opcionales `?estado=` y `?area_solicitante=`) |
| GET    | `/:id`              | Obtiene una solicitud por id                   |
| POST   | `/`                 | Registra una nueva solicitud                   |
| PUT    | `/:id`              | Reemplaza completamente una solicitud          |
| PATCH  | `/:id/estado`       | Actualiza únicamente el campo `estado`         |
| DELETE | `/:id`              | Elimina una solicitud                          |

### Ejemplos

**Crear:**
```bash
curl -X POST http://localhost:3000/api/solicitudes \
  -H "Content-Type: application/json" \
  -d '{
        "titulo": "Compra de proyector para aula 3",
        "area_solicitante": "Coordinación Académica",
        "prioridad": 3,
        "costo_estimado": 450.00
      }'
```

**Listar:**
```bash
curl http://localhost:3000/api/solicitudes?estado=registrada
```

**Actualizar solo el estado:**
```bash
curl -X PATCH http://localhost:3000/api/solicitudes/<id>/estado \
  -H "Content-Type: application/json" \
  -d '{"estado": "en_proceso"}'
```

**Reemplazar completa:**
```bash
curl -X PUT http://localhost:3000/api/solicitudes/<id> \
  -H "Content-Type: application/json" \
  -d '{
        "titulo": "Compra de proyector (actualizado)",
        "area_solicitante": "Coordinación Académica",
        "prioridad": 4,
        "costo_estimado": 500.00,
        "estado": "en_proceso"
      }'
```

**Eliminar:**
```bash
curl -X DELETE http://localhost:3000/api/solicitudes/<id>
```

## 5. Aplicación de principios SOLID

- **SRP (Responsabilidad Única):** cada capa hace una sola cosa — `controller` traduce HTTP, `service` aplica reglas de negocio, `repository` ejecuta SQL, `validator` define reglas de entrada. Ningún archivo mezcla estas responsabilidades.
- **OCP (Abierto/Cerrado):** `SolicitudesRepository` puede extenderse (nuevos métodos de consulta) o sustituirse por otra implementación (otro motor de BD, un caché) sin modificar `SolicitudesService`, porque este último solo depende del contrato de métodos, no de la implementación.
- **LSP (Sustitución de Liskov):** cualquier repositorio que implemente `findAll/findById/create/update/patchEstado/remove` con la misma firma puede reemplazar a `SolicitudesRepository` (por ejemplo, un repositorio en memoria para pruebas) sin romper `SolicitudesService`.
- **ISP (Segregación de Interfaces):** los validadores están separados por operación (`validarCreacion`, `validarActualizacionCompleta`, `validarActualizacionEstado`) para que cada ruta reciba solo las reglas que necesita, en vez de un único validador "genérico" sobrecargado.
- **DIP (Inversión de Dependencias):** `SolicitudesService` y `SolicitudesController` reciben sus dependencias por constructor (`repository`, `service`) en lugar de crearlas internamente. El único lugar que conoce las implementaciones concretas es `routes/solicitudes.routes.js`, donde se ensambla todo.

## 6. Decisiones de diseño y alternativas consideradas

- **Capas explícitas (repository/service/controller) vs. todo en el controlador:** se eligió la separación en capas porque, aunque añade algunos archivos, hace que la lógica de negocio y el acceso a datos sean testeables de forma aislada (se puede probar `SolicitudesService` con un repositorio falso, sin BD real) y facilita cambios futuros (por ejemplo, agregar caché o cambiar de Supabase a otro Postgres) sin tocar el resto del sistema. Es la opción más mantenible a mediano plazo, aunque un CRUD tan simple podría "funcionar" con menos archivos.
- **`PATCH /:id/estado` en vez de `PATCH /:id` con body parcial:** se prefirió un sub-recurso explícito (`/estado`) porque comunica intención en la propia URL, evita ambigüedad sobre qué campos acepta un PATCH genérico, y permite aplicarle reglas de negocio específicas (por ejemplo, impedir cambiar el estado de una solicitud ya `completada` o `cancelada`) sin que choquen con las validaciones del PUT completo.
- **`express-validator` vs. validación manual:** se eligió `express-validator` por ser declarativo, integrarse de forma nativa con middlewares de Express y reducir código repetido de validación (`if (!titulo) ...`) en cada handler.
- **Consultas SQL parametrizadas con `pg` vs. un ORM (Prisma/Sequelize):** para un dominio tan acotado (una sola entidad), SQL parametrizado directo es más transparente, tiene menos dependencias y sigue siendo completamente seguro contra inyección SQL, siempre que —como aquí— nunca se concatenen valores en la query. Un ORM aportaría valor si el dominio creciera con relaciones más complejas.

## 7. Seguridad implementada

- Consultas 100% parametrizadas (`$1, $2, ...`); nunca se concatenan valores del usuario en el SQL.
- Validación estricta de tipos, longitudes y rangos antes de tocar la base de datos (`express-validator`).
- Restricciones (`CHECK`, `NOT NULL`) también a nivel de base de datos, como segunda capa de defensa.
- `helmet` para cabeceras HTTP seguras y `cors` configurado explícitamente.
- Límite de tamaño de payload JSON (`100kb`) para mitigar abuso.
- Manejo de errores centralizado: los errores inesperados nunca exponen detalles internos (stack traces, mensajes de `pg`) al cliente.
- Conexión a Supabase vía SSL y credenciales solo en variables de entorno (`.env`, excluido de git).
- Recomendación operativa: crear en Supabase un rol de base de datos con privilegios mínimos (solo `SELECT/INSERT/UPDATE/DELETE` sobre `solicitudes`) en lugar de usar el usuario `postgres` con privilegios completos en producción.
