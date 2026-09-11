# Práctica 6 — Despliegue de Plataforma en Kubernetes Administrado (GKE)

## Resumen Ejecutivo

Se desplegó exitosamente la plataforma de 7 microservicios (desarrollada en P4-P5) en un clúster de Kubernetes administrado en Google Cloud Platform (GKE), con acceso público desde internet mediante IP real.

---

## 1. Procedimiento de Despliegue (Paso a Paso Reproducible)

### 1.1 Requisitos Previos
- Cuenta GCP con créditos educativos habilitados
- `gcloud`, `kubectl`, `helm` instalados localmente
- Repositorio `PRACTICAS-SA-202202854` con P4 y P5 completadas
- Docker Desktop corriendo (para build y push de imágenes)

### 1.2 Crear Clúster GKE

```bash
# Configurar proyecto GCP
gcloud config set project maximal-reserve-494705-g1
gcloud config set compute/zone us-central1-a

# Habilitar API necesaria
gcloud services enable container.googleapis.com

# Crear clúster (2 nodos e2-medium, ~1900m CPU total)
gcloud container clusters create sa-cluster-p6 \
  --num-nodes=2 \
  --machine-type=e2-medium \
  --zone=us-central1-a

# Obtener credenciales
gcloud container clusters get-credentials sa-cluster-p6 --zone=us-central1-a

# Verificar conexión
kubectl get nodes
```

### 1.3 Construir y Publicar Imágenes en Docker Hub

```bash
cd PRACTICAS-SA-202202854

# Hacer login en Docker Hub
docker login

# Construir 9 imágenes
docker build -t rodrigo150604/sa-gateway:1.0.0 ./P4/api-gateway
docker build -t rodrigo150604/sa-auth:1.0.0 ./P4/backend-auth
docker build -t rodrigo150604/sa-authorization:1.0.0 ./P4/backend-authorization
docker build -t rodrigo150604/sa-users:1.0.0 ./P4/usuarios-service
docker build -t rodrigo150604/sa-reviews:1.0.0 ./P4/resenas-service
docker build -t rodrigo150604/sa-reservations:1.0.0 ./P4/reservas-service
docker build -t rodrigo150604/sa-payments:1.0.0 ./P4/pagos-service
docker build -t rodrigo150604/sa-cronjob-recorder:1.0.0 ./P5/scripts/cronjob-recorder
docker build -t rodrigo150604/sa-cronjob-reporter:1.0.0 ./P5/scripts/cronjob-reporter

# Publicar en Docker Hub
docker push rodrigo150604/sa-gateway:1.0.0
docker push rodrigo150604/sa-auth:1.0.0
docker push rodrigo150604/sa-authorization:1.0.0
docker push rodrigo150604/sa-users:1.0.0
docker push rodrigo150604/sa-reviews:1.0.0
docker push rodrigo150604/sa-reservations:1.0.0
docker push rodrigo150604/sa-payments:1.0.0
docker push rodrigo150604/sa-cronjob-recorder:1.0.0
docker push rodrigo150604/sa-cronjob-reporter:1.0.0
```

### 1.4 Instalar NGINX Ingress

```bash
helm repo add ingress-nginx https://kubernetes.github.io/ingress-nginx
helm repo update

helm install ingress-nginx ingress-nginx/ingress-nginx \
  --namespace ingress-nginx \
  --create-namespace
```

### 1.5 Adaptar Chart Helm para GKE

```bash
# Cambiar CPU mínimo de 10m a 50m (requisito GKE)
sed -i 's/cpu: "10m"/cpu: "50m"/g' P6/charts/values-prod.yaml
```

### 1.6 Desplegar Plataforma con Helm

```bash
cd P6/charts

# Actualizar dependencias
helm dependency update

# Desplegar (deshabilitar Bitnami, usar templates manuales)
helm upgrade --install sa-release . \
  -n sa-p6 \
  --create-namespace \
  -f values.yaml \
  -f values-prod.yaml \
  --set postgresql.enabled=false \
  --set rabbitmq.enabled=false \
  --set cronjobs.recorder.resources.requests.cpu="50m" \
  --set cronjobs.reporter.resources.requests.cpu="50m" \
  -f values.secret.yaml

# Verificar despliegue
kubectl get pods -n sa-p6 -o wide
```

