# Espacio de nombres
resource "kubernetes_namespace" "sa_p8" {
  metadata {
    name = "sa-p8"
    labels = {
      "pod-security.kubernetes.io/enforce" = "restricted"
    }
  }
  depends_on = [google_container_node_pool.primary_nodes]
}

resource "kubernetes_resource_quota" "sa_p8_quota" {
  metadata {
    name      = "sa-p8-quota"
    namespace = kubernetes_namespace.sa_p8.metadata[0].name
  }
  spec {
    hard = {
      "requests.cpu"    = "4"
      "requests.memory" = "4Gi"
      "limits.cpu"      = "6"
      "limits.memory"   = "6Gi"
      "pods"            = "30"
    }
  }
}

resource "kubernetes_limit_range" "sa_p8_limits" {
  metadata {
    name      = "sa-p8-limits"
    namespace = kubernetes_namespace.sa_p8.metadata[0].name
  }
  spec {
    limit {
      type = "Container"
      default = {
        cpu    = "250m"
        memory = "256Mi"
      }
      default_request = {
        cpu    = "100m"
        memory = "128Mi"
      }
    }
  }
}

resource "kubernetes_service_account" "microservice_sa" {
  metadata {
    name      = "sa-microservice"
    namespace = kubernetes_namespace.sa_p8.metadata[0].name
  }
}

resource "kubernetes_role" "microservice_role" {
  metadata {
    name      = "sa-microservice-role"
    namespace = kubernetes_namespace.sa_p8.metadata[0].name
  }
  rule {
    api_groups = [""]
    resources  = ["configmaps", "secrets"]
    verbs      = ["get", "list", "watch"]
  }
}

resource "kubernetes_role_binding" "microservice_binding" {
  metadata {
    name      = "sa-microservice-binding"
    namespace = kubernetes_namespace.sa_p8.metadata[0].name
  }
  role_ref {
    api_group = "rbac.authorization.k8s.io"
    kind      = "Role"
    name      = kubernetes_role.microservice_role.metadata[0].name
  }
  subject {
    kind      = "ServiceAccount"
    name      = kubernetes_service_account.microservice_sa.metadata[0].name
    namespace = kubernetes_namespace.sa_p8.metadata[0].name
  }
}