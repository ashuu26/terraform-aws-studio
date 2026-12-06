'use strict';

S({
  id: 'file_share_backup', name: 'Azure Files Backup', cat: 'backup', diff: 'Intermediate', file: 'backup_file_share',
  res: ['azurerm_backup_container_storage_account', 'azurerm_backup_policy_file_share', 'azurerm_backup_protected_file_share'], deps: ['recovery_vault', 'file_share'],
  kw: 'azure files backup file share snapshot policy',
  azdoc: MS + 'backup/azure-file-share-backup-overview',
  desc: 'Registers the storage account with the vault and protects the file share with a daily snapshot policy.',
  use: 'Recover files or a whole share after accidental deletion.',
  fields: [{ k: 'daily', l: 'Keep daily (days)', t: 'number', d: 30 }, { k: 'weekly', l: 'Keep weekly (weeks, 0 = off)', t: 'number', d: 12 }],
  gen(c, x) {
    const st = x.has('storage_account') ? 'azurerm_storage_account.main.id' : x.v('storage_account_id', 'string', 'ID of the storage account that holds the share');
    const share = x.has('file_share') ? 'azurerm_storage_share.main.name' : x.v('file_share_name', 'string', 'Name of the file share to protect');
    x.o('protected_file_share_id', 'azurerm_backup_protected_file_share.main.id', 'ID of the protected file share');
    return [
      R('resource "azurerm_backup_container_storage_account" "main"', ['resource_group_name = ' + rsvRg(x), 'recovery_vault_name = ' + rsvName(x), `storage_account_id = ${st}`]),
      R('resource "azurerm_backup_policy_file_share" "main"', ['name = ' + x.n('bkpol-files'), 'resource_group_name = ' + rsvRg(x), 'recovery_vault_name = ' + rsvName(x), 'timezone = "UTC"', '',
        B('backup', ['frequency = "Daily"', 'time = "23:00"']), '', B('retention_daily', [`count = ${+c.daily}`]), +c.weekly ? '' : null, +c.weekly ? B('retention_weekly', [`count = ${+c.weekly}`, 'weekdays = ["Sunday"]']) : null]),
      R('resource "azurerm_backup_protected_file_share" "main"', ['resource_group_name = ' + rsvRg(x), 'recovery_vault_name = ' + rsvName(x), `source_storage_account_id = ${st}`, `source_file_share_name = ${share}`, 'backup_policy_id = azurerm_backup_policy_file_share.main.id', '', '# The storage account must be registered with the vault first; no attribute links them.', 'depends_on = [azurerm_backup_container_storage_account.main]']),
    ].join('\n\n');
  },
});
