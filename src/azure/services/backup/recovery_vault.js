'use strict';

S({
  id: 'recovery_vault', name: 'Recovery Services Vault', cat: 'backup', diff: 'Intermediate', file: 'recovery_services_vault',
  res: ['azurerm_recovery_services_vault'], deps: ['resource_group'], kw: 'recovery services vault backup rsv immutability cross region restore',
  azdoc: MS + 'backup/backup-azure-recovery-services-vault-overview',
  suggest: () => ['vm_backup'],
  desc: 'The vault that stores VM and Azure Files recovery points, with storage redundancy, immutability and built-in job failure alerts.',
  use: 'Central, protected storage for backups of VMs and file shares.',
  fields: [
    { k: 'redundancy', l: 'Storage redundancy', t: 'select', o: ['GeoRedundant', 'ZoneRedundant', 'LocallyRedundant'], d: 'GeoRedundant', h: 'Set before the first item is protected; it cannot change afterwards.' },
    { k: 'crr', l: 'Cross Region Restore', t: 'bool', d: false, h: 'Restore in the paired region. Needs GeoRedundant.' },
    { k: 'immutability', l: 'Immutability', t: 'select', o: ['Disabled', 'Unlocked', 'Locked'], d: 'Unlocked', h: 'Locked is irreversible.' },
  ],
  assume: ['Soft delete is enabled by Azure by default (14 days). azurerm 5.x no longer exposes a soft-delete argument for this vault.'],
  guide: ['Enable multi-user authorization with a Resource Guard for production vaults.'],
  gen(c, x) {
    x.v('recovery_vault_storage_mode', 'string', 'GeoRedundant, ZoneRedundant or LocallyRedundant', c.redundancy);
    x.o('recovery_vault_id', 'azurerm_recovery_services_vault.main.id', 'ID of the Recovery Services vault');
    return R('resource "azurerm_recovery_services_vault" "main"', ['name = ' + x.n('rsv'), ...x.rgArgs('backup'), 'sku = "Standard"', 'storage_mode_type = var.recovery_vault_storage_mode', `cross_region_restore_enabled = ${!!c.crr}`, `immutability = "${c.immutability}"`, '',
      B('monitoring', ['alerts_for_all_job_failures_enabled = true', 'alerts_for_critical_operation_failures_enabled = true']), '', x.tags]);
  },
});
