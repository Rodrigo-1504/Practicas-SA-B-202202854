## 1. Diagrama de Arquitectura General

![Arquitectura General del Sistema](img/Diagrama%20General.png)

## 2. Integración con el servicio de autenticación (Práctica 2)

El sistema utiliza un esquema de autenticación en dos capas:

1. **OAuth corporativo**: emite el token de acceso con un tiempo de vida de 12 horas. Es el mecanismo de autenticación principal contra el cual se validan todas las peticiones que llegan al API Gateway.

2. **Módulo de autenticación y autorización (Práctica 2)**: complementa al OAuth corporativo gestionando permisos y accesos a nivel de rol. Está compuesto por dos servicios independientes desarrollados previamente:
   - **Servicio de autenticación**: valida credenciales, gestiona el registro/login y emite el JWT en una cookie HTTP-only (nunca en localStorage/sessionStorage). Los datos sensibles del usuario (nombre, apellido, correo, contraseña) se almacenan cifrados con AES.
   - **Servicio de autorización**: microservicio independiente que valida los permisos asociados al rol del usuario (Admin o Cliente) sobre cada recurso solicitado, con comunicación HTTP y política de reintentos (retry loop con backoff configurable).

**Flujo de integración:**

1. El cliente se autentica y el OAuth corporativo emite el token (12h de vida).
2. Cada petición al API Gateway incluye el token vía cookie HTTP-only.
3. El Gateway consulta al Servicio de Autenticación OAuth, que a su vez valida contra el Módulo de Autenticación (Práctica 2) los permisos y el rol del usuario.
4. Solo si el usuario tiene el rol adecuado (por ejemplo, para actuar como maker, checker o authorizer dentro del flujo de aprobación) el Gateway enruta la petición al microservicio correspondiente.

Este esquema permite reutilizar el módulo ya construido en la Práctica 2 como la capa de gestión de permisos y accesos del nuevo sistema, sin duplicar lógica de autenticación.

## 3. Diseño de microservicios

El sistema se compone de 3 microservicios principales, cada uno con una responsabilidad única y su propia base de datos.

### 3.1 Servicio de Carga

**Responsabilidad:** recibir los archivos CSV con las transacciones masivas (transferencias, pagos, depósitos en lote), validarlos contra las reglas internas del negocio (saldo disponible, límites de transacción, cuentas válidas, prevención de fraude) y almacenarlos en Cloud Storage.

**Entidades principales:**

- `Lote`: agrupa las transacciones cargadas en un mismo archivo CSV.
- `Transacción`: registro individual dentro del lote, antes de pasar por el flujo de aprobación.
- `ResultadoValidación`: resultado de aplicar las reglas de negocio a cada transacción (aprobada/rechazada y motivo).

**Comunicación:**

- Recibe la petición desde el API Gateway (síncrono, REST).
- Sube el archivo CSV a Almacenamiento Cloud Storage (síncrono).
- Envía eventos al Servicio de Logging (asíncrono).
- Una vez validado, entrega el lote al Servicio de Transacciones para iniciar el flujo de aprobación (síncrono, REST).

**Datos que recibe:** archivo CSV con transacciones masivas.
**Datos que produce:** lote validado (o rechazado) listo para el flujo de aprobación.

### 3.2 Servicio de Transacciones

**Responsabilidad:** gestionar el flujo de aprobación de 3 pasos (maker-checker-authorizer), mantener el historial consultable y descargable de los lotes procesados, y enviar las transacciones aprobadas al sistema core bancario.

**Entidades principales:**

- `Lote`: estado actual dentro del flujo de aprobación.
- `Transacción`: detalle de cada transacción del lote.
- `AprobaciónPaso`: registro de cada uno de los 3 pasos (maker, checker, authorizer), con el usuario responsable y la fecha.
- `HistorialLote`: registro consultable de todos los lotes procesados, con su contenido y opción de descarga.

**Comunicación:**

- Recibe el lote validado desde el Servicio de Carga (síncrono, REST).
- Envía las transacciones aprobadas al Core Bancario externo (síncrono, REST).
- Notifica al Servicio de Notificaciones cuando se completa el paso 3 (asíncrono).
- Envía eventos al Servicio de Logging (asíncrono).

