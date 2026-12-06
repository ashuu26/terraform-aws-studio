# locals.tf
# Values computed once and reused everywhere. Labels are applied through the provider default_labels.

locals {
  name_prefix = "${var.project_name}-${var.environment}"

  common_labels = merge(
    {
      project     = var.project_name
      environment = var.environment
      managed-by  = "terraform"
    },
    var.additional_labels,
  )

  # Read through the API enablements, so every resource that uses local.project_id waits for its APIs.
  project_id      = one(distinct([for s in google_project_service.enabled : s.project]))
  base_project_id = google_project.main.project_id

  # Globally unique names (buckets) get a stable suffix per project.
  unique_suffix = substr(sha1("${var.project_id}-${local.name_prefix}"), 0, 6)

  project_apis = ["backupdr.googleapis.com", "billingbudgets.googleapis.com", "cloudresourcemanager.googleapis.com", "compute.googleapis.com", "iam.googleapis.com", "iamcredentials.googleapis.com", "logging.googleapis.com", "monitoring.googleapis.com", "orgpolicy.googleapis.com", "servicenetworking.googleapis.com", "serviceusage.googleapis.com", "sqladmin.googleapis.com", "storage.googleapis.com", "sts.googleapis.com"]

  org_policy_booleans = ["iam.disableServiceAccountKeyCreation", "storage.uniformBucketLevelAccess", "storage.publicAccessPrevention", "compute.requireOsLogin"]

  vms = { for i in range(var.vm_count) : "vm-${i + 1}" => i }

  pg_client_roles = ["roles/cloudsql.client", "roles/cloudsql.instanceUser"]

  alert_policies = {
    vm_cpu = {
      name      = "VM CPU above 80%"
      filter    = "resource.type = \"gce_instance\" AND metric.type = \"compute.googleapis.com/instance/cpu/utilization\""
      threshold = 0.8
      aligner   = "ALIGN_MEAN"
      reducer   = null
    }
    sql_cpu = {
      name      = "Cloud SQL CPU above 80%"
      filter    = "resource.type = \"cloudsql_database\" AND metric.type = \"cloudsql.googleapis.com/database/cpu/utilization\""
      threshold = 0.8
      aligner   = "ALIGN_MEAN"
      reducer   = null
    }
  }
}
