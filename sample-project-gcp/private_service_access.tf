# Private Services Access
# Reserves an internal range and peers the VPC with Google's service producer network, so Cloud SQL, AlloyDB, Memorystore and Filestore get private IPs.
# Registry docs:
#   google_compute_global_address: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_global_address
#   google_service_networking_connection: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/service_networking_connection
# Google Cloud docs: https://cloud.google.com/vpc/docs/private-services-access

resource "google_compute_global_address" "psa" {
  name          = "${local.name_prefix}-psa-range"
  project       = local.project_id
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  address       = "10.100.0.0"
  prefix_length = 16
  network       = google_compute_network.main.id
}

resource "google_service_networking_connection" "psa" {
  network                 = google_compute_network.main.id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.psa.name]
  deletion_policy         = "ABANDON"
}
