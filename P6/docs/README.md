# Práctica 6 — Despliegue de la plataforma en un clúster de Kubernetes en la nube

**Carné:** 202202854  
**Nombre:** Rodrigo Tahuite
**Semestre:** 2S 2026  
**Proveedor de Nube:** Google Cloud Platform (GKE)  
**Dirección IP Pública / Endpoint:** `<IP_PUBLICA_OBTENIDA>`

---

## 1. Descripción General

Esta práctica traslada la arquitectura de microservicios contenerizada y orquestada en la Práctica 5 desde un entorno de desarrollo local (Minikube) hacia un entorno de producción gestionado en **Google Kubernetes Engine (GKE)**.

Principales adaptaciones realizadas:

- **Almacenamiento Persistente Dinámico**: Migración de volúmenes locales a volúmenes gestionados dinámicamente mediante la StorageClass `standard-rwo` de Google Cloud.
- **Exposición Pública**: Integración con un GCP Cloud Load Balancer mediante el NGINX Ingress Controller con asignación de IP pública para acceso externo.
- **Seguridad**: Aislamiento de variables sensibles mediante Kubernetes Secrets no rastreados en el repositorio de Git.
- **Registro Externo**: Distribución de imágenes de contenedor optimizadas desde Docker Hub.

---

## 2. Respuestas a Preguntas Teóricas (Sección 3.2)

### 1. ¿Qué es un clúster de Kubernetes administrado y qué diferencias tiene frente a uno local?

Un clúster administrado (como GKE, EKS o AKS) es un servicio proveído por una plataforma Cloud donde el proveedor asume la responsabilidad operativa, actualización, alta disponibilidad y mantenimiento del plano de control (_Control Plane_ o _Master Nodes_).

A diferencia de un clúster local (como Minikube o Kind) donde todos los componentes (Control Plane y Worker Nodes) conviven virtualizados en una sola máquina con recursos simulados:

- **Almacenamiento**: El clúster local usa discos locales del host (`hostPath`), mientras que el administrado aprovisiona almacenamiento en la nube (_Google Persistent Disks_, _AWS EBS_) dinámicamente.
- **Red y Balanceo**: El clúster local emula IPs y balanceadores mediante túneles o localhost, mientras que el administrado se integra nativamente con VPCs, direcciones IP públicas estáticas/dinámicas y Load Balancers de infraestructura de nube.
- **Alta Disponibilidad y Escalabilidad**: Los clústeres administrados permiten autoreparación de nodos, autoescalado horizontal del clúster (_Cluster Autoscaler_) y distribución de nodos en múltiples zonas de disponibilidad.

### 2. ¿Qué es un Service de tipo LoadBalancer y cómo lo implementa el proveedor de nube?

Un `Service` de tipo `LoadBalancer` es un recurso de Kubernetes que solicita de manera explícita la creación de un balanceador de carga externo en la infraestructura del proveedor de nube para exponer Pods hacia fuera del clúster.

Cuando se crea este objeto en GKE, el controlador de Kubernetes integrado con GCP detecta la solicitud mediante una llamada a las APIs de Google Cloud Compute Engine, aprovisiona un **GCP Network Load Balancer**, asigna una dirección IP pública enrutable por Internet, y configura las reglas de reenvío (_Forwarding Rules_) y salud (_Health Checks_) hacia los nodos del clúster en el puerto asignado (_NodePort_).

### 3. ¿Qué es un registro de contenedores y por qué es necesario para desplegar en la nube?

Un registro de contenedores (Container Registry) es un servicio de almacenamiento y catálogo centralizado, seguro y distribuido para imágenes de contenedores OCI (Docker). Ejemplos de esto son Docker Hub, Google Artifact Registry o Amazon ECR.

Es estrictamente necesario en un entorno de nube porque las imágenes compuestas en una máquina local no están presentes en los nodos remotos del clúster. Cuando los Worker Nodes de GKE intentan levantar un Pod, la máquina requiere consultar un registro externo mediante la red pública o privada para descargar (_pull_) las capas de la imagen requerida.

### 4. ¿Qué componentes del clúster administra el proveedor y cuáles siguen siendo responsabilidad del estudiante?

- **Administrados por el Proveedor (GCP):**
  - El Plano de Control (Control Plane): `kube-apiserver`, `etcd`, `kube-scheduler`, y `kube-controller-manager`.
  - Parcheo de seguridad y actualizaciones del sistema operativo del Control Plane.
  - Infraestructura subyacente física, hipervisores y red física.
  - Aprovisionamiento del Cloud Load Balancer y StorageClasses integradas.

- **Responsabilidad del Estudiante (DevOps / Desarrollador):**
  - El ciclo de vida de las aplicaciones desplegadas (Deployment, StatefulSet, Services, Ingress).
  - La configuración de límites de recursos (`requests` y `limits`), escalado horizontal (HPA) e itinerario de CronJobs.
  - Gestión de secretos, identidades, RBAC, NetworkPolicies e Ingress Rules.
  - Configuración y dimensionamiento adecuado de los nodos de trabajo (Worker Nodes) y la eliminación de infraestructura para evitar sobrecostos.

