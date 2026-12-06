# Cloud Storage Bucket
# A private bucket with uniform access, public access prevention, versioning, soft delete and lifecycle rules to cheaper storage classes.
# Registry docs:
#   google_storage_bucket: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/storage_bucket
#   google_storage_bucket_iam_member: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/storage_bucket_iam_member
# Google Cloud docs: https://cloud.google.com/storage/docs/buckets

resource "google_storage_bucket" "data" {
  name          = substr("${local.name_prefix}-data-${local.unique_suffix}", 0, 63)
  project       = local.project_id
  location      = var.region
  storage_class = "STANDARD"

  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"
  # Refuse to delete a bucket that still holds objects.
  force_destroy = false

  versioning {
    enabled = true
  }

  soft_delete_policy {
    retention_duration_seconds = 604800
  }

  lifecycle_rule {
    condition {
      age                   = 30
      matches_storage_class = ["STANDARD"]
    }
    action {
      type          = "SetStorageClass"
      storage_class = "NEARLINE"
    }
  }

  lifecycle_rule {
    condition {
      age                   = 90
      matches_storage_class = ["STANDARD", "NEARLINE"]
    }
    action {
      type          = "SetStorageClass"
      storage_class = "COLDLINE"
    }
  }

  lifecycle_rule {
    condition {
      days_since_noncurrent_time = 30
      with_state                 = "ARCHIVED"
    }
    action {
      type = "Delete"
    }
  }
}

resource "google_storage_bucket_iam_member" "workload" {
  bucket = google_storage_bucket.data.name
  role   = "roles/storage.objectUser"
  member = "serviceAccount:${google_service_account.workload.email}"
}
