# Compute Engine VM
# Shielded VMs spread across zones, with OS Login, no external IP by default and a dedicated service account.
# Registry docs:
#   google_compute_instance: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_instance
# Google Cloud docs: https://cloud.google.com/compute/docs/instances

resource "google_compute_instance" "vm" {
  for_each = local.vms

  name                      = "${local.name_prefix}-${each.key}"
  project                   = local.project_id
  zone                      = element(data.google_compute_zones.available.names, each.value)
  machine_type              = var.vm_machine_type
  tags                      = ["app"]
  allow_stopping_for_update = true

  boot_disk {
    initialize_params {
      image = var.vm_image
      size  = var.vm_disk_gb
      type  = "pd-balanced"
    }
  }

  network_interface {
    subnetwork = google_compute_subnetwork.this["app"].id
  }

  service_account {
    email = google_service_account.workload.email
    # Access is governed by IAM roles on the service account.
    scopes = ["cloud-platform"]
  }

  shielded_instance_config {
    enable_secure_boot          = true
    enable_vtpm                 = true
    enable_integrity_monitoring = true
  }

  metadata = {
    enable-oslogin = "TRUE"
  }
  metadata_startup_script = <<-EOT
    #!/bin/bash
    apt-get update
    apt-get install -y nginx
    echo "Hello from $(hostname)" > /var/www/html/index.html
    systemctl enable --now nginx
  EOT

  lifecycle {
    # The data disk is attached by google_compute_attached_disk.
    ignore_changes = [attached_disk]
  }
}
