# API REST - Gestión de Solicitudes Operativas

> Práctica 1 - Software Avanzado
> Segundo Semestre 2026

---

# Integrante

- Nombre: Rodrigo Tahuite
- Carné: 202202854
- Sección: B

---

# Descripción

Este proyecto consiste en el desarrollo de una API REST para gestionar solicitudes operativas de una academia ficticia.

El sistema permite administrar solicitudes mediante operaciones CRUD, aplicando principios SOLID, buenas prácticas de Clean Code y una arquitectura por capas.

---

# Objetivos

- Implementar una API REST.
- Aplicar correctamente los cinco principios SOLID.
- Utilizar PostgreSQL como almacenamiento persistente.
- Implementar buenas prácticas de desarrollo.
- Utilizar IA de forma responsable para apoyar el desarrollo.

---

# Tecnologías utilizadas

- Node.js
- Express.js
- PostgreSQL (Supabase)
- npm
- dotenv
- (otras librerías)

---

# Arquitectura del proyecto

```
src/
│
├── config/
├── controllers/
├── db/
├── middleware/
├── repositories/
├── routes/
├── services/
├── utils/
└── validators/
```

## Descripción de cada carpeta

| Carpeta      | Función                     |
| ------------ | --------------------------- |
| config       | Configuración general       |
| controllers  | Manejan las peticiones HTTP |
| services     | Lógica de negocio           |
| repositories | Acceso a base de datos      |
| routes       | Definición de endpoints     |
| middleware   | Validaciones y filtros      |
| validators   | Validación de datos         |
| db           | Conexión a PostgreSQL       |
| utils        | Funciones auxiliares        |

---

# Base de datos

## Tabla Solicitudes

| Campo            | Tipo    |
| ---------------- | ------- |
| id               | UUID    |
| titulo           | String  |
| area_solicitante | String  |
| prioridad        | Integer |
| costo_estimado   | Decimal |
| estado           | String  |

---

# Instalación

## Clonar repositorio

```bash
git clone ...
```

## Instalar dependencias

```bash
npm install
```

## Variables de entorno

Crear un archivo `.env`

```env
PORT=3000
NODE_ENV = development

DATABASE_URL =

DB_SSL=true
```

## Ejecutar

```bash
npm run dev
```

---

# Endpoints

## Obtener todas las solicitudes

```
GET /solicitudes
```

## Obtener una solicitud

```
GET /solicitudes/:id
```

## Crear solicitud

```
POST /solicitudes
```

## Actualizar solicitud

```
PUT /solicitudes/:id
```

## Actualizar estado

```
PATCH /solicitudes/:id/estado
```

## Eliminar

```
DELETE /solicitudes/:id
```

---

# Ejemplo JSON

```json
{
  "titulo": "Actualizar laboratorio",
  "area_solicitante": "Infraestructura",
  "prioridad": 4,
  "costo_estimado": 3500.5,
  "estado": "Registrada"
}
```

---

# Aplicación de los principios SOLID

## S - Single Responsibility Principle

### Explicación

Cada clase/archivo debe mantener una unica responsabilidad, en este caso por eso tenemos archivos diferentes para cada cosa, tenemos un archivo encargado del motor de la base de datos (repository), tenemos otro archivo solo para aplicar reglas de negocio (servides). Gracias a esta separación, cada componente tiene un único motivo para cambiar.

### Evidencia

```javascript
async findById(id) {
  const { rows } = await this.pool.query(
    `SELECT id, titulo, area_solicitante, prioridad, costo_estimado, estado, creado_en, actualizado_en
     FROM solicitudes
     WHERE id = $1`,
    [id]
  );

  return rows[0] ?? null;
}
```

Justificación: esta clase no valida datos, no arma respuestas HTTP ni conoce reglas de negocio; su única responsabilidad es ejecutar SQL parametrizado y devolver filas.

---

## O - Open Closed Principle

### Explicación

El servicio está diseñado para trabajar con cualquier repositorio que implemente los métodos esperados. Si en el futuro se desea cambiar PostgreSQL por otro sistema de almacenamiento, solo sería necesario crear un nuevo repositorio sin modificar la lógica del servicio. De esta manera el código se puede seguir extendiendo, pero quedaria cerrado para modificar su funcionamiento.

### Evidencia