**Datos que recibe:** lote validado desde el Servicio de Carga, decisiones de aprobación de los usuarios (maker/checker/authorizer).
**Datos que produce:** lote aprobado (enviado al core bancario) o rechazado, historial actualizado.

### 3.3 Servicio de Notificaciones

**Responsabilidad:** enviar un correo electrónico a todos los clientes/beneficiarios incluidos en un lote cuando este se aprueba (paso 3 completado).

**Entidades principales:**

- `Notificación`: registro del correo enviado (destinatario, fecha, estado de envío).
- `Beneficiario`: datos de contacto del cliente/beneficiario incluido en el lote.

**Comunicación:**

- Recibe el evento de aprobación desde el Servicio de Transacciones (asíncrono).
- Envía correos a los clientes/beneficiarios a través de un servicio externo de correo (síncrono, REST/SMTP).
- Envía eventos al Servicio de Logging (asíncrono).

**Datos que recibe:** lote aprobado con la lista de beneficiarios.
**Datos que produce:** notificaciones enviadas (confirmación de envío).

## 4. Diagramas ER

### 4.1 Servicio de Carga

![ER Servicio de Carga](img/Servicio%20de%20carga.png)

| Entidad             | Atributo            | Descripción                                                       |
| ------------------- | ------------------- | ----------------------------------------------------------------- |
| Lote                | `id`                | Identificador único del lote cargado.                             |
| Lote                | `nombre_archivo`    | Nombre del archivo CSV recibido.                                  |
| Lote                | `fecha_carga`       | Fecha y hora en que se subió el archivo.                          |
| Lote                | `estado`            | Estado del lote (recibido, validando, validado, rechazado).       |
| Lote                | `usuario_id`        | Usuario que realizó la carga.                                     |
| Transacción         | `id`                | Identificador único de la transacción.                            |
| Transacción         | `lote_id`           | Lote al que pertenece la transacción.                             |
| Transacción         | `tipo`              | Tipo de operación (transferencia, pago, depósito en lote).        |
| Transacción         | `monto`             | Monto de la transacción.                                          |
| Transacción         | `cuenta_origen`     | Cuenta desde la cual se origina la transacción.                   |
| Transacción         | `cuenta_destino`    | Cuenta beneficiaria de la transacción.                            |
| Transacción         | `estado_validacion` | Resultado de aplicar las reglas de negocio (válida/inválida).     |
| ResultadoValidación | `id`                | Identificador único del resultado.                                |
| ResultadoValidación | `transaccion_id`    | Transacción evaluada.                                             |
| ResultadoValidación | `regla`             | Regla de negocio aplicada (saldo, límite, cuenta válida, fraude). |
| ResultadoValidación | `resultado`         | Resultado de esa regla específica (cumple/no cumple).             |
| ResultadoValidación | `motivo`            | Detalle del motivo en caso de rechazo.                            |

### 4.2 Servicio de Transacciones

![ER Servicio de Transacciones](img/Servicio%20de%20transacciones.png)

| Entidad        | Atributo         | Descripción                                                                          |
| -------------- | ---------------- | ------------------------------------------------------------------------------------ |
| Lote           | `id`             | Identificador único del lote dentro de este microservicio.                           |
| Lote           | `lote_origen_id` | Referencia lógica al lote validado en el Servicio de Carga.                          |
| Lote           | `estado`         | Estado dentro del flujo de aprobación (pendiente, en revisión, aprobado, rechazado). |
| Lote           | `fecha_creacion` | Fecha en que el lote ingresó al flujo de aprobación.                                 |
| Transacción    | `id`             | Identificador único de la transacción dentro del flujo.                              |
| Transacción    | `lote_id`        | Lote al que pertenece.                                                               |
| Transacción    | `monto`          | Monto de la transacción a enviar al core bancario.                                   |
| Transacción    | `cuenta_destino` | Cuenta beneficiaria.                                                                 |
| Transacción    | `estado`         | Estado individual de la transacción en el flujo.                                     |
| AprobaciónPaso | `id`             | Identificador único del paso de aprobación.                                          |
| AprobaciónPaso | `lote_id`        | Lote sobre el que se ejecuta el paso.                                                |
| AprobaciónPaso | `paso`           | Cuál de los 3 pasos es (maker, checker, authorizer).                                 |
| AprobaciónPaso | `usuario_id`     | Usuario que ejecutó el paso.                                                         |
| AprobaciónPaso | `fecha`          | Fecha y hora del paso.                                                               |
| AprobaciónPaso | `decision`       | Decisión tomada (aprobado/rechazado).                                                |
| HistorialLote  | `id`             | Identificador único del registro histórico.                                          |
| HistorialLote  | `lote_id`        | Lote al que corresponde el historial.                                                |
| HistorialLote  | `fecha_registro` | Fecha en que se completó el procesamiento del lote.                                  |
| HistorialLote  | `url_descarga`   | Enlace para descargar el contenido del lote procesado.                               |

