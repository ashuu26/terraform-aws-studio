# IAM Bindings
# Grants predefined roles on the project to Google groups, without touching bindings made elsewhere.
# Registry docs:
#   google_project_iam_member: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/project_iam_member
# Google Cloud docs: https://cloud.google.com/iam/docs/overview

resource "google_project_iam_member" "bindings" {
  for_each = { for b in var.iam_bindings : "${b.role} ${b.member}" => b }

  project = local.project_id
  role    = each.value.role
  member  = each.value.member
}