```javascript
export class SolicitudesService {
  constructor(repository) {
    this.repository = repository;
  }

  async listar(filtros) {
    return this.repository.findAll(filtros);
  }
}
```

Justificación: el servicio recibe el repositorio como dependencia externa; para extender o cambiar el comportamiento de acceso a datos no es necesario tocar `SolicitudesService`, solo la implementación del repositorio.

---

## L - Liskov Substitution Principle

### Explicación

El funcionamiento del servicio no se basa en la implementación concreta del repositorio, sino en el comportamiento que proporciona. El servicio no requerirá cambios si se sustituye el repositorio actual por cualquier clase que aplique los mismos métodos (findAll, findById, create, update, patchEstado y remove). Esto hace más fácil la modificación de la tecnología de persistencia o la realización de pruebas sin que el resto del sistema se vea afectado.

### Evidencia

```javascript
/**
 * Contrato esperado por SolicitudesService:
 *   findAll(filters) -> Promise<Solicitud[]>
 *   findById(id) -> Promise<Solicitud | null>
 *   create(data) -> Promise<Solicitud>
 *   update(id, data) -> Promise<Solicitud | null>
 *   patchEstado(id, estado) -> Promise<Solicitud | null>
 *   remove(id) -> Promise<boolean>
 */
export class SolicitudesRepository {
  constructor(pool) {
    this.pool = pool;
  }
  // ...
}
```

Justificación: el contrato documentado en el comentario define exactamente qué debe cumplir cualquier clase que quiera "hacer de repositorio"; mientras se respete esa firma, es intercambiable sin que `SolicitudesService` note la diferencia.

---

## I - Interface Segregation Principle

### Explicación

Aqui cada operacion utiliza unicamente lo que necesita. Es decir, que la operacion utiliza unicamente los validadores necesarios y no depende de un conjunto de validadores utilizados en otras operaciones. Esto evita que un modulo dependa de funcionalidades que no necesita.

### Evidencia

```javascript
export const validarActualizacionEstado = [
  idValidator,
  body("estado")
    .notEmpty()
    .withMessage("El estado es obligatorio")
    .isIn(ESTADOS_VALIDOS)
    .withMessage(`El estado debe ser uno de: ${ESTADOS_VALIDOS.join(", ")}`),
];
```

Justificación: la ruta `PATCH /:id/estado` solo depende de esta validación pequeña y específica, no del validador completo (`validarActualizacionCompleta`) que exige título, área, prioridad y costo.

---

## D - Dependency Inversion Principle

### Explicación

Aqui los modulos de alto nivel no deberian depender de las implementaciones concretas de bajo nivel, sino que deben depender de sus abstracciones que se inyectan en el constructor.

### Evidencia

```javascript
const repository = new SolicitudesRepository(pool);
const service = new SolicitudesService(repository);
const controller = new SolicitudesController(service);
```

Justificación: `SolicitudesService` no crea su propio `SolicitudesRepository` ni conoce `pool`; lo recibe ya construido. Esto invierte la dependencia: en vez de que el servicio dependa del detalle concreto de conexión, depende de una abstracción que le llega desde afuera.

---

# Uso de Inteligencia Artificial

## Prompt 1

### Prompt

```
Actúa como un desarrollador senior especializado en backend y código seguro.
Necesito desarrollar una API REST  para una academia ficticia que permita gestionar solicitudes operativas. Cada solicitud representa una petición interna y contiene los siguientes datos:
- id (UUID o entero)
- titulo
- area_solicitante
- prioridad (1-5)
- costo_estimado
- estado (registrada, en_proceso, completada, cancelada)
La API debe almacenar la información en una base de datos PostgreSQL utilizando Supabase como proveedor. Incluye la configuración de la conexión mediante variables de entorno (.env) y explica cómo conectar el proyecto con la base de datos, e implementar los siguientes endpoints:
- GET: obtener todas las solicitudes.
- POST: registrar una nueva solicitud.
- PUT: actualizar completamente una solicitud.
- DELETE: eliminar una solicitud.
- PATCH: actualizar únicamente el estado de una solicitud.
Genera una solución que:
- Aplique correctamente los principios SOLID y Clean Code.
- Escriba código seguro con validación de entradas, manejo de errores, consultas parametrizadas y prevención de SQL Injection.
- Utilice nombres descriptivos, funciones con una única responsabilidad y evite duplicación de código.
- Explique brevemente cómo se aplica cada principio SOLID en el proyecto.
- Si existen varias alternativas de implementación, recomienda la más mantenible y justifica la decisión.
Genera el proyecto paso a paso, explicando cada archivo antes de escribir el código. No omitas ningún archivo necesario para que el proyecto quede completo y listo para ejecutarse.

```