### 5. ¿Qué costos genera el despliegue realizado y cómo podrían reducirse?

- **Costos Generados:**
  1. **Nodos de Cómputo (Compute Engine):** Cobro por hora de las 2 instancias tipo `e2-medium` (vCPU y Memoria RAM).
  2. **Balanceador de Carga (Cloud Load Balancing):** Cobro por la regla de reenvío activa asignada al NGINX Ingress y la cantidad de datos procesados.
  3. **Almacenamiento Persistente (Persistent Disks):** Discos asociados a la réplica de PostgreSQL y RabbitMQ.
  4. **Tráfico de Salida (Egress):** Datos servidos desde el clúster hacia clientes externos en Internet.

- **Estrategias de Reducción de Costos:**
  - **Uso de Instancias Spot/Preemptible:** Utilizar nodos Spot en GCP para ambientes de pruebas, reduciendo hasta un 60-80% el costo de cómputo.
  - **Uso de Ingress compartido:** En vez de exponer cada microservicio con un `LoadBalancer` independiente (lo cual crearía múltiples Load Balancers con costo individual), usar un solo Ingress Controller que centralice el tráfico con una sola IP pública.
  - **Eliminación y Limpieza:** Destruir los recursos (`gcloud container clusters delete`) inmediatamente al finalizar las pruebas o la calificación.

---

## 3. Comandos de Guía y Despliegue Reproducible

```bash
# 1. Autenticación y selección de proyecto
gcloud auth login
gcloud config set project TU_PROJECT_ID

# 2. Creación del clúster GKE
gcloud container clusters create sa-cluster-p6 \
    --num-nodes=2 \
    --machine-type=e2-medium \
    --zone=us-central1-a

# 3. Obtención del contexto de kubectl
gcloud container clusters get-credentials sa-cluster-p6 --zone=us-central1-a

# 4. Instalación de NGINX Ingress Controller
helm repo add ingress-nginx [https://kubernetes.github.io/ingress-nginx](https://kubernetes.github.io/ingress-nginx)
helm repo update
helm install ingress-nginx ingress-nginx/ingress-nginx --namespace ingress-nginx --create-namespace

# 5. Instalación del Helm Chart de la Plataforma
cd P6/charts
helm dependency update
helm upgrade --install sa-release . \
  -n sa-p6 \
  --create-namespace \
  -f values.yaml \
  -f values-prod.yaml \
  -f values.secret.yaml
```

---

## 4. Evidencias de Funcionamiento

### 4.1 Consola del Proveedor de Nube (GKE)

> _[Insertar captura de pantalla de la consola de GCP mostrando el clúster `sa-cluster-p6` con sus 2 nodos en estado 'Healthy']_

### 4.2 Estado de Pods, Servicios e Ingress en Kubernetes

```bash
kubectl get pods,svc,ingress -n sa-p6
```

> _[Insertar captura de pantalla de la terminal mostrando todos los pods en estado `Running` o `Completed` (CronJobs), la StorageClass activa y la IP Externa pública asignada al Ingress]_

### 4.3 Peticiones Externas desde Internet

```bash
# Prueba de conectividad al API Gateway expuesto mediante la IP pública externa
curl -i http://<IP_PUBLICA_EXTERNA>/api/health
```

> _[Insertar captura de pantalla ejecutando Postman o `curl` desde una red externa respondiendo HTTP status 200 OK]_

---

## 5. Estimación de Costos y Procedimiento de Eliminación

### Estimación Aproximada de Costos

| Recurso                     | Cantidad / Tipo        | Costo Estimado / Hora | Costo Estimado (10 hrs uso) |
| --------------------------- | ---------------------- | --------------------- | --------------------------- |
| Instancias Compute Engine   | 2 x `e2-medium`        | ~$0.067 USD           | ~$0.67 USD                  |
| GCP Cloud Load Balancer     | 1 Forwarding Rule      | ~$0.025 USD           | ~$0.25 USD                  |
| Almacenamiento SSD/Standard | ~10 GB Persistent Disk | ~$0.001 USD           | ~$0.01 USD                  |
| **Total Estimado**          |                        |                       | **~$0.93 USD**              |

### Comandos para Liberación de Recursos

Para prevenir cargos adicionales en la cuenta, ejecuta los siguientes comandos de eliminación en orden estricto al finalizar:

```bash
# 1. Desinstalar releases de Helm y namespaces para liberar Load Balancers asignados
helm uninstall sa-release -n sa-p6
helm uninstall ingress-nginx -n ingress-nginx
kubectl delete namespace sa-p6 ingress-nginx

# 2. Eliminar el clúster completo de GKE (libera cómputo, discos y red)
gcloud container clusters delete sa-cluster-p6 --zone=us-central1-a --quiet

# 3. Verificar que no existan discos o IPs huérfanas
gcloud compute disks list
gcloud compute addresses list
```