### 4.3 Servicio de Notificaciones

![ER Servicio de Notificaciones](img/Servicio%20de%20notificaciones.png)

| Entidad      | Atributo          | Descripción                                                     |
| ------------ | ----------------- | --------------------------------------------------------------- |
| Beneficiario | `id`              | Identificador único del beneficiario.                           |
| Beneficiario | `nombre`          | Nombre del beneficiario.                                        |
| Beneficiario | `correo`          | Correo electrónico al cual se envía la notificación.            |
| Beneficiario | `cuenta`          | Cuenta bancaria del beneficiario.                               |
| Notificación | `id`              | Identificador único de la notificación.                         |
| Notificación | `lote_id`         | Referencia lógica al lote aprobado que originó la notificación. |
| Notificación | `beneficiario_id` | Beneficiario al que se le envió el correo.                      |
| Notificación | `fecha_envio`     | Fecha y hora del envío.                                         |
| Notificación | `estado_envio`    | Estado del envío (enviado, fallido, pendiente).                 |

## 5. Diagramas de clases UML

### 5.1 Servicio de Carga

![Diagrama UML Carga](img/UML_Servicio%20de%20carga.png)

- `Lote.validarFormato()`: verifica que el archivo CSV tenga la estructura esperada antes de procesar sus transacciones.
- `Lote.cambiarEstado()`: actualiza el estado del lote conforme avanza en el proceso de validación.
- `Transaccion.aplicarReglasNegocio()`: ejecuta las validaciones de saldo, límites, cuentas válidas y prevención de fraude, generando un `ResultadoValidacion` por cada regla evaluada.

### 5.2 Servicio de Transacciones

![Diagrama UML Transacciones](img/UML_Servicio%20de%20transacciones.png)

- `Lote.avanzarPaso()`: mueve el lote al siguiente paso del flujo maker-checker-authorizer.
- `Lote.enviarACoreBancario()`: una vez completado el paso 3, envía las transacciones aprobadas al sistema core bancario externo.
- `AprobacionPaso.registrarDecision()`: guarda la decisión (aprobado/rechazado) del usuario responsable de ese paso.
- `HistorialLote.generarDescarga()`: genera el enlace para consultar/descargar el contenido del lote ya procesado.

### 5.3 Servicio de Notificaciones

![Diagrama UML Notificaciones](img/UML_Servicio%20de%20notificaciones.png)

- `Notificacion.enviarCorreo()`: dispara el envío del correo electrónico al beneficiario cuando el lote es aprobado.
- `Notificacion.reintentar()`: reintenta el envío en caso de que el primer intento falle (consistente con la política de reintentos usada en el módulo de autorización de la Práctica 2).

## 6. Diagramas de secuencia UML

### 6.1 Flujo de aprobación de transacciones (3 pasos)

![Secuencia UML transacciones](img/UML_secuencia_transacciones.png)

### 6.2 Envío de transacciones al sistema core bancario

![Secuencia UML Envio core bancario](img/UML_secuencia_transacciones_core%20bancario.png)

### 6.3 Notificación a clientes/beneficiarios

![Secuencia UML notificaciones](img/UML_secuencia_notificaciones.png)

## 7. Diagrama de componentes UML

![Diagrama de componentes](img/Diagrama%20de%20componentes.png)

