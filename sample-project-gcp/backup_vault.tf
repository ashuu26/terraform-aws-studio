# Backup Vault
# A Backup and DR backup vault: immutable, indelible backup storage with a minimum enforced retention.
# Registry docs:
#   google_backup_dr_backup_vault: https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/backup_dr_backup_vault
# Google Cloud docs: https://cloud.google.com/backup-disaster-recovery/docs/concepts/backup-vault

resource "google_backup_dr_backup_vault" "main" {
  backup_vault_id = "${local.name_prefix}-vault"
  project         = local.project_id
  location        = var.region

  backup_minimum_enforced_retention_duration = "${var.backup_min_retention_days * 86400}s"

  # Refuse to delete the vault while it holds backups.
  force_delete = false
}
