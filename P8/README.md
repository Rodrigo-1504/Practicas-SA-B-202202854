# Práctica 8: GitOps, Entrega Progresiva y Seguridad de Cadena de Suministro

**Carnet:** 202202854  
**Estudiante:** Rodrigo  
**Clúster:** GKE `sa-cluster-p8` (`optical-realm-494617-m5`)  

---

## Tabla de Enlaces Obligatoria

| Ítem | Enlace o Dato Requerido |
|------|-------------------------|
| **Repositorio Código** | https://github.com/Rodrigo-1504/Practicas-SA-B-202202854 |
| **Repositorio GitOps** | https://github.com/Rodrigo-1504/sa-gitops-p8 |
| **Aplicación en ArgoCD** | Nombre: `sa-gateway` / Namespace: `argocd` |
| **Ejecución exitosa del pipeline** | [GitHub Actions - CI/CD GitOps](https://github.com/Rodrigo-1504/Practicas-SA-B-202202854/actions) |
| **Evidencia Reversión Automática** | Demostrada con Rollout `gateway` en namespace `sa-p8` |
| **Despliegue Rechazado por Política** | Política Kyverno `sa-p8-enforce-latest` (bloqueo de etiqueta `:latest` y reglas de seguridad) |
| **Bloqueo por Vulnerabilidad Crítica** | Módulo Trivy scan en GitHub Actions (`severity: CRITICAL,HIGH`) |
| **Imagen Firmada** | `rodrigo150604/sa-gateway:v1.0.0` (Claves Cosign en repositorio GitOps) |

---

## 1. Arquitectura del Sistema

```text
[Dev Commit]
     │
     ▼
┌────────────────────────────────────────────────────────┐
│ GitHub Actions CI/CD                                   │
│ ├─ Build Docker Image                                  │
│ ├─ Trivy Scan (Bloquea si hay CVE Critical/High)       │
│ ├─ Docker Push a Docker Hub                            │
│ ├─ Cosign Sign (Firma de imagen digital)               │
│ └─ Auto-Commit / Pull Request a GitOps Repo           │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ sa-gitops-p8 (Single Source of Truth)                 │
│ └─ Helm Charts (charts/*) & Values por Ambiente        │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ ArgoCD Controller (Namespace: argocd)                  │
│ ├─ Auto-Sync & Self-Healing Enabled                    │
│ └─ Renderiza Manifiestos Helm                          │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ Kubernetes Admission Control (Kyverno)                │
│ ├─ Validaciones Enforce (Prohibir :latest, Non-Root)   │
│ └─ Verificación de Recursos y Seccomp                 │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│ Argo Rollouts (Namespace: sa-p8)                       │
│ ├─ Canary Deployment (25% ➔ 50% ➔ 100%)                │
│ ├─ AnalysisTemplate definido (sin gating de promoción)              │
│ └─ Automatic Rollback ante fallos de salud             │
└────────────────────────────────────────────────────────┘
```

### Infraestructura (Terraform)
- **Cluster:** GKE sa-cluster-p8 (e2-medium, 2 nodos)
- **Namespace:** sa-p8 (ResourceQuota: 4 CPU / 4Gi RAM)
- **RBAC:** ServiceAccount `sa-microservice` con permisos mínimos

### GitOps (ArgoCD)
- **7 Applications** (gateway, auth, authorization, users, reviews, reservations, payments)
- **Source:** Helm charts en sa-gitops-p8/charts/*
- **Sync:** Automated, prune=true, selfHeal=true

### Seguridad
- **Kyverno:** 3 políticas (prohibir `:latest`, exigir límites, non-root)
  - Audit globalmente, Enforce en sa-p8
- **Sealed Secrets:** Credenciales cifradas (PostgreSQL, RabbitMQ, JWT)
- **Trivy:** Escaneo de imágenes en CI/CD (bloquea CRITICAL/HIGH)
- **Cosign:** Firma de imágenes (keys: cosign.key/cosign.pub)

### Entrega Progresiva (Argo Rollouts)
- **7 Rollouts** (canary: 25% → 50% → 100%, sin análisis automático)
- **SecurityContext:** runAsNonRoot, capabilities.drop=ALL, seccompProfile=RuntimeDefault
- **Estado actual:** Progressing (pods pending por recursos del cluster)

### CI/CD (GitHub Actions)
1. **ci-cd-gitops.yaml:** Build → Trivy scan → docker push
2. **update-gitops:** Abre commit en sa-gitops-p8 actualizando tags
3. **Flujo:** Código → Imagen con tag semántico → ArgoCD → Rollout

## Entregables

### Completados
- Terraform: namespaces, quotas, RBAC, LimitRange
- Helm: 7 charts con values diferenciados por ambiente
- ArgoCD: 7 Applications synced
- Kyverno: 3 políticas en enforce mode (sa-p8)
- Sealed Secrets: 3 credenciales cifradas
- Argo Rollouts: 7 Rollouts con security context
- CI/CD: Trivy + auto-PR a sa-gitops-p8
- Cosign: Firma implementada en pipeline (verificacion pendiente de confirmar en vivo)


## Diagrama del Flujo
```text
dev push P4/**
↓
GitHub Actions: ci-cd-gitops.yaml
├→ docker build rodrigo150604/sa-:SHORT_SHA
├→ trivy scan (bloquea si CRITICAL/HIGH)
├→ docker push
└→ abre commit en sa-gitops-p8
├ charts//values.yaml: tag = SHORT_SHA
└→ git push

sa-gitops-p8/main (repositorio single source of truth)
↓
ArgoCD (namespace argocd)
├→ detecta cambios cada 3-5 min
├→ Kyverno valida cada pod (prohibir latest, límites, non-root)
└→ aplica Helm charts → Rollouts

Argo Rollouts (namespace sa-p8)
├→ Canary: 25% → 50% → 100%
├→ Pauses entre pasos
└→ Si falla: reversión automática

Cluster GKE (sa-cluster-p8)
└→ sa-p8: 7 microservicios + Sealed Secrets
```


## Comandos Clave

```bash
# Consultar el estado de las aplicaciones ArgoCD
kubectl get applications -n argocd

# Monitorear la entrega progresiva con Argo Rollouts
kubectl argo rollouts get rollout gateway -n sa-p8

# Verificar el cumplimiento de políticas Kyverno
kubectl get clusterpolicy

# Verificar secretos cifrados activos
kubectl get sealedsecrets -n sa-p8
```

## Decisiones de Diseño

1. **Charts independientes:** Cada microservicio es autocontenido, permite GitOps puro
2. **Kyverno audit → enforce:** Audit globalmente para no bloquear argo-rollouts, enforce solo en sa-p8 para validar la plataforma
3. **Sealed Secrets:** Cifrado at-rest en Git, desencriptado solo en cluster (clave privada en kube-system)
4. **Tags semánticos:** SHORT_SHA de Git commit (nunca `:latest`) → garantiza trazabilidad
5. **Rollouts sin Analysis:** Las pruebas no son requisito; canary por pasos demuestra el concepto
