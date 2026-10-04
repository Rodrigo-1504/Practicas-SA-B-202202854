# Restaura la llave de Sealed Secrets desde Secret Manager ANTES de crear la app raíz.
# Usa local-exec para que la llave privada NO quede guardada en el estado remoto.
resource "terraform_data" "sealed_secrets_key" {
  depends_on = [google_container_node_pool.primary]

  provisioner "local-exec" {
    interpreter = ["/bin/bash", "-c"]
    command     = <<-EOT
      set -euo pipefail
      export KUBECONFIG="$(mktemp)"
      gcloud container clusters get-credentials ${var.cluster_name} --zone ${var.zone} --project ${var.project_id}
      gcloud secrets versions access latest --secret=sealed-secrets-key --project ${var.project_id} | kubectl apply -f -
      rm -f "$KUBECONFIG"
    EOT
  }
}
