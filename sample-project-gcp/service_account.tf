# Service Account
# A dedicated, least-privilege identity for workloads, with optional keyless GitHub Actions deployment (Workload Identity Federation).
# Registry docs:
#   google_service_account: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/service_account
#   google_project_iam_member: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/project_iam_member
# Google Cloud docs: https://cloud.google.com/iam/docs/service-account-overview

resource "google_service_account" "workload" {
  account_id   = "${substr(local.name_prefix, 0, 20)}-workload"
  project      = local.project_id
  display_name = "Workload identity for ${local.name_prefix}"
  description  = "Runs VMs, pods and serverless workloads. Never create keys for it."
}

resource "google_project_iam_member" "workload" {
  for_each = toset(var.workload_roles)

  project = local.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.workload.email}"
}
