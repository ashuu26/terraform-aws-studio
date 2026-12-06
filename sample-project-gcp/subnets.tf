# Subnets
# Regional subnets for applications and data, with secondary ranges for GKE pods and services, Private Google Access and flow logs.
# Registry docs:
#   google_compute_subnetwork: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_subnetwork
# Google Cloud docs: https://cloud.google.com/vpc/docs/subnets

resource "google_compute_subnetwork" "this" {
  for_each = var.subnets

  name          = "${local.name_prefix}-${each.key}"
  project       = local.project_id
  region        = var.region
  network       = google_compute_network.main.id
  ip_cidr_range = each.value.cidr

  # VMs without external IPs can still reach Google APIs.
  private_ip_google_access = true

  dynamic "secondary_ip_range" {
    for_each = each.value.secondary

    content {
      range_name    = secondary_ip_range.key
      ip_cidr_range = secondary_ip_range.value
    }
  }

  log_config {
    aggregation_interval = "INTERVAL_5_SEC"
    flow_sampling        = var.flow_log_sampling
    metadata             = "INCLUDE_ALL_METADATA"
  }
}
