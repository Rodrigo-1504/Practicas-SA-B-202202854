# Práctica 5 — Orquestación avanzada de microservicios en Kubernetes con Helm

**Carné:** 202202854  
**Semestre:** 2S 2026  

---

## 1. Descripción general

Esta práctica toma los microservicios construidos en la Práctica 4 y los lleva a un nivel de madurez operativa superior mediante:

- **Empaquetado con Helm 3**: chart padre `sa-platform` con subcharts por microservicio y dependencias Bitnami declaradas.
- **Comunicación asíncrona**: RabbitMQ como broker; `reservations-service` publica eventos y `payments-service` los consume de forma independiente.
- **Persistencia durable**: PostgreSQL desplegado como StatefulSet con PersistentVolumeClaim.
- **Aislamiento de red**: Ingress NGINX como único punto de entrada; NetworkPolicies con modelo default-deny-all.
- **Seguridad**: RBAC de mínimo privilegio, securityContext restrictivo, imágenes multi-stage.
- **Resiliencia**: HPA, probes, ResourceQuota, LimitRange y PodDisruptionBudget.
- **Tareas programadas**: dos CronJobs encadenados que insertan y publican resúmenes de ejecución.

> **Regla de oro**: el único mecanismo de despliegue aceptado es `helm install` / `helm upgrade`. Queda prohibido aplicar manifiestos sueltos con `kubectl apply -f`.

---

## 2. Arquitectura

![Arquitectura](img/arquitectura.png)

---

## 3. Stack tecnológico

| Categoría | Tecnología |
|---|---|
| Orquestación | Kubernetes (Minikube v1.35.1) |
| Gestión de paquetes | Helm 3 |
| Ingress | NGINX Ingress Controller |
| Broker de mensajería | RabbitMQ (Bitnami chart v14.x) |
| Base de datos | PostgreSQL (Bitnami chart v15.x) — StatefulSet |
| Lenguajes | Node.js 20 (gateway, auth, authorization, users, reviews) / Python 3.12 (reservations, payments, cronjobs) |
| Pruebas de carga | hey |
| Registro de imágenes | Docker Hub (`202202854/*`) |

---

## 4. Estructura del repositorio

```
Practicas-SA-B-202202854/
├── P4/                          # Código fuente de microservicios (Práctica 4)
│   ├── api-gateway/             # Node.js — Dockerfile multi-stage
│   ├── backend-auth/            # Node.js — Dockerfile multi-stage
│   ├── backend-authorization/   # Node.js — Dockerfile multi-stage
│   ├── usuarios-service/        # Node.js — Dockerfile multi-stage
│   ├── resenas-service/         # Node.js — Dockerfile multi-stage
│   ├── reservas-service/        # Python Flask — Dockerfile multi-stage
│   └── pagos-service/           # Python Flask — Dockerfile multi-stage
└── P5/
    ├── charts/                  # Chart padre sa-platform
    │   ├── Chart.yaml           # Dependencias: RabbitMQ, PostgreSQL + subcharts
    │   ├── Chart.lock
    │   ├── values.yaml          # Valores base
    │   ├── values-dev.yaml      # Sobreescrituras para desarrollo local
    │   ├── values-prod.yaml     # Sobreescrituras para producción
    │   ├── values.example.yaml  # Plantilla con valores ficticios (sin credenciales)
    │   ├── templates/
    │   │   ├── _helpers.tpl     # Named templates reutilizables
    │   │   ├── namespace.yaml
    │   │   ├── ingress.yaml
    │   │   ├── networkpolicies.yaml
    │   │   ├── rbac.yaml
    │   │   ├── hpa.yaml
    │   │   ├── quotas.yaml
    │   │   ├── pdb.yaml
    │   │   ├── cronjobs.yaml
    │   │   └── postgresql.yaml
    │   └── charts/              # Subcharts de cada microservicio
    │       ├── gateway/
    │       ├── auth/
    │       ├── authorization/
    │       ├── users/
    │       ├── reservations/
    │       ├── payments/
    │       └── reviews/
    └── scripts/
        ├── load-test.sh         # Script de prueba de carga con hey
        ├── cronjob-recorder/    # Script Python + Dockerfile del CronJob 1
        └── cronjob-reporter/    # Script Python + Dockerfile del CronJob 2
```

---

## 5. Requisitos previos

### Software necesario

