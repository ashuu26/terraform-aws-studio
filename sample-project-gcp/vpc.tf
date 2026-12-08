# VPC Network
# A custom-mode VPC network. Google Cloud VPCs are global; subnets are regional.
# Registry docs:
#   google_compute_network: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_network
# Google Cloud docs: https://cloud.google.com/vpc/docs/vpc

resource "google_compute_network" "main" {
  name    = "${local.name_prefix}-vpc"
  project = local.project_id

  auto_create_subnetworks = false
  routing_mode            = "GLOBAL"
  mtu                     = 1460
}