### Respuesta obtenida

Voy a construir el proyecto por capas (routes → controllers → services → repositories → DB), para que cada archivo tenga una única responsabilidad y las dependencias siempre apunten hacia abstracciones, no hacia detalles concretos. Te explico cada archivo antes de crearlo.

## 1. `package.json` — dependencias y scripts

Uso Express (framework HTTP), `pg` (driver PostgreSQL, con soporte nativo de _parameterized queries_), `express-validator` (validación de entradas), `helmet` (cabeceras de seguridad), `cors`, `dotenv` y `uuid`. `nodemon` solo en desarrollo.## 2. `.env.example` — configuración de conexión a Supabase

Nunca se hardcodean credenciales. Este archivo documenta las variables necesarias; el `.env` real (con los valores reales) nunca se sube a control de versiones.## 3. `src/db/schema.sql` — definición de la tabla

Restricciones a nivel de base de datos (`CHECK`, `NOT NULL`) como segunda línea de defensa además de la validación en la API — nunca confiar en una sola capa.## 4. `src/config/database.js` — capa de conexión

Único punto donde se configura el `Pool` de `pg`. Nadie más en el proyecto sabe cómo se construye la conexión: si mañana cambias de proveedor, solo tocas este archivo (Open/Closed).## 5. `src/utils/ApiError.js` — errores de dominio

Clase de error controlada para distinguir errores esperados (404, 400, 409) de errores inesperados, sin filtrar detalles internos al cliente.## 6. `src/repositories/solicitudes.repository.js` — acceso a datos

Única responsabilidad: hablar con la base de datos. **Todas** las consultas son parametrizadas (`$1, $2, ...`), nunca concatenación de strings — así se elimina la superficie de SQL Injection. Es una clase que recibe el `pool` por constructor (inyección de dependencias), no lo importa directamente: eso permite sustituirla por un _mock_ en pruebas o por otra implementación sin tocar la capa de servicio (Dependency Inversion + Liskov: cualquier repositorio que cumpla el mismo contrato de métodos es intercambiable).## 7. `src/services/solicitudes.service.js` — lógica de negocio

No sabe nada de HTTP ni de SQL. Recibe un repositorio por constructor (nunca crea su propia conexión) y traduce reglas de negocio ("no existe" → `ApiError.notFound`). Esto es Dependency Inversion en la práctica: el servicio depende de la _abstracción_ (el contrato del repositorio), no de `pg` directamente.## 8. `src/validators/solicitud.validator.js` — validación de entrada

Cada operación (crear, reemplazar, patch) tiene **solo** las reglas que necesita (Interface Segregation: no le imponemos a un PATCH las validaciones completas de un POST). Aquí se sanitiza y valida tipo, rango y formato antes de que el dato toque la base de datos.## 9. `src/middlewares/validateRequest.js` y `errorHandler.js`

Un middleware corta la petición si la validación falla (400 con detalle de campos); el otro centraliza el manejo de errores para que ningún controlador tenga que preocuparse por formatear respuestas de error ni filtrar stack traces al cliente.## 10. `src/controllers/solicitudes.controller.js` — capa HTTP

Traduce `req`/`res` a llamadas al servicio y viceversa. No contiene lógica de negocio ni SQL — su única responsabilidad es el protocolo HTTP. Cada handler delega errores a `next(error)`, para que el middleware central los procese.## 11. `src/routes/solicitudes.routes.js` — ensamblado de dependencias

Aquí se "cablean" las capas: `pool → repository → service → controller`. Es el único lugar del proyecto que conoce todas las piezas concretas; todo lo demás solo conoce sus propias dependencias inyectadas.## 12. `src/app.js` y `src/server.js` — arranque de la aplicación