```bash
# Verificar versiones instaladas
minikube version      # >= 1.35
helm version          # >= 3.0
kubectl version       # compatible con el clúster
docker version        # >= 24.0
hey --version         # para pruebas de carga
```

### Recursos mínimos

- CPU: 4 cores asignados a Minikube
- RAM: 4 GB asignados a Minikube
- Disco: 20 GB libres

---

## 6. Guía de despliegue reproducible

Sigue estos pasos en orden desde cero para reproducir el entorno completo.

### Paso 1 — Iniciar Minikube con addons

```bash
minikube start --cpus=4 --memory=4096 --driver=docker

# Habilitar Ingress Controller (NGINX) y Metrics Server
minikube addons enable ingress
minikube addons enable metrics-server

# Verificar que el nodo está listo
kubectl get nodes
```

### Paso 2 — Agregar la IP de Minikube al /etc/hosts

```bash
echo "$(minikube ip) sa-platform.local" | sudo tee -a /etc/hosts
```

### Paso 3 — Construir y cargar las imágenes Docker

```bash
# Desde la raíz del repositorio: Practicas-SA-B-202202854/

# Apuntar Docker al daemon interno de Minikube
eval $(minikube -p minikube docker-env)

# Microservicios Node.js
docker build -t 202202854/sa-gateway:1.0.0        ./P4/api-gateway
docker build -t 202202854/sa-auth:1.0.0           ./P4/backend-auth
docker build -t 202202854/sa-authorization:1.0.0  ./P4/backend-authorization
docker build -t 202202854/sa-usuarios:1.0.0       ./P4/usuarios-service
docker build -t 202202854/sa-resenas:1.0.0        ./P4/resenas-service

# Microservicios Python
docker build -t 202202854/sa-reservas:1.0.0       ./P4/reservas-service
docker build -t 202202854/sa-pagos:1.0.0          ./P4/pagos-service

# CronJobs
docker build -t 202202854/sa-cronjob-recorder:1.0.0  ./P5/scripts/cronjob-recorder
docker build -t 202202854/sa-cronjob-reporter:1.0.0  ./P5/scripts/cronjob-reporter
```

### Paso 4 — Preparar credenciales

```bash
# Copiar la plantilla de ejemplo
cp P5/charts/values.example.yaml P5/charts/values.secret.yaml

# Editar values.secret.yaml con las credenciales reales
# IMPORTANTE: este archivo está en .gitignore y nunca se commitea
nano P5/charts/values.secret.yaml
```

### Paso 5 — Descargar dependencias de Helm

```bash
cd P5/charts

# Agregar repositorio de Bitnami
helm repo add bitnami https://charts.bitnami.com/bitnami
helm repo update

# Descargar RabbitMQ y PostgreSQL
helm dependency update
```

### Paso 6 — Verificar el chart

```bash
# Debe pasar sin errores ni advertencias
helm lint .
```

### Paso 7 — Instalar la plataforma

```bash
helm upgrade --install sa-release . \
  -n sa-p5 \
  --create-namespace \
  -f values.yaml \
  -f values-dev.yaml \
  -f values.secret.yaml
```

### Paso 8 — Verificar el despliegue

```bash
# Todos los pods deben estar en 1/1 Running
kubectl get pods -n sa-p5

# Verificar el Ingress
kubectl get ingress -n sa-p5

# Probar el gateway
curl http://sa-platform.local/api/health
# Respuesta esperada: {"status":"ok","service":"api-gateway"}

# Verificar HPA, quotas y PDB
kubectl get hpa,resourcequota,limitrange,pdb -n sa-p5

# Verificar CronJobs
kubectl get cronjobs -n sa-p5
```

---

## 7. Configuración por ambiente

| Parámetro | `values.yaml` (base) | `values-dev.yaml` | `values-prod.yaml` |
|---|---|---|---|
| `replicaCount` | 1 | 1 | 2 |
| `image.tag` | `latest` | `1.0.0` | `1.0.0` |
| `imagePullPolicy` | `IfNotPresent` | `IfNotPresent` | `Always` |
| `logLevel` | `info` | `debug` | `warn` |
| `hpa.minReplicas` | 2 | 2 | 2 |
| `hpa.maxReplicas` | 5 | 2 | 5 |
| `hpa.targetCPU` | 70% | 80% | 70% |
| `rabbitmq.persistence` | `true` | `false` | `true` |
| `postgresql.storage` | 2Gi | 1Gi | 10Gi |

