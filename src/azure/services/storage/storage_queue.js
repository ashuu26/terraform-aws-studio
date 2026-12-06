'use strict';

S({
  id: 'storage_queue', name: 'Storage Queue', cat: 'storage', diff: 'Beginner', file: 'queue',
  res: ['azurerm_storage_queue'], deps: ['storage_account'], kw: 'queue messaging async decouple',
  azdoc: MS + 'storage/queues/storage-queues-introduction',
  desc: 'Simple, durable message queues in the storage account.',
  use: 'Decouple a web front end from background workers.',
  fields: [{ k: 'names', l: 'Queue names', t: 'list', d: 'orders, notifications' }],
  gen(c, x) {
    x.v('storage_queues', 'set(string)', 'Queue names', csv(c.names));
    x.o('storage_queue_ids', '{ for k, q in azurerm_storage_queue.this : k => q.id }', 'IDs of the storage queues');
    return R('resource "azurerm_storage_queue" "this"', ['for_each = var.storage_queues', '', 'name = each.value', `storage_account_id = ${stAccount(x)}`]);
  },
});
