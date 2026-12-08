'use strict';

S({
  id: 'backup_vault', name: 'Backup Vault', cat: 'backup', diff: 'Intermediate', file: 'backup_vault',
  res: ['google_backup_dr_backup_vault'], apis: ['backupdr.googleapis.com'],
  gcpdoc: GCP + 'backup-disaster-recovery/docs/concepts/backup-vault',
  kw: 'backup vault immutable retention ransomware',
  desc: 'A Backup and DR backup vault: immutable, indelible backup storage with a minimum enforced retention.',
  use: 'Ransomware-resistant backups that nobody (not even an owner) can delete early.',
  guide: ['The enforced retention applies to every backup in the vault; it can be raised but not lowered while backups exist.'],
  fields: [{ k: 'days', l: 'Minimum enforced retention (days)', t: 'number', d: 7 }],
  gen(c, x) {
    x.v('backup_min_retention_days', 'number', 'Days every backup in the vault is locked against deletion', +c.days, { condition: 'var.backup_min_retention_days >= 1', error: 'At least one day.' });
    x.o('backup_vault', 'google_backup_dr_backup_vault.main.name', 'Backup vault');
    return R('resource "google_backup_dr_backup_vault" "main"', [
      'backup_vault_id = ' + x.n('vault'), x.p, 'location = var.region', '',
      'backup_minimum_enforced_retention_duration = "${var.backup_min_retention_days * 86400}s"', '',
      '# Refuse to delete the vault while it holds backups.', 'force_delete = false',
    ]);
  },
});