_líneas continuas = comunicación síncrona (REST); líneas punteadas = comunicación asíncrona (logging). Los recuadros "Drivers" a la derecha de cada capa resumen los requerimientos del enunciado que motivan las decisiones de esa capa._

## 8. Flujo de aprobación de 3 pasos (esquema maker-checker-authorizer)

### 8.1 Descripción general

Toda transacción o lote de transacciones debe pasar por un flujo de **tres pasos secuenciales**, ejecutados por **usuarios distintos**, antes de ser enviado al sistema core bancario. Este esquema busca reducir el riesgo de errores o fraude, ya que ninguna persona puede aprobar por sí sola una operación de principio a fin.

### 8.2 Roles del flujo

| Rol            | Responsabilidad                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Maker**      | Registra o solicita la operación. Es quien inicia el flujo de aprobación sobre un lote ya validado por el Servicio de Carga. |
| **Checker**    | Revisa la operación registrada por el Maker: verifica que los datos sean correctos y consistentes con lo esperado.           |
| **Authorizer** | Da la autorización final. Solo después de su aprobación el lote se considera "aprobado" y se envía al core bancario.         |

**Regla de negocio clave:** el mismo usuario no puede ocupar más de un rol dentro del mismo lote (por ejemplo, quien actúa como Maker no puede ser también Checker o Authorizer de ese mismo lote). Esta validación de roles se apoya en el módulo de autenticación/autorización de la Práctica 2.

### 8.3 Pasos del flujo

1. **Paso 1 — Maker**: el usuario con rol habilitado revisa el lote validado (proveniente del Servicio de Carga) y lo somete formalmente al flujo de aprobación. El sistema registra un `AprobacionPaso` con `paso = "maker"` y cambia el estado del lote a "en revisión".

2. **Paso 2 — Checker**: un segundo usuario, distinto al Maker, revisa el lote sometido. Puede aprobar (avanza al paso 3) o rechazar (el lote regresa a un estado de rechazo y no continúa). El sistema registra un `AprobacionPaso` con `paso = "checker"`.

3. **Paso 3 — Authorizer**: un tercer usuario, distinto a los dos anteriores, otorga la autorización final. Si aprueba, el lote cambia a estado "aprobado" y se dispara automáticamente:
   - El envío de las transacciones al sistema core bancario.
   - El evento asíncrono hacia el Servicio de Notificaciones para el envío de correos a los beneficiarios.
     El sistema registra un `AprobacionPaso` con `paso = "authorizer"`.

### 8.4 Casos de rechazo

Si el Checker o el Authorizer rechazan el lote en cualquier punto del flujo:

- El lote cambia a estado "rechazado".
- No se envía al core bancario ni se generan notificaciones.
- Queda registrado en el `HistorialLote` con el detalle de en qué paso y por qué usuario fue rechazado, para efectos de auditoría.

### 8.5 Componente responsable

Por simplicidad visual, el diagrama de secuencia solo representa el camino de aprobación exitosa. El camino de rechazo sigue la misma estructura de mensajes (Actor → Gateway → Servicio de Transacciones), pero el flujo se interrumpe en el paso donde ocurre el rechazo: el lote cambia a estado 'rechazado', se registra en el HistorialLote, y no se ejecutan los pasos posteriores (envío al core bancario ni notificación a beneficiarios).

## 9. Estrategia de almacenamiento de archivos CSV

### 9.1 Descripción general

Los archivos CSV con las transacciones masivas (transferencias, pagos, depósitos en lote) se reciben en el **Servicio de Carga** y se almacenan en **Cloud Storage** (AWS S3, GCP o Azure — a definir), no en la base de datos del microservicio, que solo guarda los metadatos y los registros parseados.

### 9.2 Flujo de almacenamiento

1. El usuario sube el archivo CSV a través del API Gateway.
2. El Servicio de Carga recibe el archivo y lo sube al bucket de Cloud Storage antes de procesarlo, para conservar el archivo original tal como fue recibido.
3. El servicio parsea el CSV y crea los registros `Transaccion` en su propia base de datos, aplicando las reglas de negocio (saldo, límites, cuentas válidas, prevención de fraude).
4. Se guarda en el `Lote` la referencia (ruta/URL) al archivo en Cloud Storage, no el archivo en sí.

