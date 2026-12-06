# Cloud NAT
# Managed outbound internet access for VMs and GKE nodes without external IPs, through a Cloud Router.
# Registry docs:
#   google_compute_router: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_router
#   google_compute_router_nat: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_router_nat
# Google Cloud docs: https://cloud.google.com/nat/docs/overview

resource "google_compute_router" "nat" {
  name    = "${local.name_prefix}-nat-router"
  project = local.project_id
  region  = var.region
  network = google_compute_network.main.id
}

resource "google_compute_router_nat" "main" {
  name    = "${local.name_prefix}-nat"
  project = local.project_id
  region  = var.region
  router  = google_compute_router.nat.name

  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"
  min_ports_per_vm                   = 64

  log_config {
    enable = true
    filter = "ERRORS_ONLY"
  }
}