`app.js` configura Express (seguridad HTTP, parseo JSON, rutas, manejo de errores) sin arrancar el servidor. `server.js` es el único responsable de escuchar en un puerto y verificar la conexión a la base de datos al iniciar — separar ambos facilita testear `app` con supertest sin abrir sockets reales.Ahora el `README.md` con la guía de conexión a Supabase, ejecución y ejemplos de cada endpoint, y la explicación de SOLID aplicada al proyecto.Ahora empaqueto el proyecto completo para que lo puedas descargar.Limpio. Rápida verificación de sintaxis para asegurar que no haya errores en el código antes de entregarlo.Todos los archivos pasan la verificación de sintaxis sin errores.El proyecto está completo y verificado sintácticamente. Estructura por capas: `routes → controllers → services → repositories → PostgreSQL`, con `.env.example`, `schema.sql` y `README.md` con la guía de conexión a Supabase, ejemplos `curl` de cada endpoint, la justificación de SOLID y las decisiones de diseño (por qué capas separadas, por qué `PATCH /:id/estado`, por qué SQL parametrizado en vez de ORM).

Puntos de seguridad clave a recordar al desplegar:

- En Supabase, crea un rol con privilegios mínimos sobre `solicitudes` en vez de usar el usuario `postgres` en producción.
- Usa el **Connection Pooler** (puerto 6543) si despliegas en un entorno serverless.
- Nunca subas `.env` al repositorio.

¿Quieres que agregue algo más, como pruebas automatizadas (Jest/Supertest) o un `Dockerfile` para contenerizar la API?

---

## Prompt 2

### Prompt

```
Revisa la arquitectura de esta API REST desarrollada con Node.js, Express y PostgreSQL.

Analiza si realmente se están aplicando correctamente los cinco principios SOLID.

Si encuentras clases o archivos con demasiadas responsabilidades, dependencias innecesarias o violaciones de Clean Code, refactoriza el código.

Mantén una arquitectura por capas (routes, controllers, services, repositories, validators y config).

Explica cada cambio realizado y justifica por qué mejora la mantenibilidad, escalabilidad y legibilidad del proyecto.
```

### Respuesta Obtenida

Voy a revisar la arquitectura con ojo crítico. Encontré violaciones reales, no cosméticas — te explico cada una y el fix.

## Problemas detectados

**1. Efecto secundario oculto en `config/database.js` (viola DIP y Clean Code)**
El módulo creaba el `Pool` y lanzaba una excepción **al momento de importarlo**, no al usarlo. Esto significa que cualquier archivo que solo quisiera importar `app.js` (por ejemplo, un test con supertest) arrastraba una conexión real a Postgres y fallaba si `DATABASE_URL` no existía. Un módulo de configuración no debería tener efectos secundarios en tiempo de import — debe **exportar una fábrica** que se invoque explícitamente desde el punto de entrada.

**2. `routes/solicitudes.routes.js` mezclaba dos responsabilidades (viola SRP)**
El archivo hacía dos cosas distintas: (a) construir `repository → service → controller` (composición de dependencias) y (b) declarar las rutas HTTP. Eso lo acoplaba directamente al `pool` concreto de Postgres — una violación de DIP, porque el archivo de rutas terminaba "sabiendo" cómo se construye la infraestructura de base de datos. Separé la **composición** (que ahora vive solo en `server.js`, el _composition root_) de la **declaración de rutas** (que ahora es una función pura `createSolicitudesRouter(controller)`).

**3. `app.js` dependía indirectamente de la base de datos**
Como `app.js` importaba `solicitudesRouter`, y ese router importaba `pool`, `app.js` terminaba acoplado a Postgres aunque su única responsabilidad debería ser ensamblar middlewares HTTP. Ahora `createApp({ solicitudesRouter })` recibe el router ya armado — no conoce nada de la base de datos.

**4. Duplicación de `ESTADOS_VALIDOS` (viola DRY / Clean Code)**
El arreglo de estados válidos estaba **copiado y pegado** en `solicitudes.service.js` y en `solicitud.validator.js`. Si mañana se agrega un estado nuevo, hay que recordar tocar dos archivos — fuente de bugs. Lo extraje a `constants/estados.js` como única fuente de verdad.

**5. Boilerplate repetitivo en el controlador (Clean Code)**
Cada método del controlador se "bindeaba" manualmente en el constructor (`this.listar = this.listar.bind(this)` × 6). Lo reemplacé por _class fields_ con arrow functions, que se auto-vinculan — elimina 6 líneas redundantes sin cambiar el comportamiento.

