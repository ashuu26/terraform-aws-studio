# Project
# Creates the Google Cloud project (and the Shared VPC host project) and links it to a billing account.
# Registry docs:
#   google_project: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/project
# Google Cloud docs: https://cloud.google.com/resource-manager/docs/creating-managing-projects

resource "google_project" "main" {
  name            = "${var.project_name}-${var.environment}"
  project_id      = var.project_id
  org_id          = var.org_id
  billing_account = var.billing_account

  # No default network with its permissive firewall rules: networks are declared in code.
  auto_create_network = false
  deletion_policy     = var.deletion_protection ? "PREVENT" : "DELETE"
}
