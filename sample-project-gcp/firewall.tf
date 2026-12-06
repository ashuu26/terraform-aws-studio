# Firewall Rules
# VPC firewall rules: traffic inside the VPC, SSH and RDP through Identity-Aware Proxy, and load balancer health checks.
# Registry docs:
#   google_compute_firewall: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_firewall
# Google Cloud docs: https://cloud.google.com/firewall/docs/firewalls

resource "google_compute_firewall" "allow_internal" {
  name          = "${local.name_prefix}-allow-internal"
  project       = local.project_id
  network       = google_compute_network.main.id
  description   = "Traffic between workloads inside the VPC"
  direction     = "INGRESS"
  priority      = 1000
  source_ranges = flatten([for s in google_compute_subnetwork.this : concat([s.ip_cidr_range], [for r in s.secondary_ip_range : r.ip_cidr_range])])

  allow {
    protocol = "tcp"
  }
  allow {
    protocol = "udp"
  }
  allow {
    protocol = "icmp"
  }

  log_config {
    metadata = "INCLUDE_ALL_METADATA"
  }
}

resource "google_compute_firewall" "allow_iap" {
  name          = "${local.name_prefix}-allow-iap"
  project       = local.project_id
  network       = google_compute_network.main.id
  description   = "SSH and RDP through Identity-Aware Proxy TCP forwarding"
  direction     = "INGRESS"
  priority      = 1000
  source_ranges = ["35.235.240.0/20"]

  allow {
    protocol = "tcp"
    ports    = ["22", "3389"]
  }

  log_config {
    metadata = "INCLUDE_ALL_METADATA"
  }
}

resource "google_compute_firewall" "allow_health_checks" {
  name          = "${local.name_prefix}-allow-health-checks"
  project       = local.project_id
  network       = google_compute_network.main.id
  description   = "Google Cloud load balancer and autohealing health checks"
  direction     = "INGRESS"
  priority      = 1000
  source_ranges = ["35.191.0.0/16", "130.211.0.0/22"]
  target_tags   = ["app"]

  allow {
    protocol = "tcp"
    ports    = ["80", "8080", "443"]
  }

  log_config {
    metadata = "INCLUDE_ALL_METADATA"
  }
}
