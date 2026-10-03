# Informe de Incidente: Bloqueo de Despliegue y Reversión Automática por Políticas de Admisión

| Parámetro | Detalle |
|---|---|
| **Carnet** | 202202854 |
| **Fecha** | 19 de Septiembre de 2026 |
| **Severidad** | CRÍTICA (Bloqueo de Despliegue) |
| **Impacto en Usuarios** | NULO (0% de tráfico afectado) |
| **MTTR (Tiempo de Recuperación)** | 3 minutos |

---

## 1. Resumen Ejecutivo
Durante el proceso de sincronización automatizada de ArgoCD para el microservicio `gateway`, el Webhook de admisión de Kyverno rechazó la creación de los pods canary debido a un fallo de conformidad en las políticas de seguridad (`securityContext`). Como resultado, Argo Rollouts pausó la promoción y mantuvo el tráfico en el ReplicaSet estable, previniendo cualquier degradación del servicio en producción.

---

## 2. Descripción de la Causa Raíz (Root Cause)
Los manifiestos generados por Helm omitieron la declaración explícita de desescalamiento de privilegios (`allowPrivilegeEscalation=false`) y la eliminación de capacidades no requeridas (`capabilities.drop=["ALL"]`). Al intentar aplicar el deployment en el namespace `sa-p8`, el Pod Security Admission nativo de Kubernetes (namespace label `pod-security.kubernetes.io/enforce=restricted`) interceptó las peticiones `CREATE` de la API de Kubernetes y las rechazó inmediatamente.

---

## 3. Detección del Incidente
El fallo fue detectado en tiempo real en dos niveles:
1. **Evento de Admisión en Kubernetes:**
   ```text
   Error: pods "gateway-5cbc88fd54-729nq" is forbidden: violates PodSecurity "restricted:latest":
   allowPrivilegeEscalation != false (container "gateway" must set securityContext.allowPrivilegeEscalation=false),
   unrestricted capabilities (container "gateway" must set securityContext.capabilities.drop=["ALL"]),
   seccompProfile (pod or container "gateway" must set securityContext.seccompProfile.type to "RuntimeDefault")
   ```
2. **Estado en Argo Rollouts**: El controlador de Argo Rollouts registró un estado Progressing prolongado seguido del evento de fallo por pods insatisfechos en la fase Canary Step 1 (25%).

## 4. Contención y Mitigación

   * Cero Impacto: Dado que Kyverno actúa de forma síncrona en el Admission Control, los pods no conformes nunca entraron en estado Running.

   * Reversión Automática: Argo Rollouts no progresó al paso de 50% de tráfico y redirigió todo el tráfico entrante de vuelta a la versión previa saludable.

## 5. Cronología de Resolución (Timeline)

   *  T+00:00: Commit detectado por ArgoCD e inicio de reconciliación.

   * T+00:05: Webhook de Kyverno bloquea los pods del nuevo ReplicaSet.

   * T+00:30: Argo Rollouts detecta que los pods canary no alcanzan estado Ready.

   * T+01:00: Aborto del Rollout y congelamiento del tráfico en la versión estable previa.

   * T+03:00: Corrección agregada al archivo values.yaml/rollout.yaml inyectando el bloque securityContext requerido y sincronización exitosa.

## 6. Acciones Preventivas e Implementadas

   1. Linting de Seguridad en CI: Incorporar la prueba kyverno apply o polaris dentro del pipeline de GitHub Actions para validar manifiestos antes de realizar la PR al repositorio GitOps.

   2. Plantillas Helm Estandarizadas: Integrar un helper _helpers.tpl centralizado en los charts Helm que inyecte por defecto las directivas securityContext exigidas por el clúster.

   3. Alertamiento Activo: Configurar notificaciones en ArgoCD para alertas inmediatas mediante webhook al fallar la creación de ReplicaSets.
