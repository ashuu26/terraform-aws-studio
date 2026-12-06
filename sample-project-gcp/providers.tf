# providers.tf
# Terraform and provider requirements.
# Authentication is NOT configured here. The google provider uses Application Default Credentials:
# gcloud auth application-default login, an attached service account, or Workload Identity Federation in CI.

terraform {
  required_version = ">= 1.11.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 8.0"
    }
  }

  # Remote state in a Cloud Storage bucket. GCS locks state natively. Uncomment after creating the bucket.
  # backend "gcs" {
  #   bucket = "my-terraform-state-bucket"
  #   prefix = "terraform-studio"
  # }
}

provider "google" {
  # Resources set project explicitly; this default applies to anything that does not.
  project = var.project_id
  region  = var.region

  # Labels applied to every resource that supports them (google 5.0+).
  default_labels = local.common_labels
}
