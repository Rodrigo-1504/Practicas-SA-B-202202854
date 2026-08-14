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
- Envía eventos al Servicio de logging (asíncrono).
- Una vez validado, entrega el lote al Servicio de Transacciones para iniciar el flujo de aprobación.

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

- Recibe el lote validado desde el Servicio de Carga (síncrono o asíncrono, a definir).
- Envía las transacciones aprobadas al Core Bancario externo (síncrono, REST).
-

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

![Diagrama UML Notificaciones](img/UML_Servicio%20de%20notificaciones)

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
