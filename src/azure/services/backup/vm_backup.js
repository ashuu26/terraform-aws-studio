'use strict';

S({
  id: 'vm_backup', name: 'VM Backup', cat: 'backup', diff: 'Intermediate', file: 'backup_vm',
  res: ['azurerm_backup_policy_vm', 'azurerm_backup_protected_vm'], deps: ['recovery_vault', 'vm'], kw: 'vm backup policy retention daily weekly monthly protected item enhanced',
  azdoc: MS + 'backup/backup-azure-vms-introduction',
  desc: 'An Enhanced (V2) VM backup policy with daily, weekly, monthly and yearly retention, protecting every selected VM.',
  use: 'Recover a VM, a disk or individual files after deletion, corruption or ransomware.',
  fields: [
    { k: 'preset', l: 'Policy', t: 'select', o: Object.keys(VM_POLICIES), d: 'Daily-30Days', presets: Object.fromEntries(Object.entries(VM_POLICIES).map(([k, v]) => [k, { daily: v.daily, weekly: v.weekly, monthly: v.monthly, yearly: v.yearly }])) },
    { k: 'time', l: 'Backup time (UTC, HH:MM)', t: 'text', d: '23:00' },
    { k: 'daily', l: 'Keep daily (days)', t: 'number', d: 30 },
    { k: 'weekly', l: 'Keep weekly (weeks, 0 = off)', t: 'number', d: 12 },
    { k: 'monthly', l: 'Keep monthly (months, 0 = off)', t: 'number', d: 12 },
    { k: 'yearly', l: 'Keep yearly (years, 0 = off)', t: 'number', d: 0 },
    { k: 'instant', l: 'Instant restore snapshots (days)', t: 'number', d: 7 },
  ],
  assume: ['Enhanced (V2) policies are needed for Trusted Launch VMs, which this studio generates.', 'With the VM service unselected, VMs to protect come from var.backup_vm_ids.'],
  gen(c, x) {
    const p = VM_POLICIES[c.preset];
    const vm = x.vm();
    const daily = p.freq === 'Daily';
    const rows = [
      'name = ' + x.n('bkpol-vm', c.preset.toLowerCase()), 'resource_group_name = ' + rsvRg(x), 'recovery_vault_name = ' + rsvName(x), 'policy_type = "V2"', 'timezone = "UTC"', `instant_restore_retention_days = ${+c.instant}`, '',
      B('backup', [`frequency = "${p.freq}"`, `time = ${hq(c.time)}`, daily ? null : 'weekdays = ["Sunday"]']), '',
      daily && +c.daily ? B('retention_daily', [`count = ${+c.daily}`]) : null, daily && +c.daily ? '' : null,
      +c.weekly ? B('retention_weekly', [`count = ${+c.weekly}`, 'weekdays = ["Sunday"]']) : null, +c.weekly ? '' : null,
      +c.monthly ? B('retention_monthly', [`count = ${+c.monthly}`, 'weekdays = ["Sunday"]', 'weeks = ["First"]']) : null, +c.monthly ? '' : null,
      +c.yearly ? B('retention_yearly', [`count = ${+c.yearly}`, 'weekdays = ["Sunday"]', 'weeks = ["First"]', 'months = ["January"]']) : null,
    ];
    const targets = vm ? vm.ids : x.v('backup_vm_ids', 'map(string)', 'VM resource IDs to protect, keyed by a short name', {});
    x.o('vm_backup_policy_id', 'azurerm_backup_policy_vm.main.id', 'ID of the VM backup policy');
    return [
      R('resource "azurerm_backup_policy_vm" "main"', rows),
      R('resource "azurerm_backup_protected_vm" "this"', [`for_each = ${targets}`, '', 'resource_group_name = ' + rsvRg(x), 'recovery_vault_name = ' + rsvName(x), 'source_vm_id = each.value', 'backup_policy_id = azurerm_backup_policy_vm.main.id']),
    ].join('\n\n');
  },
});