---

## 8. Construcción de imágenes Docker

Todas las imágenes utilizan **multi-stage build** para separar el contexto de compilación del de ejecución, y una base mínima (`alpine` o `slim`) con usuario no-root.

### Tabla comparativa de tamaños

| Servicio | Lenguaje | Imagen original (single-stage) | Imagen optimizada (multi-stage) | Reducción |
|---|---|---|---|---|
| api-gateway | Node.js | 146 MB | 144 MB | ~1.4% |
| backend-auth | Node.js | ~146 MB | 141 MB | ~3.4% |
| backend-authorization | Node.js | ~146 MB | 138 MB | ~5.5% |
| usuarios-service | Node.js | ~146 MB | 165 MB* | — |
| resenas-service | Node.js | ~146 MB | 154 MB* | — |
| reservas-service | Python | 175 MB | 165 MB | ~5.7% |
| pagos-service | Python | ~175 MB | 158 MB | ~9.7% |

> *Los servicios con más dependencias npm pueden resultar en imágenes más grandes que el baseline de referencia construido con un proyecto vacío. La reducción real depende del volumen de devDependencies eliminadas.

**Nota sobre la reducción modesta:** La diferencia es pequeña porque las imágenes base de P4 ya eran `alpine`/`slim` con `--omit=dev`. El beneficio principal del multi-stage no es el tamaño final sino la **separación de contextos de build**: las herramientas de compilación nunca llegan a la imagen de producción, reduciendo la superficie de ataque. En proyectos con compilación TypeScript o extensiones nativas en C, la reducción típica es del 40–60%.

---

## 9. Evidencias

### 9.1 Helm history y rollback

El siguiente historial muestra el ciclo de vida completo del release, incluyendo upgrades exitosos, fallidos y el rollback comprobado:

```
REVISION  STATUS      DESCRIPCIÓN
25        superseded  Upgrade complete
27        superseded  Upgrade complete
29        superseded  Rollback to 25        ← rollback ejecutado
31        superseded  Upgrade complete
33        deployed    Rollback to 25        ← estado final
```

Comando utilizado:
```bash
helm rollback sa-release 25 -n sa-p5
helm history sa-release -n sa-p5
```

Prueba:
![Prueba rollback](img/image.png)
![Prueba de history](img/image%20copy.png)

### 9.2 Persistencia de datos tras borrado del pod

```bash
# Insertar datos de prueba
kubectl exec -n sa-p5 postgresql-0 -- \
  psql -U sa_user -d sa_platform -c \
  "CREATE TABLE test_persist (id SERIAL, val TEXT); INSERT INTO test_persist(val) VALUES ('dato-persistente');"

# Eliminar el pod
kubectl delete pod postgresql-0 -n sa-p5

# Esperar recreación automática por el StatefulSet (~30s)
kubectl get pod postgresql-0 -n sa-p5 -w

# Verificar que los datos sobrevivieron
kubectl exec -n sa-p5 postgresql-0 -- \
  psql -U sa_user -d sa_platform -c "SELECT * FROM test_persist;"
# Resultado: dato-persistente ← datos intactos ✓
```

### 9.3 Bloqueo por NetworkPolicy

```bash
kubectl run test-blocked --rm -it --image=busybox -n sa-p5 -- \
  wget -qO- --timeout=3 http://sa-release-postgresql:5432 || echo "BLOQUEADO ✓"
# Resultado: BLOQUEADO ✓
```

### 9.4 Gateway respondiendo a través del Ingress

```bash
curl http://sa-platform.local/api/health
# {"status":"ok","service":"api-gateway"}
```

### 9.5 CronJobs encadenados funcionando

```bash
kubectl get cronjobs -n sa-p5
# NAME               SCHEDULE       ACTIVE   LAST SCHEDULE
# cronjob-recorder   */2 * * * *    0        80s
# cronjob-reporter   */10 * * * *   0        80s

kubectl logs -n sa-p5 -l app=cronjob-recorder
# [recorder] Ejecutando a 2026-08-29T00:52:01.169121-06:00 GMT-6 | carné: 202202854
# [recorder] Registro insertado correctamente.
```
### 9.6 Prueba de carga y escalado HPA