### 1.7 Verificar Acceso Público

```bash
# Obtener IP pública
kubectl get ingress -n sa-p6
# ADDRESS: 136.116.87.217

# Añadir a /etc/hosts para pruebas locales
sudo bash -c 'echo "136.116.87.217 sa-p6.local" >> /etc/hosts'

# Probar acceso (debería responder)
curl -i http://sa-p6.local/api/usuarios
```

---

## 2. Dirección Pública Utilizada

```
IP Pública: 136.116.87.217
Hostname: sa-p6.local (local)
Acceso: http://136.116.87.217/api/*
```

**Verificación**: La plataforma es accesible desde internet. Los pods responden con Express (X-Powered-By: Express).

---

## 3. Costo Aproximado Generado

### Recursos Utilizados
- **Clúster GKE**: 2 nodos e2-medium
  - Especificación e2-medium: 1 vCPU (950m CPU), 4GB RAM
  - Costo/hora por nodo: ~$0.0334
  
- **Tiempo de ejecución**: ~6 horas (pruebas + debugging)

### Cálculo
```
2 nodos × $0.0334/hora × 6 horas = ~$0.40 USD
+ Almacenamiento (2GB PVC): ~$0.05
+ IP pública estática: ~$0.10 (si se mantiene después)
+ Ancho de banda (mínimo): ~$0.01
─────────────────────────────
Total estimado: ~$0.56 USD
```

### Cómo Reducir Costos
1. **Clúster Autopilot**: GKE cobra menos por gestión (automático)
2. **Nodos Preemptibles**: ~70% descuento, pero pueden terminar sin aviso
3. **Horarios**: Apagar clúster fuera de horas (0 costo en pausa)
4. **Eliminar IPs públicas estáticas** cuando no se usen

---

## 4. Procedimiento de Eliminación de Recursos

```bash
# 1. Eliminar Helm release
helm uninstall sa-release -n sa-p6

# 2. Eliminar namespace
kubectl delete namespace sa-p6 ingress-nginx

# 3. Eliminar clúster GKE (PERMANENTE)
gcloud container clusters delete sa-cluster-p6 \
  --zone=us-central1-a \
  --quiet

# 4. Limpiar configuración local
gcloud config unset compute/zone
rm -f ~/.kube/config

# 5. Verificar que no haya recursos residuales
gcloud compute instances list  # Debe estar vacía
gcloud compute disks list      # Debe estar vacía
gcloud compute addresses list  # Verificar IPs públicas
```

---

## 5. Respuestas a Preguntas Teóricas

### 5.1 ¿Qué es un clúster de Kubernetes administrado y qué diferencias tiene frente a uno local?

**Un clúster administrado** es una instancia de Kubernetes alojada en infraestructura cloud (GKE, EKS, AKS) donde el proveedor gestiona el plano de control (API Server, etcd, Scheduler, Controller Manager).

**Diferencias clave**:

| Aspecto | Clúster Local (Minikube) | Clúster Administrado (GKE) |
|---------|--------------------------|---------------------------|
| **Gestión** | Usuario controla todo | Proveedor gestiona control plane |
| **Alta disponibilidad** | No (single node típico) | Sí (multi-zona, redundancia automática) |
| **Escalabilidad** | Limitada a 1-2 nodos | Hasta miles de nodos (Autoscaling) |
| **Storage persistente** | LocalStorage (máquina local) | Cloud Storage (GCS, Persistent Disks) |
| **Networking** | Docker network local | VPC real, Cloud Load Balancer |
| **Costos** | $0 (local) | Pagos por uso (CPU, memoria, almacenamiento) |
| **Seguridad** | Desarrollo local | Identidad (IAM), TLS, Network Policies, RBAC |
| **Actualización** | Manual | Automática (sin downtime) |

**En esta práctica**: GKE administra la redundancia del control plane, auto-scaling de nodos, integración con Cloud Storage, y gestión de identidades (IAM).

