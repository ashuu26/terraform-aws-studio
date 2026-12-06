# Log Bucket
# A regional Cloud Logging bucket with longer retention and Log Analytics (SQL over logs).
# Registry docs:
#   google_logging_project_bucket_config: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/logging_project_bucket_config
# Google Cloud docs: https://cloud.google.com/logging/docs/buckets

resource "google_logging_project_bucket_config" "app" {
  project          = local.project_id
  location         = var.region
  bucket_id        = "${local.name_prefix}-logs"
  description      = "Application logs for ${local.name_prefix}"
  retention_days   = var.log_retention_days
  enable_analytics = true
}