Se ejecutó la prueba de carga utilizando la herramienta `hey` contra el Ingress Controller de la plataforma (`http://sa-platform.local/api/health`), dividida en 4 fases de concurrencia progresiva (10 → 50 → 100 → 200 usuarios concurrentes).

Prueba:
![Prueba hpa](img/image%20copy%202.png)

**Script de ejecución (`P5/scripts/load-test.sh`):**
```bash
==================================================
 Prueba de carga — sa-platform
 Target: http://sa-platform.local/api/health
 Fecha: sáb 29 ago 2026 02:16:29 CST
==================================================

>>> FASE 1: 10 usuarios concurrentes, 30 segundos
>>> FASE 2: 50 usuarios concurrentes, 60 segundos
>>> FASE 3: 100 usuarios concurrentes, 60 segundos
>>> FASE 4: 200 usuarios concurrentes, 30 segundos

==================================================
 Prueba finalizada.
==================================================

NAME                REFERENCE                  TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
auth-hpa            Deployment/auth            cpu: 1%/80%   2         2         2          176m
authorization-hpa   Deployment/authorization   cpu: 2%/80%   2         2         2          176m
gateway-hpa         Deployment/gateway         cpu: 1%/80%   2         2         2          176m
payments-hpa        Deployment/payments        cpu: 2%/80%   2         2         2          176m
reservations-hpa    Deployment/reservations    cpu: 1%/80%   2         2         2          176m
reviews-hpa         Deployment/reviews         cpu: 1%/80%   2         2         2          176m
users-hpa           Deployment/users           cpu: 1%/80%   2         2         2          176m


NAME                              READY   STATUS      RESTARTS   AGE
auth-7b855f9b75-6pflz             1/1     Running     0          50m
auth-7b855f9b75-fp4bc             1/1     Running     0          50m
authorization-779775f994-2qqfm    1/1     Running     0          50m
authorization-779775f994-hq549    1/1     Running     0          50m
cronjob-recorder-29799844-hkvpt   0/1     Completed   0          12m
cronjob-recorder-29799854-x48c9   0/1     Completed   0          17s
cronjob-recorder-29799856-gdq4w   0/1     Completed   0          7s
cronjob-reporter-29799820-h5dxj   0/1     Completed   0          36m
cronjob-reporter-29799830-6xcjl   0/1     Completed   0          26m
cronjob-reporter-29799840-mh2rd   0/1     Completed   0          16m
gateway-566788844d-k5c6c          1/1     Running     0          50m
gateway-566788844d-qg5lm          1/1     Running     0          50m
payments-7c6c6bb49f-cdbn8         1/1     Running     0          50m
payments-7c6c6bb49f-hv8r7         1/1     Running     0          50m
postgresql-0                      1/1     Running     0          5h40m
rabbitmq-0                        1/1     Running     0          97m
reservations-6b844c745c-7vx5x     1/1     Running     0          50m
reservations-6b844c745c-dpwng     1/1     Running     0          50m
reviews-745bbc7557-bvlwf          1/1     Running     0          50m
reviews-745bbc7557-t8ghm          1/1     Running     0          50m
users-755bd5d8d4-228qz            1/1     Running     0          50m
users-755bd5d8d4-r2hdp            1/1     Running     0          50m
```
---

## 10. Preguntas teóricas

### ¿Qué es Helm y qué problema resuelve frente a manifiestos sueltos?

Helm es el gestor de paquetes de Kubernetes. Un manifiesto suelto es un archivo YAML estático que siempre despliega exactamente lo mismo — si necesito cambiar el número de réplicas entre desarrollo y producción, debo mantener dos archivos distintos o editar el mismo manualmente. Helm resuelve esto con plantillas parametrizables: un solo conjunto de templates que se comporta diferente según los valores que le pase. Además, agrupa todos los recursos en un *release* versionado, lo que permite instalar, actualizar o revertir toda la plataforma con un solo comando en vez de aplicar archivo por archivo.

### ¿Diferencia entre chart, release y repository?

Un *chart* es el paquete en sí — la carpeta con templates, values y metadatos, análogo a un paquete `.deb` o una imagen Docker. Un *release* es una instancia instalada de ese chart en un clúster con un nombre específico; el mismo chart puede instalarse varias veces como releases distintos en namespaces distintos. Un *repository* es el servidor donde se publican y distribuyen charts, como Docker Hub pero para Helm — en este proyecto usamos el repositorio de Bitnami para obtener RabbitMQ y PostgreSQL.