Ningún cambio toca `repositories/solicitudes.repository.js` ni `middlewares/` — ya cumplían bien su única responsabilidad (SQL parametrizado y manejo de errores, respectivamente).

Aplico los cambios:Ahora actualizo `service.js` y `validator.js` para usar la constante única en vez de la duplicada:Ahora el controlador, eliminando el boilerplate de `.bind(this)`:Verifico sintaxis de todos los archivos y que el servidor arranque correctamente contra una base de datos de prueba:Confirmado: `app.js` ahora se puede importar y probar (por ejemplo con `supertest`) sin ninguna variable de entorno de base de datos definida — eso era imposible en la versión anterior, y es la mejor prueba de que el desacoplamiento funcionó.Actualizo el `README.md` para que refleje la nueva arquitectura (agrego `constants/`, y amplío la sección de DIP con el patrón de composition root):Ahora agrego una nota sobre la deduplicación de `ESTADOS_VALIDOS`, ya que es una violación real de Clean Code (DRY) que corregí en esta revisión:Este archivo ya refleja el proyecto correctamente; no hace falta modificarlo, ya que los detalles de esta refactorización son decisiones técnicas mías, no hechos nuevos que Rodrigo haya declarado.

## Resumen de la revisión

| Problema                                                                       | Principio afectado | Solución                                                       |
| ------------------------------------------------------------------------------ | ------------------ | -------------------------------------------------------------- |
| `config/database.js` creaba el pool y validaba `DATABASE_URL` al importarse    | DIP + testabilidad | `createPool()` como fábrica, invocada solo desde `server.js`   |
| `routes.js` construía `repository/service/controller` además de declarar rutas | SRP                | `createSolicitudesRouter(controller)`: solo declara rutas      |
| `app.js` dependía indirectamente de Postgres a través del router               | DIP                | `createApp({ solicitudesRouter })`: recibe el router ya armado |
| `ESTADOS_VALIDOS` duplicado en `service.js` y `validator.js`                   | DRY / Clean Code   | `constants/estados.js` como única fuente de verdad             |
| `.bind(this)` repetido 6 veces en el controlador                               | Clean Code         | _Class fields_ con arrow functions auto-vinculadas             |

**Verificación de que el desacoplamiento es real** (no solo cosmético): confirmé con código que `createApp()` se puede invocar y probar sin ninguna variable de entorno de base de datos definida — algo imposible en la versión anterior, donde solo _importar_ `app.js` disparaba la validación de `DATABASE_URL`.

Ningún cambio tocó `repositories/`, `middlewares/`, ni la lógica SQL — esas capas ya cumplían bien su responsabilidad. El proyecto sigue siendo un CRUD sencillo, así que si sientes que ahora hay "demasiados archivos pequeños", es una tensión real entre SRP y simplicidad; la justifico porque a partir de este tamaño (5 capas, lógica de negocio con reglas de transición de estado) la ganancia en testabilidad ya compensa el costo de indirección — pero es válido cuestionarlo si el proyecto no va a crecer más.

## ¿Quieres que ahora agregue pruebas automatizadas (Jest + Supertest) que aprovechen justamente este desacoplamiento nuevo — por ejemplo, testear `SolicitudesService` con un repositorio falso, sin tocar Postgres?

## Prompt 3

### Prompt

```
Actúa como un auditor de seguridad especializado en aplicaciones backend desarrolladas con Node.js y PostgreSQL.
Revisa el código de esta API REST buscando posibles vulnerabilidades relacionadas con:
- SQL Injection
- validación insuficiente de entradas
- manejo incorrecto de errores
- exposición de información sensible
- malas prácticas de seguridad
No cambies la funcionalidad del proyecto; únicamente mejora su seguridad y explica cada modificación.
```

### Respuesta Obtenida

Voy a auditar el código real, no solo en teoría — reviso cada archivo actual antes de decidir qué cambiar.Bien, dependencias ya alineadas. Reviso las capas restantes (repository, service, controller, validator) y el `.env.example` para completar la auditoría.Sin cambios — 100% parametrizado, sin concatenación de valores. Reviso el resto:Encontré tres brechas reales que aún no estaban cubiertas. Las corrijo:

