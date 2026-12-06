'use strict';

S({
  id: 'storage_lifecycle', name: 'Lifecycle Management', cat: 'storage', diff: 'Intermediate', file: 'lifecycle',
  res: ['azurerm_storage_management_policy'], deps: ['storage_account'], kw: 'lifecycle tiering cool archive cold delete retention cost',
  azdoc: MS + 'storage/blobs/lifecycle-management-overview',
  desc: 'Rules that move blobs to cooler tiers and delete old blobs, snapshots and versions.',
  use: 'Cut storage cost automatically as data ages.',
  fields: [
    { k: 'prefix', l: 'Blob prefix filter (blank = all)', t: 'text', d: '' },
    { k: 'cool', l: 'Move to Cool after (days, 0 = off)', t: 'number', d: 30 },
    { k: 'archive', l: 'Move to Archive after (days, 0 = off)', t: 'number', d: 0, h: 'Archive is not available with ZRS, GZRS or RA-GZRS replication.' },
    { k: 'delete', l: 'Delete after (days, 0 = off)', t: 'number', d: 730 },
    { k: 'versions', l: 'Delete old versions after (days)', t: 'number', d: 90 },
  ],
  gen(c, x) {
    x.o('storage_management_policy_id', 'azurerm_storage_management_policy.main.id', 'ID of the lifecycle management policy');
    const base = [];
    if (+c.cool) base.push(`tier_to_cool_after_days_since_modification_greater_than = ${+c.cool}`);
    if (+c.archive) base.push(`tier_to_archive_after_days_since_modification_greater_than = ${+c.archive}`);
    if (+c.delete) base.push(`delete_after_days_since_modification_greater_than = ${+c.delete}`);
    return R('resource "azurerm_storage_management_policy" "main"', [`storage_account_id = ${stAccount(x)}`, '',
      B('rule', ['name = "age-based-tiering"', 'enabled = true', '', B('filters', ['blob_types = ["blockBlob"]', c.prefix ? `prefix_match = [${hq(c.prefix)}]` : null]), '',
        B('actions', [base.length ? B('base_blob', base) : null, base.length ? '' : null, B('snapshot', [`delete_after_days_since_creation_greater_than = ${+c.versions}`]), '', B('version', [`delete_after_days_since_creation = ${+c.versions}`])])])]);
  },
});
