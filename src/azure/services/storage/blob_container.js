'use strict';

S({
  id: 'blob_container', name: 'Blob Containers', cat: 'storage', diff: 'Beginner', file: 'blob',
  res: ['azurerm_storage_container'], deps: ['storage_account'], kw: 'blob container object storage private',
  azdoc: MS + 'storage/blobs/storage-blobs-introduction',
  desc: 'Private blob containers, created with for_each through Azure Resource Manager.',
  use: 'Organise objects such as uploads, logs and exports, each with its own access control.',
  fields: [{ k: 'names', l: 'Container names', t: 'list', d: 'data, uploads, exports' }],
  gen(c, x) {
    x.v('storage_containers', 'set(string)', 'Blob container names (3-63 lowercase letters, digits and hyphens)', csv(c.names), { condition: 'alltrue([for n in var.storage_containers : can(regex("^[a-z0-9][a-z0-9-]{2,62}$", n))])', error: 'Container names are 3-63 lowercase letters, digits and hyphens.' });
    x.o('storage_container_ids', '{ for k, c in azurerm_storage_container.this : k => c.id }', 'IDs of the blob containers');
    return R('resource "azurerm_storage_container" "this"', ['for_each = var.storage_containers', '', 'name = each.value', `storage_account_id = ${stAccount(x)}`, 'container_access_type = "private"']);
  },
});
