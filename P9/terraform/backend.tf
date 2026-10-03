terraform {
  backend "gcs" {
    bucket = "optical-realm-494617-m5-tfstate-p9"
    prefix = "p9/cluster"
  }
}
