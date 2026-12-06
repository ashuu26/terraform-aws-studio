# VM Backup Plan
# A daily backup plan for Compute Engine VMs into the backup vault, associated with every VM in this configuration.
# Registry docs:
#   google_backup_dr_backup_plan: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/backup_dr_backup_plan
#   google_backup_dr_backup_plan_association: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/backup_dr_backup_plan_association
# Google Cloud docs: https://cloud.google.com/backup-disaster-recovery/docs/backup/backup-plans

resource "google_backup_dr_backup_plan" "vm" {
  backup_plan_id = "${local.name_prefix}-vm-plan"
  project        = local.project_id
  location       = var.region
  resource_type  = "compute.googleapis.com/Instance"
  backup_vault   = google_backup_dr_backup_vault.main.id

  backup_rules {
    rule_id               = "daily"
    backup_retention_days = 14

    standard_schedule {
      recurrence_type = "DAILY"
      time_zone       = "UTC"

      backup_window {
        start_hour_of_day = 2
        end_hour_of_day   = 8
      }
    }
  }
}

resource "google_backup_dr_backup_plan_association" "vm" {
  for_each = google_compute_instance.vm

  backup_plan_association_id = "${local.name_prefix}-${each.key}"
  project                    = local.project_id
  location                   = var.region
  resource_type              = "compute.googleapis.com/Instance"
  resource                   = each.value.id
  backup_plan                = google_backup_dr_backup_plan.vm.name
}
