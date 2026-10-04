variable "project_id" { type = string }
variable "region" {
  type    = string
  default = "us-central1"
}
variable "zone" {
  type    = string
  default = "us-central1-a"
}
variable "cluster_name" {
  type    = string
  default = "sa-cluster-p9"
}
variable "node_count" {
  type    = number
  default = 3
}
variable "machine_type" {
  type    = string
  default = "e2-standard-2"
}
variable "gitops_repo_url" {
  type    = string
  default = "https://github.com/Rodrigo-1504/sa-gitops-p8.git"
}
variable "gitops_revision" {
  type    = string
  default = "main"
}
variable "argocd_chart_version" {
  type    = string
  default = "10.9.6"
}
variable "argocd_apps_chart_version" {
  type    = string
  default = "2.0.2"
}
