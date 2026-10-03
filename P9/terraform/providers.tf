provider "google" {
  project = var.project_id
  region  = var.region
}

data "google_client_config" "default" {}

locals {
  k8s_host  = "https://${google_container_cluster.primary.endpoint}"
  k8s_ca    = base64decode(google_container_cluster.primary.master_auth[0].cluster_ca_certificate)
  k8s_token = data.google_client_config.default.access_token
}

provider "kubernetes" {
  host                   = local.k8s_host
  token                  = local.k8s_token
  cluster_ca_certificate = local.k8s_ca
}

provider "helm" {
  kubernetes {
    host                   = local.k8s_host
    token                  = local.k8s_token
    cluster_ca_certificate = local.k8s_ca
  }
}
