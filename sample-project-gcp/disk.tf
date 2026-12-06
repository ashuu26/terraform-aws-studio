# Persistent Disk
# A zonal data disk attached to the first VM, kept separate from the boot disk so it survives VM replacement.
# Registry docs:
#   google_compute_disk: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_disk
#   google_compute_attached_disk: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_attached_disk
# Google Cloud docs: https://cloud.google.com/compute/docs/disks

resource "google_compute_disk" "data" {
  name    = "${local.name_prefix}-data"
  project = local.project_id
  zone    = google_compute_instance.vm["vm-1"].zone
  type    = "pd-balanced"
  size    = var.data_disk_gb
}

resource "google_compute_attached_disk" "data" {
  disk        = google_compute_disk.data.id
  instance    = google_compute_instance.vm["vm-1"].id
  device_name = "data"
}
