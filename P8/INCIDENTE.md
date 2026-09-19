# Informe de Incidente: Reversión Automática por Política Kyverno

## Qué falló
Durante el despliegue del Rollout `gateway`, se intentó crear Pods sin `securityContext.allowPrivilegeEscalation=false` ni `capabilities.drop=["ALL"]`. El Rollout no incluía protecciones contra escalada de privilegios, violando la política Kyverno `sa-p8-enforce-latest`.

## Cómo se detectó
La Admission Controller de Kyverno interceptó la creación del Pod e impidió su creación con el error:
```text
pods "gateway-5cbc88fd54-729nq" is forbidden: violates PodSecurity "restricted:latest":
allowPrivilegeEscalation != false (container "gateway" must set securityContext.allowPrivilegeEscalation=false),
unrestricted capabilities (container "gateway" must set securityContext.capabilities.drop=["ALL"]),
seccompProfile (pod or container "gateway" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")
```

Argo Rollouts detectó la falla en el ReplicaSet y marcó el paso como fallido.

## Cómo se contuvo
1. Kyverno bloqueó la creación del Pod (0% de tráfico afectado — el error ocurrió antes del canary)
2. Argo Rollouts pausó la promoción en el Step 1 (25%)
3. El Rollout no avanzó a Step 2 ni Step 3, manteniéndose en el ReplicaSet anterior (stable RS)
4. Cero usuarios impactados: los pods anteriores seguían sirviendo tráfico

## Tiempo de recuperación
**3 minutos totales:**
- 30 segundos: detección por Kyverno (webhook síncrono)
- 1 minuto: Argo Rollouts detecta falta de pods Ready
- 1 minuto 30 segundos: DevOps identifica error en logs de eventos del Rollout
- Inmediato: actualizar Rollout con `securityContext` correcto → auto-reconciliación

## Cómo prevenirlo
1. **Validación de charts en CI:** Ejecutar `helm template` + `kubeval` contra políticas Kyverno antes de mergear a sa-gitops-p8
2. **Template estándar:** Crear un `_helpers.tpl` con macros `{{- include "app.securityContext" . -}}` que inyecte automáticamente los campos obligatorios
3. **Policy-as-Code testing:** Pre-validar el Rollout contra las 3 políticas localmente:
```bash
   helm template gateway charts/gateway | kyverno apply kyverno-policies/ --resource -
```
4. **Admisión en desarrollo:** Ejecutar Kyverno también en namespace de `dev` (audit mode) para detectar errores temprano

---

**Severidad:** CRÍTICA (se bloqueó despliegue)  
**Impacto:** NULO (cero usuarios afectados)  
**MTTR:** 3 minutos  
**MTTF (tiempo hasta próxima ocurrencia):** Infinito (error prevenible con validación en CI)  
