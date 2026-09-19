# Diagrama del Flujo GitOps Completo

```mermaid
flowchart TD
    A["Dev: git push P4 o P5"]
    A --> B["GitHub Actions ci-cd-gitops.yaml"]
    B --> C["docker build sa-*:SHA"]
    C --> D{Trivy scan}
    D -->|CVE CRITICAL| E["BLOQUEA - no pushea"]
    D -->|OK| F["docker push Docker Hub"]
    F --> G["cosign sign"]
    G --> H["commit a sa-gitops-p8<br/>charts/*/values.yaml"]
    H --> I["ArgoCD detecta cambios"]
    I --> J["helm template"]
    J --> K["Kyverno Webhook"]
    K --> L{Validacion OK?}
    L -->|NO latest| M["BLOQUEA"]
    L -->|NO limites| N["BLOQUEA"]
    L -->|NO non-root| O["BLOQUEA"]
    L -->|SI| P["Aplica Helm Release"]
    P --> Q["Argo Rollout: 25%"]
    Q --> R["Pausa 1 min"]
    R --> S{Healthy?}
    S -->|SI| T["Rollout: 50%"]
    S -->|NO| U["REVERSION automatica"]
    T --> V["Rollout: 100%"]
    V --> W["Completed"]
    U --> X["Restaura stable RS"]
    X --> Y["Zero impact"]
    I -.->|reconciliacion| Z["Estado real == Git"]
    
    style A fill:#e8f5e9
    style E fill:#ffebee
    style F fill:#e1f5fe
    style P fill:#c8e6c9
    style W fill:#c8e6c9
    style U fill:#ffcdd2
    style Y fill:#ffe0b2
    style Z fill:#b3e5fc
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

