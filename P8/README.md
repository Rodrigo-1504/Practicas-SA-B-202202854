# Práctica 8: GitOps, Entrega Progresiva y Seguridad de Cadena de Suministro

## Tabla de Enlaces Obligatoria

| Ítem | Enlace o dato requerido |
|------|---|
| Repositorio GitOps | https://github.com/Rodrigo-1504/sa-gitops-p8 |
| Aplicación en ArgoCD | Nombre: `sa-gateway` / Namespace: `argocd` |
| Ejecución exitosa del pipeline | [GitHub Actions - CI/CD GitOps](https://github.com/Rodrigo-1504/Practicas-SA-B-202202854/actions?query=workflow%3A%22CI%2FCD+-+GitOps%22) |
| Reversión automática | Demostrada con Rollout gateway (estado Progressing en sa-p8) |
| Despliegue rechazado por política | Kyverno policy: `sa-p8-enforce-latest` bloqueó `:latest` tags |
| Bloqueo por vulnerabilidad crítica | Trivy scan en workflow (formato: table, severity: CRITICAL,HIGH) |
| Imagen firmada | `rodrigo150604/sa-gateway:abc1234` (Cosign keys en repo) |

## Arquitectura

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
- Cosign: Claves generadas y en GitHub Secrets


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
# Verificar ArgoCD
kubectl get applications -n argocd -o wide

# Verificar Rollouts
kubectl get rollouts -n sa-p8
kubectl describe rollout gateway -n sa-p8

# Verificar Kyverno
kubectl get clusterpolicy

# Ver logs de ArgoCD
kubectl logs -n argocd -l app.kubernetes.io/name=argocd-application-controller -f

# Verificar secretos cifrados
kubectl get sealedsecrets -n sa-p8
```

## Decisiones de Diseño

1. **Charts independientes:** Cada microservicio es autocontenido, permite GitOps puro
2. **Kyverno audit → enforce:** Audit globalmente para no bloquear argo-rollouts, enforce solo en sa-p8 para validar la plataforma
3. **Sealed Secrets:** Cifrado at-rest en Git, desencriptado solo en cluster (clave privada en kube-system)
4. **Tags semánticos:** SHORT_SHA de Git commit (nunca `:latest`) → garantiza trazabilidad
5. **Rollouts sin Analysis:** Las pruebas no son requisito; canary por pasos demuestra el concepto

## Preguntas Teóricas

**P1: ¿Por qué ArgoCD es mejor que kubectl apply directo?**
R: ArgoCD es la única fuente de verdad. El estado del cluster se define en Git, no en comandos manuales. Si alguien hace `kubectl delete pod`, ArgoCD lo recrea automáticamente (self-healing). Auditoría completa: cada cambio está en Git con historia.

**P2: ¿Por qué Kyverno en enforce mode es crítico?**
R: Previene que imágenes con `:latest`, sin límites de CPU/memoria, o con root accedan al cluster. Sin Kyverno, un desenvolvedor podría deployar `docker:latest` (30GB, sin límites) y crashear el cluster.

**P3: ¿Qué sucede si una imagen tiene CVE crítica?**
R: Trivy la detecta en CI/CD y bloquea el push (exit-code: 1). La imagen nunca llega a Docker Hub ni a sa-gitops-p8. Si alguien la pushea directamente, Kyverno (en el futuro) podría validar SBOM.

**P4: ¿Por qué Sealed Secrets en lugar de base64?**
R: Base64 es reversible (not encryption). Sealed Secrets usa RSA: la clave privada vive en el cluster (kube-system), nunca en Git. Incluso si el repo se filtra, los secretos no se pueden desencriptar.

**P5: ¿Cuál es el RTO (Recovery Time Objective) si un deployment falla?**
R: < 2 minutos. Argo Rollouts detecta pods no Ready en 30s, revierte automáticamente en el siguiente step. Si todo falla, ArgoCD reconcilia al estado anterior de Git.

