# Práctica 7 - CI/CD con GitHub Actions

## Resumen Ejecutivo

Se implementó un **pipeline de CI/CD completo con GitHub Actions** que automatiza:

**Integración Continua (CI)**:

* Build automático de 9 componentes (microservicios + cronjobs)
* Ejecución de tests/validación de estructura
* Linting y validación del chart Helm

**Despliegue Continuo (CD)**:

* Construcción automática de imágenes Docker
* Push a Docker Hub con **versionamiento dinámico** (short SHA + latest)
* Deploy en clúster **kind** efímero (Kubernetes local)
* Validación de salud (health check) post-deploy

**Reutilización 100% del sistema P5/P6**:

* Mismos Dockerfiles (multi-stage Node.js + Python)
* Mismo chart Helm (`P6/charts`, namespace `sa-p6`, release `sa-release`)
* Mismos StatefulSets PostgreSQL + RabbitMQ
* Ningún código de negocio fue modificado

---

## Arquitectura del Pipeline

```mermaid
graph LR
    A["Push/PR<br/>a repositorio"] --> B["CI: Build & Test<br/>(ci-build-test.yaml)"]
    
    B --> C{"¿Rama main<br/>o tag v*?"}
    
    C -->|main/tag| D["CD: Docker Build & Push<br/>(cd-docker-push.yaml)"]
    C -->|PR/feature| E["NO PUSHEAR<br/>Solo build local"]
    
    D --> F["9 imágenes generadas:<br/>- 5 Node.js<br/>- 4 Python"]
    
    F --> G["Tags dinámicos:<br/>rodrigo150604/sa-*:<br/>  - SHORT_SHA<br/>  - latest<br/>  - v*.*.* (si tag)"]
    
    G --> H["CD: Deploy (kind + Helm)<br/>(cd-deploy.yaml)"]
    
    H --> I["Crear kind cluster<br/>3 nodos"]
    
    I --> J["Helm upgrade --install<br/>sa-release / sa-p6"]
    
    J --> K["Health check<br/>Esperar Ready"]
    
    K --> L["DEPLOY EXITOSO<br/>9 pods + servicios<br/>en namespace sa-p6"]
    
    style A fill:#e1f5ff
    style B fill:#fff3e0
    style D fill:#fff3e0
    style H fill:#f3e5f5
    style L fill:#e8f5e9
    style E fill:#ffebee

```

---

## Flujos de Trabajo

### Flujo 1: CI (Build & Test)

**Archivo**: `.github/workflows/ci-build-test.yaml`

**Triggers**:

* `push` a `main` o `develop` (si cambios en `P4/`, `P5/`, `P6/charts/`, `.github/workflows/`)
* `pull_request` a `main` o `develop` (mismo filtro de rutas)

**Pasos**:

| Paso | Nombre | Descripción |
| --- | --- | --- |
| 1 | Detect Changes | Genera matriz de 9 servicios |
| 2 | Setup (Node/Python) | Instala runtime según tipo de servicio |
| 3 | Install Deps | `npm ci` o `pip install` |
| 4 | Test/Lint | Validación básica (estructura, compilación) |
| 5 | Validate Helm | `helm lint` + `helm template` |

**Matriz de Servicios** (Estrategia Parallel):

```yaml
matrix:
  include:
    - {name: api-gateway, path: P4/api-gateway, type: node}
    - {name: backend-auth, path: P4/backend-auth, type: node}
    # ... etc (9 total)

```

**Duración estimada**: 3-5 min (paralelo)

**Salida**: Build exitoso (no pushea imágenes ni deploya)

**Prueba**: ![ci](img/CI.png)

---

### Flujo 2: CD - Docker Build & Push

**Archivo**: `.github/workflows/cd-docker-push.yaml`

**Triggers**:

* `push` a `main` (si cambios en `P4/`, `P5/`)
* `create` tag (patrón `v[0-9]+.[0-9]+.[0-9]+`, ej: `v1.1.0`)

**Pasos**:

| Paso | Nombre | Descripción |
| --- | --- | --- |
| 1 | Login Docker Hub | Usa `DOCKERHUB_USERNAME` + `DOCKERHUB_TOKEN` (secrets) |
| 2 | Generate Tags | Calcula tags dinámicos (short SHA / versionado) |
| 3 | Setup Buildx | Configura Docker Buildx (caché en GHA) |
| 4 | Build & Push | `docker build` + push a Docker Hub |
| 5 | Verify | Muestra imágenes publicadas |

**Versionamiento de Imágenes**:

```
Trigger: push a main (commit a78f9c1)
  ↓
Tags generados:
  - rodrigo150604/sa-gateway:a78f9c1 (short SHA)
  - rodrigo150604/sa-gateway:latest

Trigger: create tag v1.1.0
  ↓
Tags generados:
  - rodrigo150604/sa-gateway:v1.1.0
  - rodrigo150604/sa-gateway:latest

```

**Duración estimada**: 8-12 min (paralelo 9 imágenes)

**Salida**: 9 imágenes en Docker Hub con tags dinámicos

**Prueba**: ![cd-docker](img/CD-Docker%20push.png)
---

### Flujo 3: CD - Deploy (kind + Helm)

**Archivo**: `.github/workflows/cd-deploy.yaml`

**Triggers**: Mismos que Docker Push (main + tags)

**Pasos**:

| Paso | Nombre | Descripción |
| --- | --- | --- |
| 1 | Create kind Cluster | Inicia clúster local (3 nodos: 1 control + 2 worker) |
| 2 | Verify Cluster | `kubectl cluster-info`, `kubectl get nodes` |
| 3 | Decode Secrets | Decodifica `HELM_VALUES_SECRET` (GitHub Secret) → `values.secret.yaml` |
| 4 | Helm Lint | Valida sintaxis del chart |
| 5 | Helm Dependency Update | `helm dependency update` |
| 6 | Helm Upgrade --Install | Deploy del release `sa-release` |
| 7 | Health Check | Espera a que todos los pods estén Ready (max 120s) |
| 8 | Port-Forward Test | Prueba acceso a api-gateway via localhost:8080 |
| 9 | Summarize | Resumen y artefacto de evidencia |

**Configuración Helm**:

```bash
helm upgrade --install sa-release P6/charts \
  -n sa-p6 --create-namespace \
  -f P6/charts/values.yaml \
  -f P6/charts/values-prod.yaml \
  --set postgresql.enabled=false \
  --set rabbitmq.enabled=false \
  --set cronjobs.recorder.resources.requests.cpu=50m \
  --set cronjobs.reporter.resources.requests.cpu=50m \
  -f values.secret.yaml  # (desde GitHub Secret)

```

**Duración estimada**: 5-8 min

**Salida**: 9 pods en Ready + servicios accesibles

---

## Estructura de Archivos

```
PRACTICAS-SA-202202854/
├── .github/
│   └── workflows/
│       ├── ci-build-test.yaml           ← Build + Test (CI)
│       ├── cd-docker-push.yaml          ← Docker Build & Push (CD)
│       └── cd-deploy.yaml               ← Deploy Helm en kind (CD)
│
├── P7/                                  ← Esta carpeta (todo lo de P7)
│   ├── README.md                        ← Este archivo
│   ├── ci-build-test.yaml               ← Copia del workflow (ref)
│   ├── cd-docker-push.yaml              ← Copia del workflow (ref)
│   ├── cd-deploy.yaml                   ← Copia del workflow (ref)
│   ├── values.secret.yaml.example       ← Plantilla de secrets (nunca commitear el real)
│   └── scripts/
│       ├── test-node-smoke.sh           ← Smoke test Node.js (CI)
│       ├── test-python-smoke.sh         ← Smoke test Python (CI)
│       ├── gen-docker-tags.sh           ← Generador tags dinámicos
│       └── health-check.sh              ← Validación pods post-deploy
│
├── P4/                                  ← Código microservicios (sin cambios)
├── P5/                                  ← Cronjobs (sin cambios)
├── P6/                                  ← Chart Helm (sin cambios)
│   └── charts/
│       ├── values.yaml
│       ├── values-prod.yaml
│       ├── values.secret.yaml           ← .gitignore (confidencial)
│       └── templates/
│           ├── postgresql.yaml          ← StatefulSet PostgreSQL
│           ├── rabbitmq.yaml            ← StatefulSet RabbitMQ
│           └── ... (otros manifests)
└── .gitignore                           ← Debe incluir P6/charts/values.secret.yaml

```