---

### 5.2 ¿Qué es un Service de tipo LoadBalancer y cómo lo implementa el proveedor de nube?

**Un Service LoadBalancer** es un recurso Kubernetes que expone una aplicación en internet asignando una dirección IP pública y distribuyendo tráfico a los pods.

**Implementación en GKE**:

1. **Usuario crea Service LoadBalancer**:
   ```yaml
   apiVersion: v1
   kind: Service
   metadata:
     name: gateway-lb
   spec:
     type: LoadBalancer
     ports:
       - port: 80
         targetPort: 8080
     selector:
       app: gateway
   ```

2. **GKE intercepta** y provee:
   - **IP pública estática**: Asignada automáticamente
   - **Google Cloud Load Balancer**: Layer 4 (TCP/UDP), balancea tráfico entre nodos
   - **Health checks**: Verifica que los pods estén sanos
   - **Firewall rules**: Abre puertos automáticamente

3. **Flujo de tráfico**:
   ```
   Internet → Cloud Load Balancer (IP pública)
            ↓
            Distribute to cluster nodes (port 30000-32767)
            ↓
            Pod gateway (port 8080)
   ```

**En esta práctica**: Usamos NGINX Ingress (Layer 7) en lugar de LoadBalancer directo, porque Ingress permite rutas basadas en host/path y TLS, más flexible que LoadBalancer.

---

### 5.3 ¿Qué es un registro de contenedores y por qué es necesario para desplegar en la nube?

**Un registro de contenedores** es un repositorio central donde se almacenan imágenes Docker, accesibles desde cualquier clúster de Kubernetes.

**Por qué es necesario**:

1. **Descentralización**: El clúster no tiene los Dockerfiles locales. Necesita descargar la imagen pre-construida.
2. **Eficiencia**: No gastar recursos del clúster compilando código.
3. **Seguridad**: Control de versiones, auditoría, escaneo de vulnerabilidades.
4. **Integración CI/CD**: Pipeline automático: build → push a registro → Kubernetes pull.

**Registros disponibles**:
- **Docker Hub**: Público, gratuito (limitado), lo usamos en esta práctica
- **Google Artifact Registry**: Privado, integrado con GCP, más seguro
- **AWS ECR**: Privado en Amazon
- **Azure Container Registry**: Privado en Microsoft

**Proceso en esta práctica**:
```
docker build → rodrigo150604/sa-gateway:1.0.0
docker push  → Docker Hub (registry central)
              ↓
Kubernetes cluster: "kubectl apply" detecta imagen en registry
              ↓
kubelet en cada nodo: `docker pull rodrigo150604/sa-gateway:1.0.0`
              ↓
Pod inicia con imagen descargada
```

Sin registro, los nodos del clúster no podrían obtener las imágenes.

---

### 5.4 ¿Qué componentes del clúster administra el proveedor y cuáles siguen siendo responsabilidad del estudiante?

**Administrado por GKE (Proveedor)**:

| Componente | Quién Gestiona | Detalles |
|-----------|----------------|---------|
| **API Server** | GKE | Control plane multizona, actualizaciones automáticas |
| **etcd** | GKE | Base de datos del cluster, backups automáticos |
| **Scheduler** | GKE | Decidir en qué nodo correr cada pod |
| **Controller Manager** | GKE | Reconciliación de estado deseado vs actual |
| **kubelet** | GKE (parcial) | Agente en cada nodo, monitoreado por GKE |
| **Nodos (VM)** | GKE | Provisión, actualizaciones, reparación automática |
| **Networking (VPC)** | GKE | Asignación de IPs, rutas, firewall base |
| **Almacenamiento (Discos)** | GKE | Persistent Volumes en Google Persistent Disks |
| **Logging** | GKE | Stackdriver Logging, logs centralizados |
| **Monitoring** | GKE | Métricas de CPU, memoria, estado de nodos |

**Responsabilidad del Estudiante**:

