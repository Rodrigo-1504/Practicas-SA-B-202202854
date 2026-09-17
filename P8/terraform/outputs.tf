output "kubernetes_cluster_host" {
  value       = google_container_cluster.sa_cluster_p8.endpoint
  description = "Endpoint del cluster"
}

output "kubernetes_cluster_ca_certificate" {
  value       = base64decode(google_container_cluster.sa_cluster_p8.master_auth[0].cluster_ca_certificate)
  sensitive   = true
  description = "CA certificate del cluster"
}

output "kubeconfig_cmd" {
  value = "gcloud container clusters get-credentials sa-cluster-p8 --zone ${var.gcp_zone} --project ${var.gcp_project}"
  description = "Comando para obtener kubeconfig"
}