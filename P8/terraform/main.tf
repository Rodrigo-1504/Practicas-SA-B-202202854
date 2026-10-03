terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.30"
    }
  }
}

provider "google" {
  project = var.gcp_project
  region  = var.gcp_region
}

# Cluster de Kubernetes en GCP
resource "google_container_cluster" "sa_cluster_p8" {
  name     = "sa-cluster-p8"
  location = var.gcp_zone

  # Eliminar el grupo de maquinas predeterminado que crea Google de forma automatica
  remove_default_node_pool = true
  # Nodos temporales necesarios para comenzar la creacion antes de eliinar las maquinas
  initial_node_count       = 1

  # Permitir que terraform destruya el cluster sin bloqueos de seguridad
  deletion_protection = false

  # Frecuencia de actualizacion automatica
  release_channel {
    channel = "REGULAR"
  }
}

# Grupo de nodos
resource "google_container_node_pool" "primary_nodes" {
  name     = "sa-p8-pool"
  cluster  = google_container_cluster.sa_cluster_p8.name
  location = var.gcp_zone

  autoscaling {
    min_node_count = 1
    max_node_count = 3
  }

  management {
    auto_repair  = true
    auto_upgrade = true
  }

  node_config {
    machine_type = "e2-medium"
    disk_size_gb = 30

    oauth_scopes = [
      "https://www.googleapis.com/auth/cloud-platform",
    ]
  }
}

# Proveedor de kubernetes
provider "kubernetes" {
  host                   = "https://${google_container_cluster.sa_cluster_p8.endpoint}"
  cluster_ca_certificate = base64decode(google_container_cluster.sa_cluster_p8.master_auth[0].cluster_ca_certificate)
  token                  = data.google_client_config.default.access_token
}

data "google_client_config" "default" {}