---

## Guía de Implementación

### Paso 1: Copiar workflows a `.github/workflows/`

```bash
cd PRACTICAS-SA-202202854

# Crear directorio si no existe
mkdir -p .github/workflows

# Copiar archivos desde P7 a .github/workflows
cp P7/ci-build-test.yaml .github/workflows/
cp P7/cd-docker-push.yaml .github/workflows/
cp P7/cd-deploy.yaml .github/workflows/

# Hacer scripts ejecutables
chmod +x P7/scripts/*.sh

# Commit
git add .github/workflows/ P7/
git commit -m "feat: P7 - CI/CD pipeline con GitHub Actions"
git push origin main

```

### Paso 2: Configurar GitHub Secrets

En el repositorio GitHub, ir a **Settings → Secrets and variables → Actions**

Crear los siguientes secrets:

#### Secret 1: `DOCKERHUB_USERNAME`

* **Valor**: Tu usuario Docker Hub (ej: `rodrigo150604`)
* **Tipo**: Texto plano

#### Secret 2: `DOCKERHUB_TOKEN`

* **Valor**: Token de autenticación Docker Hub
* Genera en [https://hub.docker.com/settings/security](https://hub.docker.com/settings/security) → "New Access Token"
* Permisos: Read & Write
* Copiar token (solo se muestra una vez)


* **Tipo**: Secret

#### Secret 3: `HELM_VALUES_SECRET`

* **Valor**: Contenido de `values.secret.yaml` en **base64**
```bash
# Generar contenido
cat P6/charts/values.secret.yaml | base64 -w0 > /tmp/secret.b64
cat /tmp/secret.b64

```


* **Tipo**: Secret
* **Estructura del YAML** (ver `P7/values.secret.yaml.example`):
```yaml
database:
  username: sa_user
  password: "TuContraseñaSegura123!"
  name: sa_platform
rabbitmq:
  auth:
    password: "OtraContraseña456!"

```



### Paso 3: Actualizar `.gitignore`

Asegurar que `P6/charts/values.secret.yaml` NO se commitea:

```bash
# .gitignore
P6/charts/values.secret.yaml
*.secret.yaml
.env
.env.local
node_modules/
__pycache__/

```

### Paso 4: Hacer un push para disparar pipeline

```bash
# Hacer un pequeño cambio (ej: actualizar README)
echo "# P7 CI/CD Pipeline" >> P7/README.md

# Commit y push
git add P7/README.md
git commit -m "docs: actualización P7 README"
git push origin main

# Ver ejecución en: GitHub → Actions → verás los workflows corriendo

```

---

## GitHub Secrets Requeridos

| Secret Name | Valor | Tipo | Dónde obtener |
| --- | --- | --- | --- |
| `DOCKERHUB_USERNAME` | Tu user Docker Hub | Texto | Perfil Docker Hub |
| `DOCKERHUB_TOKEN` | Access Token Docker Hub | Secret | [https://hub.docker.com/settings/security](https://hub.docker.com/settings/security) |
| `HELM_VALUES_SECRET` | values.secret.yaml en base64 | Secret | Archivo local (base64 -w0) |

### Crear secrets vía GitHub CLI (opcional):

```bash
# Si tienes gh CLI instalado
gh secret set DOCKERHUB_USERNAME --body "rodrigo150604"
gh secret set DOCKERHUB_TOKEN --body "$(cat ~/.docker-token)"
gh secret set HELM_VALUES_SECRET --body "$(cat P6/charts/values.secret.yaml | base64 -w0)"

```

---

## Evidencia de Ejecución

### Capturas a tomar en GitHub Actions

**Cuando dispares un push a `main**`, deberías ver:

1. **Workflow CI - Build & Test**
* Job: `detect-changes` → Matriz de 9 servicios generada
* Job: `build-test` (9 subsets en paralelo)
* Cada uno: Setup → Install Deps → Test


* Job: `validate-helm` → Chart validado
* **Captura**: Screenshot de "All jobs completed" en verde


2. **Workflow CD - Docker Build & Push**
* Job: `build-push` (9 subsets en paralelo)
* Cada uno: Login → Generate Tags → Build & Push


* **Captura 1**: Screenshot mostrando "9 images pushed successfully"
* **Captura 2**: Screenshot de los tags en Docker Hub (ej: `rodrigo150604/sa-gateway:latest`, `rodrigo150604/sa-gateway:a78f9c1`)


3. **Workflow CD - Deploy (kind + Helm)**
* Job: `deploy`
* Create kind cluster
* Helm upgrade --install
* Health check: "All pods Ready"


* Job: `generate-evidence` → Artefacto descargable
* **Captura 1**: Screenshot de "kind cluster created" (3 nodes)
* **Captura 2**: Screenshot de `kubectl get pods -n sa-p6` (todos en Ready)
* **Captura 3**: Screenshot de workflow completado (verde)



### Descargar artefactos:

En cada workflow completado → "Artifacts" → `workflow-evidence` → descargar

---

## Conceptos Teóricos

### 1. ¿Qué diferencia hay entre CI, CD y Despliegue Continuo?

**CI (Integración Continua)**:

* Automatiza **build + test** en cada commit/PR
* Detecta errores **tempranamente**
* Garantiza que el código compilar y pasar tests
* Frecuencia: **múltiples veces al día** (cada push)
* **En esta práctica**: Workflow `ci-build-test.yaml`

Ventaja: Evitar "infierno de integración" (sorpresas al fusionar ramas)

---

**CD (Despliegue Continuo)**:

* Automatiza **build + push de imágenes** + **deploy a entorno**
* Sigue al CI: si los tests pasan, automáticamente se despliega
* Dos variantes:
* **Continuous Delivery**: Deploy automático a staging, manual a producción
* **Continuous Deployment**: Deploy 100% automático a producción


* **En esta práctica**: Workflows `cd-docker-push.yaml` + `cd-deploy.yaml`

Ventaja: Reducir tiempo entre desarrollo e implementación (minutos vs semanas)

---

**En resumen**:

```
CI  = Build + Test automático
CD  = CI + Deploy automático a staging (nuestro caso: kind)
     O CI + Deploy automático a producción (Continuous Deployment)

```

**Timeline en esta práctica**:

```
1. Developer: git push a main
   ↓
2. GitHub: Trigger CI workflow
   ├─ Build 9 servicios
   ├─ Instalar deps
   ├─ Ejecutar tests
   └─ Validar chart Helm
   ↓ (si exitoso)
3. GitHub: Trigger CD workflows
   ├─ Docker build + push (9 imágenes)
   └─ Helm deploy en kind
   ↓
4. Result: 9 pods running en kind cluster (staging local)
   Duración total: ~15-20 min

```

---

### 2. ¿Qué es un runner de GitHub Actions?

**Un runner** es una **máquina virtual** que ejecuta tus workflows de GitHub.

**Tipos**:

| Tipo | Proveedor | Especificaciones | Uso |
| --- | --- | --- | --- |
| **Hosted** | GitHub (gratis) | Ubuntu/macOS/Windows, 2 vCPU, 7 GB RAM | 99% de casos |
| **Self-hosted** | Tú mismo | Tu servidor/laptop | Casos especiales (IP dedicada, requiere acceso a intranet) |

**En esta práctica**: Usamos `runs-on: ubuntu-latest` (hosted gratuito)

**Ventajas de GitHub runners**:

* Gratis (2000 minutos/mes por repositorio público)
* No requiere mantenimiento
* Escalado automático
* Preinstalado: Docker, kubectl, helm, Node.js, Python, etc.

---

### 3. ¿Por qué usar `github.sha` (versionamiento dinámico) en lugar de tags fijos como `1.0.0`?

**Problema con tags fijos** (`1.0.0`):

```dockerfile
# En P6, usaban:
docker build -t rodrigo150604/sa-gateway:1.0.0 .
docker push rodrigo150604/sa-gateway:1.0.0

```

**Desventajas**:

1. **Imposible rastrear qué código está en la imagen**
* Commit A → build → 1.0.0
* Commit B → build → 1.0.0 (SOBRESCRIBE la imagen anterior)
* ¿Cuál código tiene la imagen actualmente? No se sabe.


2. **Rollback imposible**
* Si algo falla, no hay versión anterior funcional en el registry


3. **Testing limitado**
* No puedes validar versiones intermedias


4. **Conflicto en equipos**
* 2 desarrolladores pushean código → ambos generan 1.0.0
* Solo una sobrevive (la última, nondeterminista)



---

**Solución: Versionamiento dinámico**

**Opción 1: Short SHA (recomendado para CI)**

```
Commit: a78f9c1d2a3b4c5e6f7g8h9i0j1k2l3m4n5o6p7

Tag generado: rodrigo150604/sa-gateway:a78f9c1

Ventajas:
  Cada commit = tag único
  Rastreable (correlaciona con Git)
  Inmutable (mismo commit siempre = misma imagen)
  Compatible con Deploy (Helm puede hacer imagePullPolicy: Never en dev)

```

**Opción 2: Semantic Versioning (recomendado para releases)**

```
Developer: git tag v1.1.0

Tags generados:
  - rodrigo150604/sa-gateway:v1.1.0
  - rodrigo150604/sa-gateway:latest

Ventajas:
  Legible para humanos
  Indica cambios: major.minor.patch
  CD estándar en industria

```

---

**En esta práctica usamos ambas**:

```yaml
# push a main
Tags: sa-gateway:a78f9c1, sa-gateway:latest

# push de tag v1.1.0
Tags: sa-gateway:v1.1.0, sa-gateway:latest

```

---

### 4. ¿Cómo protegen los GitHub Secrets las credenciales en el pipeline?

**GitHub Secrets** es un **cifrado de credenciales** integrado en GitHub Actions.

**Cómo funciona**:

```
1. Developer: Crear secret
   Nombre: DOCKERHUB_TOKEN
   Valor: abc123xyz789 (tu token real)
              ↓
   GitHub encripta con una clave privada de GitHub
              ↓
   Se almacena en base de datos (encriptado)

2. Workflow intenta usar secret:
   echo "${{ secrets.DOCKERHUB_TOKEN }}"
              ↓
   GitHub desencripta en memoria DURANTE la ejecución
              ↓
   El valor se pasa al proceso runner (no visible en logs públicos)

3. GitHub Actions automáticamente oculta secrets en output:
   Si algún log contiene el valor, se reemplaza con ***
   
   Ejemplo:
   docker login -u rodrigo150604 -p ${{ secrets.DOCKERHUB_TOKEN }}
   
   Output (en público):
   docker login -u rodrigo150604 -p ***

```

---

**Buenas prácticas**:

**Correcto**:

```yaml
- name: Login Docker Hub
  uses: docker/login-action@v2
  with:
    username: ${{ secrets.DOCKERHUB_USERNAME }}
    password: ${{ secrets.DOCKERHUB_TOKEN }}

```

**NUNCA hacer esto**:

```yaml
# NO COMMITEAR CREDENCIALES
- name: Login Docker Hub
  run: docker login -u rodrigo150604 -p "abc123xyz789"
     # ^ SI HACES ESTO, COMPROMETISTE LA SEGURIDAD

```

---

**Niveles de acceso a secrets**:

* Solo workflows del repositorio pueden acceder
* No se exponen a PRs de forks (protección contra malware)
* Se revelan solo en logs del repository owner (protegido)

---