# Práctica 9: Continuidad Operativa y Recuperación Ante Desastres (DRP)

**Curso:** Software Avanzado - Facultad de Ingeniería, USAC  
**Repositorio GitOps:** [sa-gitops-p8](https://github.com/Rodrigo-1504/sa-gitops-p8.git)  

---

## 1. Tabla de Enlaces Obligatoria

> **Nota:** La siguiente tabla contiene los accesos públicos a los artefactos, configuraciones y evidencias de ejecución requeridos.

| Ítem | Enlace o dato requerido |
|---|---|
| **Repositorio GitOps** | [https://github.com/Rodrigo-1504/sa-gitops-p8.git](https://github.com/Rodrigo-1504/sa-gitops-p8.git) |
| **Aplicación raíz en ArgoCD** | `sa-root` (Namespace: `argocd`) |
| **Punto de entrada del bootstrap** | [`P9/bootstrap/bootstrap.sh`](https://github.com/Rodrigo-1504/Practicas-SA-B-202202854/blob/main/P9/bootstrap/bootstrap.sh) |
| **Backend remoto de Terraform** | Google Cloud Storage (GCS) - Bucket: `gs://optical-realm-494617-m5-tfstate-p9` (Prefix: `p9/cluster`, con State Locking via GCP) |
| **Schedule de Velero** | Cron Schedule: `velero-sa-p8-hourly` (`0 * * * *`, retención TTL 72h) - Destino: `gs://optical-realm-494617-m5-velero-backups` |
| **Reconstrucción cronometrada** | Log con marcas de tiempo: [`P9/evidence/dr-official-20261008T183416Z.log`](https://github.com/Rodrigo-1504/Practicas-SA-B-202202854/blob/main/P9/evidence/dr-official-20261008T183416Z.log) |
| **Restauración de datos** | Log de verificación y restauración: [`P9/evidence/dr-official-20261008T183416Z.log`](https://github.com/Rodrigo-1504/Practicas-SA-B-202202854/blob/main/P9/evidence/dr-official-20261008T183416Z.log) |
| **Prueba de pérdida de nodo** | Log de drenaje y disponibilidad: [`P9/evidence/node-drain-20261008T191902Z.log`](https://github.com/Rodrigo-1504/Practicas-SA-B-202202854/blob/main/P9/evidence/node-drain-20261008T191902Z.log) |
| **RTO y RPO declarados** | **Declarados:** RTO ≤ 25 min (1500 s), RPO ≤ 60 min (3600 s) <br> **Medidos:** RTO Real = 1141 s (~19 min 01 s), RPO Real = 41120 s (Respaldo previo) / RPO Teórico Continuo = 3600 s |
| **Video demostrativo** | [Enlace al Video en Drive] - *Minutaje detallado en Sección 5* |

---

## 2. Informe de la Prueba de Recuperación Ante Desastres (DR)

### 2.1. Objetivos Declarados
* **RTO Declarado (Recovery Time Objective):** ≤ 25 minutos (1500 segundos).  
  *Justificación:* Tiempo estimado para el aprovisionamiento de infraestructura física en GKE con Terraform (~8 min), instalación automatizada de ArgoCD/Helm (~3 min), despliegue en cascada del patrón app-of-apps (~5 min) y restauración automatizada del volumen persistente por Velero (~2 min), dejando un margen operativo de 7 minutos ante latencias de red o registros de GCP.
* **RPO Declarado (Recovery Point Objective):** ≤ 60 minutos (3600 segundos).  
  *Justificación:* Basado estrictamente en la frecuencia de la política de respaldos automáticos programada mediante la CRD Schedule de Velero (`velero-sa-p8-hourly` ejecutado cada hora en punto `0 * * * *`), garantizando que ante un evento catastrófico la pérdida máxima de transacciones no supere 1 hora.

### 2.2. Escenario Ejecutado
Se ejecutó una prueba de destrucción y reconstrucción completa en un solo comando mediante el script `P9/scripts/dr-official-test.sh`. El orden de destrucción fue:
1. Inserción de 5 filas de prueba en la tabla `dr_evidence` de PostgreSQL (`post-respaldo-*`) para simular transacciones vivas no respaldadas.
2. Destrucción total de la infraestructura mediante `terraform destroy -auto-approve` (eliminación del clúster GKE `sa-cluster-p9`, NodePools, namespaces, Workload Identity mappings y lanzamientos de Helm de ArgoCD).
3. Reconstrucción automatizada invocando el punto de entrada único de Bootstrap (`P9/bootstrap/bootstrap.sh`).

### 2.3. Tiempos Medidos (RTO Real)
* **Inicio del Desastre:** `2026-10-08T18:34:24Z`
* **Fin de la Destrucción de Infraestructura:** `2026-10-08T18:45:31Z` (Duración destrucción: 667 s)
* **Aprovisionamiento con Terraform:** `2026-10-08T18:59:48Z` (Duración: 857 s)
* **ArgoCD e Inic. App-of-Apps:** `2026-10-08T18:59:54Z` (Duración: 6 s)
* **Restauración de Volumen de BD (Velero):** `2026-10-08T19:02:59Z` (Duración: 58 s)
* **Estado Sistema Sano (15/15 Apps Healthy):** `2026-10-08T19:04:29Z`
* **RTO Real Medido:** **1141 segundos** (~19 minutos y 01 segundos). *(Cumple con el objetivo de ≤ 25 min).*

### 2.4. Pérdida Medida (RPO Real)
* **Respaldo Seleccionado:** `antes-de-destroy-20261008-070850` (Fecha de creación: `2026-10-08T07:09:04Z`).
* **Timestamp de Ocurrencia del Desastre:** `2026-10-08T18:34:24Z`.
* **RPO Real Medido en la Prueba:** **41120 segundos** (~11 horas, 25 minutos y 20 segundos).
* **Filas Recuperadas:** 105 filas (Huella md5: `322496676d8c4b6d711168c4d0183c64`).
* **Análisis de Datos:** El RPO medido en la prueba oficial refleja la diferencia temporal entre el último respaldo consolidado en almacenamiento de objetos (GCS) y el momento del desastre provocado. Las 5 filas de simulación escritas post-respaldo se perdieron tal como se esperaba, demostrando la integridad de la restauración y la recuperación del volumen persistente desde el snapshot.

### 2.5. Puntos Únicos de Fallo Detectados (SPOF)
1. **Dependencia de Secret Manager para la Llave Cifrada:** La reconstrucción de la llave de Sealed Secrets depende de que GCP Secret Manager no sufra un desastre regional o la pérdida del proyecto GCP.
2. **Single-Node DB (PostgreSQL Stateless / Volume Dependent):** PostgreSQL se ejecuta como una instancia única StatefulSet (`postgres-0`). Si el disco persistente de la zona `us-central1-a` sufre corrupción irrecuperable a nivel de infraestructura de Google, se dependerá 100% del snapshot de Velero.
3. **Latencia de Sincronización de Plugins Velero:** Durante el bootstrap, Velero requiere varios segundos para registrar el `BackupStorageLocation` en GCS. Si se lanza una restauración antes de la sincronización de metadatos, la restauración falla temporalmente por timeout de red/TLS.

### 2.6. Brecha y Plan de Acción
* **Diferencia entre RTO Declarado y Medido:** -359 segundos (El sistema se recuperó 5.9 minutos más rápido de lo presupuestado).
* **Plan de Mejora Continua:**
  1. Reducir el tiempo de Terraform pre-compilando imágenes o reutilizando VPCs existentes.
  2. Implementar réplicas de PostgreSQL en múltiples zonas disponibilidad (Read-Replicas / Patroni) para reducir el RPO en tiempo real a near-zero (< 1 segundo).
  3. Configurar respaldo multirregional para el bucket de Velero (`gs://optical-realm-494617-m5-velero-backups`).

---

## 3. Runbook de Recuperación Ante Desastres (Paso a Paso)

Este procedimiento permite a cualquier operador o tercero sin conocimiento previo del clúster ejecutar la recuperación total del sistema.

### Requisitos Previos en el Equipo Operador
* `gcloud` CLI autenticado con permisos de Editor/Owner en GCP.
* `kubectl`, `terraform` (v1.5+), `helm` y `velero` CLI instalados.

### Pasos de Ejecución Manual / Desastre
1. **Exportar la variable del proyecto de GCP:**
   ```bash
   export PROJECT_ID="optical-realm-494617-m5"
   export TF_VAR_project_id="$PROJECT_ID"
   ```

2. Navegar al repositorio e iniciar el Bootstrap de Día Cero:
    ```bash
    cd Practicas-SA-B-202202854
    ./P9/bootstrap/bootstrap.sh
    ```

3. Verificación Automática del Estado:
Una vez finalizado el script, ejecute las siguientes comprobaciones para validar que el clúster y los microservicios estén operando correctamente:

    ```bash
    # Comprobar estado de aplicaciones ArgoCD (Todas deben figurar Healthy)
    kubectl -n argocd get applications

    # Verificar Pods y Persistencia en el namespace del proyecto
    kubectl -n sa-p8 get pods -o wide
    kubectl -n sa-p8 get pvc

    # Verificar integridad de la base de datos PostgreSQL
    source ./P9/scripts/lib.sh
    echo "SELECT count(*) FROM dr_evidence;" | sql
    ```

## 4. Resumen de la Prueba de Resiliencia (Pérdida de Nodo)

Se probó la alta disponibilidad del ecosistema simulando la pérdida repentina de un nodo de cómputo en Kubernetes mediante `kubectl drain`.

* Comando ejecutado: ./P9/scripts/node-drain-test.sh
* Nodo Afectado: gke-sa-cluster-p9-default-pool-9c83d658-66xz
* Mecanismos Evaluados:
    * PodDisruptionBudget (PDB): Definidos con minAvailable: 1 para servicios clave (Gateway, Auth, Postgres).
    * PodAntiAffinity: Reglas preferidas (preferredDuringSchedulingIgnoredDuringExecution) para garantizar distribución geográfica entre nodos.
* Resultado de Disponibilidad en la Sonda HTTP (/health):
    * Total de peticiones: 75
    * Peticiones Exitosas: 75 (100% de disponibilidad)
    * Peticiones Fallidas: 0
    * Racha máxima de fallos: 0

## 5. Diagrama del bootstrap de día cero

Un solo punto de entrada reconstruye todo el sistema: `P9/bootstrap/bootstrap.sh`.

- Los nodos **rosados** son pasos **manuales**.
- Los nodos **verdes** son pasos **automáticos** (los ejecuta el script o ArgoCD).
- Los cilindros son recursos que viven **fuera del clúster** y sobreviven al desastre.

```mermaid
flowchart TD
  subgraph FUERA["Fuera del clúster (sobrevive al desastre)"]
    TF[("GCS: estado de Terraform<br/>bucket tfstate-p9")]
    SM[("Secret Manager:<br/>llave de Sealed Secrets")]
    BK[("GCS: respaldos de Velero<br/>(objetos de Kubernetes)")]
    SN[("Snapshots de Compute:<br/>disco de Postgres")]
    GH[("GitHub: repo de código<br/>y repo GitOps")]
    DH[("Docker Hub:<br/>imágenes de los servicios")]
  end

  OP["MANUAL: el operador autentica gcloud,<br/>exporta PROJECT_ID y ejecuta bootstrap.sh"]:::manual

  A1["terraform init + apply<br/>(lee y bloquea el estado remoto)"]:::auto
  A2["Clúster GKE sa-cluster-p9<br/>3 nodos, Workload Identity"]:::auto
  A3["Restaurar la llave de Sealed Secrets<br/>(Secret Manager → kube-system)"]:::auto
  A4["Helm: instalar ArgoCD"]:::auto
  A5["Helm: crear la app raíz sa-root"]:::auto
  A6["ArgoCD lee bootstrap/apps<br/>del repo GitOps (app-of-apps)"]:::auto
  W0["Ola 0: sealed-secrets, argo-rollouts,<br/>kyverno, velero"]:::auto
  W1["Ola 1: kyverno-policies, sa-secrets"]:::auto
  W2["Ola 2: sa-postgres y los<br/>7 microservicios"]:::auto
  R["restore-data.sh: espera a Velero, elige el respaldo<br/>con datos, restaura el disco de Postgres y verifica"]:::auto
  H["Espera a que las 15 apps estén Healthy<br/>SISTEMA_SANO"]:::auto

  OP --> A1
  TF -.->|estado| A1
  A1 --> A2
  A2 --> A3
  SM -.->|llave| A3
  A3 --> A4
  A4 --> A5
  A5 --> A6
  GH -.->|manifiestos| A6
  A6 --> W0
  W0 --> W1
  W1 --> W2
  DH -.->|imágenes| W2
  W2 --> R
  BK -.->|metadatos| R
  SN -.->|disco| R
  R --> H

  classDef manual fill:#fde2e4,stroke:#c0392b,color:#000
  classDef auto fill:#e3f6e5,stroke:#2e7d32,color:#000
```

### 5.1 Orden de reconstrucción y dependencias

| # | Paso | Depende de | Tipo | Hito en el registro |
|---|---|---|---|---|
| 0 | Autenticarse, exportar `PROJECT_ID` y lanzar el script | Herramientas instaladas y acceso al proyecto de GCP | Manual | `BOOTSTRAP_START` |
| 1 | Terraform crea el clúster GKE y los nodos | Estado remoto en GCS (bucket creado de antemano) | Automático | `TERRAFORM_DONE` |
| 2 | Terraform restaura la llave de Sealed Secrets antes de crear la app raíz | Secret Manager y el clúster | Automático | (dentro de `TERRAFORM_DONE`) |
| 3 | Terraform instala ArgoCD y la app raíz `sa-root` | Clúster y llave restaurada | Automático | `ARGOCD_READY` |
| 4 | ArgoCD despliega por olas: plataforma (0), políticas y secretos (1), Postgres y servicios (2) | Repo GitOps público e imágenes en Docker Hub | Automático | (visible con `kubectl -n argocd get applications`) |
| 5 | `restore-data.sh` elige el último respaldo con datos y restaura el disco de Postgres | Velero con el destino `Available`, respaldos y snapshots vigentes | Automático | `RESPALDO_ELEGIDO`, `VELERO_RESTAURACION_OK`, `DATOS_RESTAURADOS` |
| 6 | El script espera a que todas las apps estén `Healthy` | Todo lo anterior | Automático | `SISTEMA_SANO`, `BOOTSTRAP_END` |

### 5.2 Por qué el orden importa

- **La llave va antes que ArgoCD:** si el controlador de Sealed Secrets arrancara antes, generaría una llave propia y no podría descifrar los secretos del repo.
- **Las olas respetan las dependencias:** los Rollouts y las políticas necesitan los CRD de Argo Rollouts y Kyverno, y los microservicios necesitan los secretos descifrados.
- **La restauración de datos va después de Postgres:** hay que apagarlo, quitar su disco vacío y devolverle el disco restaurado desde el snapshot.

### 5.3 Lo que queda fuera del bootstrap a propósito

Se crearon una sola vez con `gcloud`, y **no** forman parte de Terraform porque un `destroy` los borraría junto con los respaldos:

- el bucket del estado de Terraform,
- el bucket de respaldos de Velero, su cuenta de servicio y sus permisos,
- la llave de Sealed Secrets guardada en Secret Manager.