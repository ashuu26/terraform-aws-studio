# Organization Policies
# Guardrails enforced by Google Cloud itself: allowed regions, no service account keys, no public buckets, OS Login.
# Registry docs:
#   google_org_policy_policy: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/org_policy_policy
# Google Cloud docs: https://cloud.google.com/resource-manager/docs/organization-policy/overview

resource "google_org_policy_policy" "boolean" {
  for_each = toset(local.org_policy_booleans)

  name   = "projects/${local.project_id}/policies/${each.value}"
  parent = "projects/${local.project_id}"

  spec {
    rules {
      enforce = "TRUE"
    }
  }
}

resource "google_org_policy_policy" "locations" {
  # Resources can only be created in these locations (global resources are not affected).
  name   = "projects/${local.project_id}/policies/gcp.resourceLocations"
  parent = "projects/${local.project_id}"

  spec {
    rules {
      values {
        allowed_values = var.allowed_locations
      }
    }
  }
}