**A) `errorHandler.js` no distinguía errores de parseo del cliente (JSON malformado, payload excesivo) de errores internos reales** — ambos caían en el mismo `500 Error interno del servidor`. Esto es "manejo incorrecto de errores": un `400 Bad Request` mal enviado por el cliente no es un fallo del servidor, y devolver 500 en ese caso es semánticamente incorrecto y dificulta el diagnóstico para quien integra la API.**B) Los validadores no acotaban `costo_estimado` por arriba ni rechazaban caracteres de control en texto libre.** Sin un tope, un valor extremo puede provocar un error de _overflow_ numérico en Postgres (la columna es `NUMERIC(12,2)`) que termina como un 500 confuso en vez de un 400 claro. Y sin filtrar caracteres de control, es posible almacenar bytes no imprimibles (`\x00`–`\x1F`) en `titulo`/`area_solicitante`, que pueden corromper exportaciones, logs o UIs que consuman esos datos más adelante.**C) El pool de PostgreSQL no tenía `statement_timeout`.** Sin él, una consulta anómalamente lenta (por ejemplo, por degradación de red hacia Supabase o un bloqueo inesperado en la tabla) puede quedarse colgada indefinidamente, agotando las 10 conexiones del pool y dejando la API sin poder atender más peticiones — una forma de denegación de servicio por agotamiento de recursos, no por ataque intencional, pero igual de real en producción.Actualizo el README con estos tres hallazgos adicionales, coherente con la tabla de auditoría ya existente:Verifico que todo compile, corro `npm audit` sobre las dependencias declaradas, y repaqueto:**D) `uuid` está en `package.json` pero no se usa en ningún archivo** — la generación de UUIDs ocurre en Postgres (`gen_random_uuid()` en `schema.sql`), no en Node. Y `npm audit` reporta una vulnerabilidad de severidad moderada justo en esa dependencia no utilizada. Una dependencia que no se usa solo aporta superficie de ataque sin ningún beneficio — la elimino en vez de parchearla.`npm audit` confirma **0 vulnerabilidades** tras el fix. Reempaqueto el proyecto final:## Resumen de la auditoría

El proyecto ya traía implementadas mitigaciones sólidas (SSL con validación de certificado, rate limiting, autenticación opcional por API key, CORS restringible, `hpp`, logging de accesos, saneo del 404) — las verifiqué una por una contra el código real, no las di por hechas. Lo que encontré y corregí en esta pasada:

| #   | Hallazgo                                                                             | Categoría                                        | Fix                                                 |
| --- | ------------------------------------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------- |
| A   | JSON malformado / payload excesivo devolvían `500` en vez de `400`/`413`             | Manejo incorrecto de errores                     | `errorHandler.js` distingue errores del body-parser |
| B   | `costo_estimado` sin tope superior (riesgo de overflow en `NUMERIC(12,2)`)           | Validación insuficiente                          | `max: 9999999999.99`                                |
| B   | `titulo`/`area_solicitante` aceptaban caracteres de control no imprimibles           | Validación insuficiente                          | Regex que los rechaza                               |
| C   | Pool de Postgres sin `statement_timeout`                                             | Mala práctica (agotamiento de recursos)          | `statement_timeout: 10000`                          |
| D   | `uuid` en `package.json` sin usarse en el código, con vulnerabilidad moderada activa | Exposición innecesaria / dependencia sin auditar | Eliminada; `npm audit` → 0 vulnerabilidades         |

**Confirmado sin cambios porque ya estaba bien:** las queries siguen 100% parametrizadas (revisé cada método del repositorio), el error handler nunca filtra stack traces ni mensajes de `pg`, y no hay mass assignment posible porque el repositorio destructura explícitamente solo los campos esperados aunque `req.body` traiga campos extra.

**No implementado a propósito:** `.escape()` en texto libre — lo explico en el README: escapar al guardar corrompería el dato original y no protege todos los contextos de salida; el escapado le corresponde a quien renderiza, no a la API. Tampoco convertí el API key opcional en obligatorio por defecto, para no romper la funcionalidad actual sin configuración explícita — pero el `console.warn` al arrancar ya deja claro el riesgo si se despliega sin `API_KEY`/`ALLOWED_ORIGINS`.

---

# Mejoras implementadas

- Validaciones
- Manejo de errores
- Seguridad
- Organización por capas
- Código reutilizable

---
