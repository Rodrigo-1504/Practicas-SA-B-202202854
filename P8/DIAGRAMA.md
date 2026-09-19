# Diagrama del Flujo GitOps Completo

```mermaid
graph LR
    A[" Dev: git push<br/>P4/** o P5/**"] -->|trigger| B["GitHub Actions<br/>ci-cd-gitops.yaml"]
    
    B -->|build + test| C["docker build<br/>rodrigo150604/sa-*:SHA"]
    C -->|scan| D["Trivy<br/>CRITICAL/HIGH?"]
    D -->| bloquea| E["PR con comentario<br/>CVE encontrado"]
    D -->| OK| F["docker push<br/>Docker Hub"]
    
    F -->|sign| G["cosign sign<br/>-key cosign.key"]
    G -->|commit| H["Push a sa-gitops-p8<br/>charts/*/values.yaml<br/>tag: SHORT_SHA"]
    
    H -->|webhook| I["ArgoCD<br/>argocd namespace"]
    I -->|detecta cambios| J["helm template<br/>charts/gateway"]
    J -->|valida| K["Kyverno Admission<br/>Controller"]
    K -->| latest?| L["BLOQUEA Pod<br/>PolicyViolation"]
    K -->| sin límites?| M["BLOQUEA Pod<br/>RequireCPU"]
    K -->| root?| N["BLOQUEA Pod<br/>RequireNonRoot"]
    
    K -->| OK| O["Aplica Helm Release<br/>sa-release"]
    
    O -->|crea/actualiza| P["Argo Rollout<br/>gateway"]
    P -->|canary step 1| Q["25% traffic<br/>pause 1m"]
    Q -->|healthy?| R["Step 2: 50%"]
    R -->|healthy?| S["Step 3: 100%"]
    S -->|| T["Rollout Completed"]
    
    Q -->| failed| U["REVERSIÓN AUTOMÁTICA<br/>al ReplicaSet anterior"]
    R -->| failed| U
    S -->| failed| U
    
    U -->|restore| V["Pods corren versión<br/>anterior (stable RS)"]
    
    V -->|log| W["ArgoCD records<br/>en historial"]
    W -->|notify| X["DevOps: revisar logs<br/>y causa"]
    
    I -->|continuous reconciliation| Y["Estado real == Git<br/>cada 3-5 min"]
    
    style A fill:#e8f5e9
    style B fill:#fff3e0
    style D fill:#fce4ec
    style E fill:#ffebee
    style F fill:#e1f5fe
    style G fill:#f3e5f5
    style H fill:#fff9c4
    style I fill:#e0f2f1
    style K fill:#ffccbc
    style L fill:#ffccbc
    style M fill:#ffccbc
    style N fill:#ffccbc
    style T fill:#c8e6c9
    style U fill:#ffcdd2
    style Y fill:#b3e5fc
```

## Descripción del Flujo

1. **Commit al repo de código** → CI/CD se dispara
2. **Build → Trivy escanea** → Si CRITICAL/HIGH, bloquea (no pushea)
3. **Push a Docker Hub** → Firma con Cosign
4. **Commit a sa-gitops-p8** → Actualiza tags en charts
5. **ArgoCD detecta cambios** → Aplica Helm charts
6. **Kyverno valida cada Pod** → 3 políticas (latest, límites, non-root)
7. **Argo Rollouts inicia canary** → 25% → 50% → 100%
8. **Si falla en algún paso** → Reversión automática
9. **ArgoCD reconcilia continuamente** → garantiza que Git es la verdad
