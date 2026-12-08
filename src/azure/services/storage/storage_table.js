'use strict';

S({
  id: 'storage_table', name: 'Storage Table', cat: 'storage', diff: 'Beginner', file: 'table',
  res: ['azurerm_storage_table'], deps: ['storage_account'], kw: 'table nosql key value entity',
  azdoc: MS + 'storage/tables/table-storage-overview',
  desc: 'Schemaless key-value tables in the storage account.',
  use: 'Cheap storage for structured, non-relational data such as device state.',
  fields: [{ k: 'names', l: 'Table names', t: 'list', d: 'devices' }],
  gen(c, x) {
    x.v('storage_tables', 'set(string)', 'Table names (letters and digits, starting with a letter)', csv(c.names));
    x.o('storage_table_ids', '{ for k, t in azurerm_storage_table.this : k => t.id }', 'IDs of the storage tables');
    return R('resource "azurerm_storage_table" "this"', ['for_each = var.storage_tables', '', 'name = each.value', `storage_account_id = ${stAccount(x)}`]);
  },
});
