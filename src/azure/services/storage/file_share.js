'use strict';

S({
  id: 'file_share', name: 'File Share', cat: 'storage', diff: 'Beginner', file: 'file_share',
  res: ['azurerm_storage_share'], deps: ['storage_account'], kw: 'azure files smb nfs file share lift and shift',
  azdoc: MS + 'storage/files/storage-files-introduction',
  suggest: () => ['file_share_backup'],
  desc: 'An SMB Azure Files share with a quota and access tier.',
  use: 'Shared file storage for lift-and-shift apps and VMs.',
  fields: [
    { k: 'name', l: 'Share name', t: 'text', d: 'shared' },
    { k: 'quota', l: 'Quota (GB)', t: 'number', d: 100 },
    { k: 'tier', l: 'Access tier', t: 'select', o: ['TransactionOptimized', 'Hot', 'Cool'], d: 'TransactionOptimized' },
  ],
  gen(c, x) {
    x.v('file_share_name', 'string', 'Name of the file share', c.name);
    x.v('file_share_quota_gb', 'number', 'Maximum size of the share in GB', +c.quota);
    x.o('file_share_id', 'azurerm_storage_share.main.id', 'ID of the file share');
    return R('resource "azurerm_storage_share" "main"', ['name = var.file_share_name', `storage_account_id = ${stAccount(x)}`, 'quota = var.file_share_quota_gb', `access_tier = "${c.tier}"`, 'enabled_protocol = "SMB"']);
  },
});