### ¿Qué es un StatefulSet y cuándo NO usarlo?

Un StatefulSet es un controlador de Kubernetes diseñado para cargas de trabajo con estado: garantiza identidad de red estable (el pod siempre se llama `postgresql-0`, no un hash aleatorio), almacenamiento persistente dedicado por réplica y orden de arranque y apagado. Se usa para bases de datos, brokers y cualquier servicio que necesite recordar su estado entre reinicios. No debe usarse para microservicios stateless como los APIs de esta práctica — para esos existe Deployment, que es más simple, escala horizontalmente sin restricciones de orden y no desperdicia PVCs innecesarios.

### ¿Diferencia entre liveness, readiness y startup probe?

Las tres son mecanismos de health check pero con propósitos distintos. La *startup probe* corre primero y le da tiempo al contenedor para inicializarse — mientras no pase, las otras dos no corren, evitando que Kubernetes mate un pod que simplemente tarda en arrancar. La *readiness probe* determina si el pod está listo para recibir tráfico: si falla, el pod se saca del Service y deja de recibir peticiones pero no se reinicia. La *liveness probe* determina si el proceso sigue vivo: si falla repetidamente, Kubernetes reinicia el contenedor. En esta práctica la distinción importa porque un pod puede estar vivo (liveness ok) pero aún inicializando la conexión a la base de datos (readiness falla) — sin readiness probe, el Service le mandaría tráfico antes de que esté listo.

### ¿Qué es una NetworkPolicy y por qué el tráfico es permitido por defecto?

Una NetworkPolicy es un recurso de Kubernetes que define reglas de firewall a nivel de pod usando selectores de etiquetas. Por defecto Kubernetes permite todo el tráfico entre pods porque fue diseñado para facilitar la comunicación entre microservicios sin fricción inicial — la seguridad de red es opt-in. Esto significa que sin NetworkPolicies cualquier pod puede llamar directamente a la base de datos o al broker, lo cual es un riesgo de seguridad. En esta práctica implementamos un modelo de *default deny-all* y luego abrimos explícitamente solo los flujos necesarios: el gateway hacia los servicios internos, y los servicios hacia la infraestructura (PostgreSQL y RabbitMQ).

### ¿Qué es un PodDisruptionBudget?

Un PodDisruptionBudget (PDB) es una política que limita cuántos pods de un Deployment pueden estar caídos simultáneamente durante interrupciones voluntarias — como un `kubectl drain` de nodo, un upgrade del clúster o un `helm upgrade`. Sin PDB, Kubernetes podría terminar todos los pods de un servicio a la vez durante el mantenimiento, causando downtime. Con `minAvailable: 1` como en esta práctica, Kubernetes garantiza que siempre haya al menos un pod corriendo antes de terminar otro, complementando la estrategia `maxUnavailable: 0` del RollingUpdate.

### ¿Qué ventajas y problemas introduce la comunicación asíncrona?

La ventaja principal es el desacoplamiento temporal: el productor no necesita esperar a que el consumidor procese — en esta práctica `reservations-service` responde `202 Accepted` inmediatamente sin esperar que `payments-service` procese el pago, mejorando la latencia percibida y la resiliencia (si payments cae, las reservas siguen funcionando y los mensajes se acumulan sin pérdida). También permite escalar productor y consumidor de forma independiente.

Los problemas que introduce son: consistencia eventual (el cliente no sabe inmediatamente si el pago fue aprobado), complejidad operativa (hay que monitorear colas acumuladas, mensajes muertos y timeouts de conexión al broker), dificultad para depurar flujos distribuidos y la necesidad de idempotencia en el consumidor para manejar mensajes duplicados sin efectos secundarios.

### ¿Qué hace `helm rollback` internamente?

Helm guarda el estado completo de cada release (todos los manifiestos renderizados con sus values) en Secrets dentro del namespace, uno por revisión. Cuando ejecutas `helm rollback sa-release 25`, Helm recupera el snapshot de la revisión 25, lo aplica contra el clúster como si fuera un nuevo upgrade (crea una revisión nueva, no restaura la anterior), y Kubernetes ejecuta el RollingUpdate hacia el estado anterior. Por eso `helm history` muestra la revisión de rollback como una entrada nueva con descripción `Rollback to 25` — el historial nunca se borra, solo se añaden entradas.

## Cambio para probar deploy de P7