### 9.3 Convenciones de organización

| Aspecto                    | Definición                                                                                                                                                                                   |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Estructura de carpetas** | `/lotes/{año}/{mes}/{lote_id}.csv` — separación por fecha para facilitar auditoría y retención.                                                                                              |
| **Nombrado de archivos**   | `{lote_id}_{timestamp}.csv`, evitando sobrescribir archivos con el mismo nombre original.                                                                                                    |
| **Control de acceso**      | Bucket privado, acceso solo mediante credenciales del Servicio de Carga (no expuesto públicamente).                                                                                          |
| **Retención**              | Los archivos se conservan según la política de retención definida por la institución bancaria (no especificado en el enunciado — se recomienda definirlo junto con el área de cumplimiento). |
| **Trazabilidad**           | Cada archivo queda vinculado a su `Lote` y, por lo tanto, a todo el historial de aprobación del mismo.                                                                                       |

### 9.4 Justificación de la decisión

Separar el archivo crudo (Cloud Storage) de los datos estructurados (base de datos) permite:

- Conservar evidencia auditable del archivo exactamente como fue recibido, sin alteraciones.
- Evitar sobrecargar la base de datos relacional con contenido binario o de texto plano de gran tamaño.
- Facilitar la reconstrucción o reprocesamiento de un lote en caso de error, sin depender únicamente de los registros ya parseados.

## 10. Estrategia de logging centralizado

### 10.1 Descripción general

Todos los microservicios del sistema (Carga, Transacciones, Notificaciones, Autenticación, y el API Gateway) envían sus eventos a un **Servicio de Logging centralizado**, que actúa como punto único de consulta y auditoría para todo lo que ocurre en el sistema.

### 10.2 Qué se registra

| Origen                          | Eventos registrados                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| API Gateway                     | Peticiones recibidas, ruteo, errores de autenticación.                                            |
| Servicio de Autenticación OAuth | Emisión y validación de tokens, intentos fallidos de acceso.                                      |
| Servicio de Carga               | Carga de archivos, resultados de validación de reglas de negocio, errores de formato.             |
| Servicio de Transacciones       | Cada paso del flujo maker-checker-authorizer, cambios de estado del lote, envío al core bancario. |
| Servicio de Notificaciones      | Envíos de correos, fallos de entrega, reintentos.                                                 |

### 10.3 Formato y comunicación

- **Comunicación**: asíncrona (vía mensajería — Kafka/RabbitMQ/NATS, a definir), para que el envío de logs no bloquee el flujo principal de negocio de cada microservicio.
- **Formato del evento de log** (ejemplo de estructura):

| Campo              | Descripción                                    |
| ------------------ | ---------------------------------------------- |
| `timestamp`        | Fecha y hora del evento.                       |
| `servicio_origen`  | Microservicio que generó el evento.            |
| `nivel`            | Info, warning, error.                          |
| `usuario_id`       | Usuario relacionado con la acción (si aplica). |
| `entidad_afectada` | Ej. lote, transacción, notificación.           |
| `entidad_id`       | Identificador de la entidad afectada.          |
| `descripcion`      | Detalle legible del evento.                    |

### 10.4 Consulta y auditoría

El logging centralizado debe ser **consultable**, permitiendo filtrar por servicio, usuario, rango de fechas o entidad afectada (por ejemplo, ver todo el historial de eventos relacionados con un `Lote` específico). Esto es clave para cumplir con el requerimiento de auditabilidad mencionado en el enunciado, especialmente dado que el sistema maneja operaciones financieras sensibles.

### 10.5 Justificación de la decisión

Centralizar el logging (en vez de que cada microservicio mantenga sus propios logs aislados) permite:

- Trazabilidad completa de un lote a través de todos los microservicios por los que pasó.
- Auditoría más simple ante requerimientos regulatorios del sector bancario.
- Detección más rápida de fallos, ya que no es necesario revisar logs dispersos en cada servicio individualmente.

## 11. Comunicación entre servicios

