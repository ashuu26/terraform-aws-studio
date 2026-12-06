# Snapshot Schedule
# A daily disk snapshot schedule, attached to the VM boot disks and the data disk.
# Registry docs:
#   google_compute_resource_policy: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_resource_policy
#   google_compute_disk_resource_policy_attachment: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/compute_disk_resource_policy_attachment
# Google Cloud docs: https://cloud.google.com/compute/docs/disks/scheduled-snapshots

resource "google_compute_resource_policy" "snapshots" {
  name    = "${local.name_prefix}-daily-snapshots"
  project = local.project_id
  region  = var.region

  snapshot_schedule_policy {
    schedule {
      daily_schedule {
        days_in_cycle = 1
        start_time    = "04:00"
      }
    }

    retention_policy {
      max_retention_days    = 14
      on_source_disk_delete = "KEEP_AUTO_SNAPSHOTS"
    }

    snapshot_properties {
      storage_locations = [var.region]
      guest_flush       = false
    }
  }
}

resource "google_compute_disk_resource_policy_attachment" "boot" {
  # Boot disks are named after their VM.
  for_each = google_compute_instance.vm

  name    = google_compute_resource_policy.snapshots.name
  project = local.project_id
  disk    = each.value.name
  zone    = each.value.zone
}

resource "google_compute_disk_resource_policy_attachment" "data" {
  name    = google_compute_resource_policy.snapshots.name
  project = local.project_id
  disk    = google_compute_disk.data.name
  zone    = google_compute_disk.data.zone
}
