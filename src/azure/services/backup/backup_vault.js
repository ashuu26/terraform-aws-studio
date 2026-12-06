'use strict';

S({
  id: 'backup_vault', name: 'Backup Vault (Blob)', cat: 'backup', diff: 'Intermediate', file: 'backup_vault',
  res: ['azurerm_data_protection_backup_vault', 'azurerm_role_assignment', 'azurerm_data_protection_backup_policy_blob_storage', 'azurerm_data_protection_backup_instance_blob_storage'],
  deps: ['resource_group'], kw: 'backup vault data protection blob operational backup soft delete immutability',
  azdoc: MS + 'backup/backup-vault-overview',
  suggest: () => ['storage_account'],
  desc: 'A Backup vault (Data Protection) with soft delete and immutability; with Storage selected, operational backup for its blobs.',
  use: 'Protect blobs (and disks, PostgreSQL, AKS) with policies managed outside the storage account.',
  fields: [
    { k: 'redundancy', l: 'Redundancy', t: 'select', o: ['LocallyRedundant', 'ZoneRedundant', 'GeoRedundant'], d: 'LocallyRedundant' },
    { k: 'soft_delete', l: 'Soft delete', t: 'select', o: ['On', 'AlwaysOn', 'Off'], d: 'On', h: 'AlwaysOn cannot be turned off later.' },
    { k: 'immutability', l: 'Immutability', t: 'select', o: ['Disabled', 'Unlocked', 'Locked'], d: 'Disabled' },
    { k: 'crr', l: 'Cross Region Restore', t: 'bool', d: false },
    { k: 'retention', l: 'Blob operational retention (days)', t: 'number', d: 30 },
  ],
  gen(c, x) {
    const parts = [R('resource "azurerm_data_protection_backup_vault" "main"', ['name = ' + x.n('bvault'), ...x.rgArgs('backup'), 'datastore_type = "VaultStore"', `redundancy = "${c.redundancy}"`, `soft_delete = "${c.soft_delete}"`, 'retention_duration_in_days = 14', `immutability = "${c.immutability}"`, c.redundancy === 'GeoRedundant' ? `cross_region_restore_enabled = ${!!c.crr}` : null, '', B('identity', ['type = "SystemAssigned"']), '', x.tags])];
    if (x.has('storage_account')) {
      parts.push('# The vault identity needs this role on the storage account to manage operational backup.',
        R('resource "azurerm_role_assignment" "backup_vault_storage"', ['scope = azurerm_storage_account.main.id', 'role_definition_name = "Storage Account Backup Contributor"', 'principal_id = azurerm_data_protection_backup_vault.main.identity[0].principal_id', 'principal_type = "ServicePrincipal"']),
        R('resource "azurerm_data_protection_backup_policy_blob_storage" "main"', ['name = ' + x.n('bkpol-blob'), 'vault_id = azurerm_data_protection_backup_vault.main.id', `operational_default_retention_duration = "P${+c.retention}D"`]),
        R('resource "azurerm_data_protection_backup_instance_blob_storage" "main"', ['name = ' + x.n('bkinst-blob'), 'vault_id = azurerm_data_protection_backup_vault.main.id', 'location = ' + x.rg('backup').loc, 'storage_account_id = azurerm_storage_account.main.id', 'backup_policy_id = azurerm_data_protection_backup_policy_blob_storage.main.id', '', 'depends_on = [azurerm_role_assignment.backup_vault_storage]']));
    } else x.note('Select Storage Account to add blob operational backup to this vault.');
    x.o('backup_vault_id', 'azurerm_data_protection_backup_vault.main.id', 'ID of the Backup vault');
    return parts.join('\n\n');
  },
});