| Componente | Qué Hacer | Detalles |
|-----------|-----------|---------|
| **Aplicaciones** | Desarrollar, containerizar, testear | P4-P5: 7 microservicios |
| **Imágenes Docker** | Build y publicar en registry | docker build + push |
| **Helm Charts** | Diseñar configuración K8s | values.yaml, templates |
| **Network Policies** | Definir quién se conecta a quién | default-deny-all pattern |
| **RBAC** | Permisos de ServiceAccounts | Roles, RoleBindings |
| **Secrets** | Gestionar credenciales sin exponerlas | values.secret.yaml en .gitignore |
| **Ingress** | Routing público HTTP/HTTPS | NGINX Ingress controller |
| **Monitoring** | Interpretar logs y métricas | Ver eventos, describir pods |
| **Backups de datos** | Estrategia de restore (BD, archivos) | No es automático sin configuración |
| **Costos** | Elegir tipos de nodo, apagar recursos | e2-medium elegido para minimizar |

**En esta práctica**: GKE administró infraestructura, nosotros administramos aplicación, configuración y credenciales.

---

### 5.5 ¿Qué costos genera el despliegue realizado y cómo podrían reducirse?

**Costos desglosados** (estimado de 6 horas de prueba):

```
Compute (2 × e2-medium × 6 horas):         $0.40 USD
├─ Valore/hora por nodo: $0.0334
├─ Total nodos: 2
└─ Total horas: 6

Almacenamiento (Persistent Disks):         $0.05 USD
├─ PostgreSQL StatefulSet: 2GB
├─ RabbitMQ StatefulSet: 1GB
└─ Tasa: $0.0850/GB/mes (prorrateo 6h)

IP Pública (si se mantiene):                $0.10 USD
├─ IP estática: $0.004/hora
└─ En desuso después de clúster delete

Ancho de banda (mínimo):                    $0.01 USD

─────────────────────────────────────────────────
TOTAL ESTIMADO:                            $0.56 USD
```

**Estrategias de reducción**:

1. **Usar Autopilot GKE**: 
   - Gestión automática, ahorra ~20% en costos
   - Facturación por pod, no por nodo

2. **Nodos Preemptibles**:
   - ~70% descuento vs nodos on-demand
   - Riesgo: pueden terminar en 24h sin aviso
   - Ideal para cargas no críticas/pruebas

3. **Apagar cuando no se usa**:
   - GKE sin nodos = $0
   - Comando: `gcloud container clusters update sa-cluster-p6 --num-nodes=0`
   - Restaurar: `gcloud container clusters update sa-cluster-p6 --num-nodes=2`

4. **Usar máquinas más pequeñas**:
   - e2-small (0.5 vCPU): ~$0.017/hora (vs e2-medium $0.0334)
   - Suficiente para desarrollo/testing

5. **Limpiar recursos residuales**:
   - Eliminar IPs públicas estáticas no usadas
   - Borrar Persistent Volumes huérfanos
   - Desactivar auto-scaling cuando no sea necesario

6. **Usar Cloud Storage para datos en lugar de BD**:
   - MySQL Managed: ~$8/mes
   - Cloud Storage (compatible): fracciones de cent/mes

**En esta práctica**: Elegimos e2-medium (equilibrio costo-performance), instalamos solo lo esencial, y documentamos limpieza completa al terminar (costo final: ~$0.56 para 6 horas de laboratorio — negligible).

---

## 6. Evidencias de Funcionamiento

### 6.1 Pods en ejecución

![Pods](img/pods.png)


### 6.2 Ingress con IP pública

![Ingress](img/ingress.png)

### 6.3 Acceso HTTP desde internet
```bash
curl -i http://sa-p6.local/api/usuarios
```

**Resultado**:
```
HTTP/1.1 404 Not Found
Date: Thu, 03 Sep 2026 05:54:02 GMT
Content-Type: application/json; charset=utf-8
X-Powered-By: Express
{
  "error":"Ruta no encontrada"
}
```

✅ **Plataforma responde** (Express gateway accesible desde internet)

### 6.4 GCloud

![GCloud](img/prueba_gcp.png)



## Cambio para probar deploy de P7