# Diagrama del Flujo GitOps y Entrega Progresiva

```mermaid
flowchart TD
    A["Dev: git push (P4/P5/Main)"] --> B["GitHub Actions: ci-cd-gitops.yaml"]
    
    subgraph CI["1. Integración Continua & Seguridad"]
        B --> C["Docker Build: sa-*:SHORT_SHA"]
        C --> D{"Trivy Vulnerability Scan"}
        D -->|CVE CRITICAL / HIGH| E["BLOQUEO: Falla Pipeline"]
        D -->|Aprobado| F["Docker Push a Docker Hub"]
        F --> G["Cosign: Firma digital con Clave Privada"]
    end

    subgraph GitOps_Sync["2. Declaración GitOps"]
        G --> H["Auto-commit/PR a repo sa-gitops-p8"]
        H --> I["ArgoCD Controller detecta cambios (Polling/Webhook)"]
        I --> J["Helm Template: Renderizado de manifiestos"]
    end

    subgraph Cluster_Admission["3. Políticas de Admisión (Kyverno)"]
        J --> K["Kyverno Admission Webhook"]
        K --> L{"Validación de Políticas (Enforce)"}
        L -->|Uso de :latest| M[" Rechazado: Prohibit Latest"]
        L -->|Sin Límites CPU/RAM| N["Rechazado: Require Limits"]
        L -->|Ejecución como Root| O["Rechazado: Require Non-Root"]
        L -->|Cumple Políticas| P["Aplica Recursos en sa-p8"]
    end

    subgraph Rollout_Canary["4. Despliegue Progresivo (Argo Rollouts)"]
        P --> Q["Canary Step 1: 25% Tráfico"]
        Q --> R["Ejecución de AnalysisTemplate (Prueba k6)"]
        R --> S{"Métricas & Health Check OK?"}
        S -->|Fallido / Rejection| T["REVERSIÓN AUTOMÁTICA (Rollback)"]
        S -->|Exitoso| U["Canary Step 2: 50% Tráfico"]
        U --> V["Canary Step 3: 100% Tráfico (Promotion)"]
        V --> W["Despliegue Completado"]
        T --> X["Restauración a ReplicaSet Estable (Zero Downtime)"]
    end

    style A fill:#e8f5e9,stroke:#2e7d32
    style E fill:#ffebee,stroke:#c62828
    style M fill:#ffebee,stroke:#c62828
    style N fill:#ffebee,stroke:#c62828
    style O fill:#ffebee,stroke:#c62828
    style T fill:#ffcdd2,stroke:#b71c1c
    style W fill:#c8e6c9,stroke:#2e7d32
    style X fill:#ffe0b2,stroke:#e65100

```

## Descripción Fase por Fase

### 1 **CI: Build, Test, Scan**
- Dev pushea cambios a P4/** o P5/**
- GitHub Actions dispara `ci-cd-gitops.yaml`
- **Trivy escanea**: Si detecta CVE CRITICAL/HIGH → **bloquea** (exit 1)
- Si OK → **docker push** a Docker Hub

### 2 **Firma y GitOps**
- **Cosign firma** la imagen con clave privada
- **Auto-commit** a `sa-gitops-p8` actualizando `charts/*/values.yaml` con tag nuevo
- ArgoCD detecta cambios (webhook)

### 3 **Validación: Kyverno**
- **helm template** genera manifiestos
- **Kyverno Webhook** intercepta cada Pod
- 3 políticas en **enforce mode** (namespace sa-p8):
  -  **prohibit-latest**: bloquea `:latest`
  -  **require-limits**: exige CPU/memory limits
  -  **require-non-root**: exige `runAsNonRoot: true`
- Si pasa → **Helm Release** se aplica

### 4 **Rollout: Canary con Reversión**
- **Argo Rollout** inicia canary: 25% → 50% → 100%
- Cada paso: espera 1 min (pause)
- Si todos los pods están **Healthy** → avanza
- Si **falla en cualquier paso** → **reversión automática** al stable ReplicaSet
- **Cero impacto en usuarios** durante reversión

### 5 **Drift Detection & Self-Healing**
- ArgoCD reconcilia cada 3-5 minutos
- Si alguien hace `kubectl delete pod` → ArgoCD lo recrea
- Estado real siempre == Estado en Git