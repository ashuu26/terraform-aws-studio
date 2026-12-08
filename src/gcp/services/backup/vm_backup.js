'use strict';

S({
  id: 'vm_backup', name: 'VM Backup Plan', cat: 'backup', diff: 'Intermediate', file: 'vm_backup',
  res: ['google_backup_dr_backup_plan', 'google_backup_dr_backup_plan_association'], apis: ['backupdr.googleapis.com'],
  gcpdoc: GCP + 'backup-disaster-recovery/docs/backup/backup-plans',
  deps: ['backup_vault'], suggest: () => ['instance'], kw: 'backup plan vm compute daily schedule',
  desc: 'A daily backup plan for Compute Engine VMs into the backup vault, associated with every VM in this configuration.',
  use: 'Crash-consistent VM backups with central retention and restore.',
  fields: [
    { k: 'days', l: 'Keep backups (days)', t: 'number', d: 14 },
    { k: 'start', l: 'Backup window start (hour, UTC)', t: 'number', d: 2 },
  ],
  gen(c, x) {
    const out = [R('resource "google_backup_dr_backup_plan" "vm"', [
      'backup_plan_id = ' + x.n('vm-plan'), x.p, 'location = var.region', 'resource_type = "compute.googleapis.com/Instance"', 'backup_vault = ' + (x.has('backup_vault') ? 'google_backup_dr_backup_vault.main.id' : x.v('backup_vault_id', 'string', 'ID of an existing backup vault (the Backup Vault service is not selected)')), '',
      B('backup_rules', ['rule_id = "daily"', 'backup_retention_days = ' + (+c.days), '',
        B('standard_schedule', ['recurrence_type = "DAILY"', 'time_zone = "UTC"', '', B('backup_window', ['start_hour_of_day = ' + (+c.start), 'end_hour_of_day = ' + Math.min(24, +c.start + 6)])])]),
    ])];
    x.o('vm_backup_plan', 'google_backup_dr_backup_plan.vm.name', 'VM backup plan');
    if (x.has('instance')) out.push(R('resource "google_backup_dr_backup_plan_association" "vm"', ['for_each = google_compute_instance.vm', '', 'backup_plan_association_id = "${local.name_prefix}-${each.key}"', x.p, 'location = var.region', 'resource_type = "compute.googleapis.com/Instance"', 'resource = each.value.id', 'backup_plan = google_backup_dr_backup_plan.vm.name']));
    return out.join('\n\n');
  },
});
