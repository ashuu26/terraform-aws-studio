# Project APIs
# Enables the service APIs every selected service needs, before anything uses them.
# Registry docs:
#   google_project_service: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/project_service
# Google Cloud docs: https://cloud.google.com/service-usage/docs/enable-disable

resource "google_project_service" "enabled" {
  for_each = toset(local.project_apis)

  project = local.base_project_id
  service = each.value

  # Keep the API on when this configuration is destroyed or the service is removed from code.
  disable_on_destroy = false
}