### 11.1 Resumen de tipos de comunicación

El sistema combina comunicación **síncrona (REST)** para flujos que requieren respuesta inmediata, y **comunicación asíncrona (mensajería)** para eventos que no deben bloquear el flujo principal de negocio.

| Origen → Destino                                                 | Tipo                   | Justificación                                                                                         |
| ---------------------------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------- |
| Cliente → API Gateway                                            | Síncrono (REST)        | El usuario espera una respuesta inmediata a su petición.                                              |
| API Gateway → Servicio de Autenticación OAuth                    | Síncrono (REST)        | La validación del token debe resolverse antes de continuar con la petición.                           |
| Servicio de Autenticación OAuth → Módulo Auth (Práctica 2)       | Síncrono (REST)        | La validación de permisos es un paso bloqueante dentro del proceso de autenticación.                  |
| API Gateway → Servicio de Carga / Transacciones / Notificaciones | Síncrono (REST)        | Enrutamiento directo de la petición del usuario.                                                      |
| Servicio de Carga → Cloud Storage                                | Síncrono (REST)        | El archivo debe quedar almacenado antes de confirmar la carga al usuario.                             |
| Servicio de Carga → Servicio de Transacciones                    | Síncrono (REST)        | El lote validado debe entregarse formalmente para iniciar el flujo de aprobación.                     |
| Servicio de Transacciones → Core Bancario                        | Síncrono (REST)        | Se requiere confirmación de recepción antes de marcar el lote como "enviado".                         |
| Servicio de Transacciones → Servicio de Notificaciones           | Asíncrono (mensajería) | El envío de correos no debe bloquear ni retrasar la respuesta del flujo de aprobación.                |
| Servicio de Notificaciones → Servicio de correo externo (SMTP)   | Síncrono (REST/SMTP)   | Envío directo del correo, con reintentos en caso de fallo.                                            |
| Todos los microservicios → Servicio de Logging                   | Asíncrono (mensajería) | El registro de eventos no debe impactar el rendimiento ni el tiempo de respuesta del flujo principal. |

### 11.2 Herramienta de mensajería propuesta

Se propone usar **RabbitMQ** para la comunicación asíncrona, dado que:

- Es adecuado para el volumen de eventos esperado (logging y notificaciones), sin requerir la complejidad de un sistema de streaming como Kafka.
- Ofrece colas con confirmación de entrega, útil para no perder eventos de logging o notificaciones en caso de fallos temporales.
- Cuenta con documentación y soporte amplio, lo que reduce la curva de aprendizaje del equipo.

## 12. Propuesta de API Gateway

### 12.1 Responsabilidades del API Gateway

- **Punto de entrada único**: todas las peticiones del cliente pasan primero por el Gateway, nunca directo a un microservicio.
- **Autenticación y autorización**: valida el token OAuth (12h de vida) contra el Servicio de Autenticación antes de enrutar cualquier petición.
- **Enrutamiento**: dirige cada petición al microservicio correspondiente (Carga, Transacciones, Notificaciones) según la ruta solicitada.
- **Rate limiting**: control de la cantidad de peticiones por usuario/cliente, relevante en picos de alta demanda (fin de mes, planillas masivas, temporadas de impuestos) que motivaron este rediseño.
- **Logging de acceso**: registra las peticiones entrantes y su resultado hacia el Servicio de Logging.

### 12.2 Tecnología propuesta

Se propone usar un API Gateway como **Kong** o **NGINX** (a definir), ya que ambos permiten:

- Configurar autenticación mediante plugins/middlewares sin duplicar lógica en cada microservicio.
- Definir políticas de rate limiting de forma centralizada.
- Enrutamiento basado en rutas (`/api/carga/*`, `/api/transacciones/*`, `/api/notificaciones/*`).

### 12.3 Ejemplo de enrutamiento

| Ruta                    | Microservicio destino           |
| ----------------------- | ------------------------------- |
| `/api/carga/*`          | Servicio de Carga               |
| `/api/transacciones/*`  | Servicio de Transacciones       |
| `/api/notificaciones/*` | Servicio de Notificaciones      |
| `/api/auth/*`           | Servicio de Autenticación OAuth |
