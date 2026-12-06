# data.tf
# Shared data sources: read-only lookups used by several services.

data "google_project" "main" {
  project_id = local.project_id
}

data "google_compute_zones" "available" {
  project = local.project_id
  region  = var.region
  status  = "UP"
}
