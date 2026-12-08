'use strict';

S({
  id: 'storage_account', name: 'Storage Account', cat: 'storage', diff: 'Beginner', file: 'storage_account',
  res: ['azurerm_storage_account'], deps: ['resource_group'], kw: 'storage account blob general purpose v2 encryption versioning soft delete tls',
  azdoc: MS + 'storage/common/storage-account-overview',
  suggest: (c, has) => ['blob_container', ...(has('vnet') ? ['private_endpoint'] : [])],
  desc: 'A StorageV2 account: HTTPS only, TLS 1.2, no anonymous access, Entra ID by default, blob versioning, soft delete and point-in-time restore.',
  use: 'Durable object, file, queue and table storage for applications, backups and data.',
  fields: [
    { k: 'name', l: 'Name (blank = generated, globally unique)', t: 'text', d: '', h: '3-24 lowercase letters and digits.' },
    { k: 'kind', l: 'Account kind', t: 'select', o: ['StorageV2', 'BlockBlobStorage', 'FileStorage'], d: 'StorageV2', presets: { StorageV2: { tier: 'Standard' }, BlockBlobStorage: { tier: 'Premium', replication: 'LRS' }, FileStorage: { tier: 'Premium', replication: 'LRS' } } },
    { k: 'tier', l: 'Performance', t: 'select', o: ['Standard', 'Premium'], d: 'Standard' },
    { k: 'replication', l: 'Replication', t: 'select', o: ['LRS', 'ZRS', 'GRS', 'RAGRS', 'GZRS', 'RAGZRS'], d: 'ZRS' },
    { k: 'access_tier', l: 'Default access tier', t: 'select', o: ['Hot', 'Cool', 'Cold'], d: 'Hot', when: c => c.kind === 'StorageV2' },
    { k: 'public', l: 'Public network access', t: 'select', o: ['Enabled', 'Disabled'], d: 'Enabled', h: 'Disabled automatically when Private Endpoint is selected.' },
    { k: 'deny_default', l: 'Deny traffic by default (firewall)', t: 'bool', d: true, h: 'Only trusted Azure services and the network rules get through. Terraform still manages containers through Azure Resource Manager.' },
    { k: 'shared_key', l: 'Allow shared key (account key) access', t: 'bool', d: false, h: 'Off forces Microsoft Entra ID for data access.' },
    { k: 'versioning', l: 'Blob versioning', t: 'bool', d: true, when: c => c.kind !== 'FileStorage' },
    { k: 'soft_delete', l: 'Soft delete retention (days)', t: 'number', d: 14 },
    { k: 'pitr', l: 'Point-in-time restore for blobs', t: 'bool', d: true, when: c => c.kind === 'StorageV2' && c.versioning },
    { k: 'infra_enc', l: 'Infrastructure (double) encryption', t: 'bool', d: false, h: 'Set at creation only.' },
  ],
  assume: ['Data is encrypted at rest with Microsoft-managed keys. Customer-managed keys need a Key Vault and are not generated.', 'The generated name is st<project><env><6-char hash of the subscription> so it is stable and unique.'],
  guide: ['Keep shared key access off and grant Storage Blob Data roles to identities.', 'Turn off public network access and use private endpoints for production data.'],
  gen(c, x) {
    const pe = x.has('private_endpoint');
    const blob = c.kind !== 'FileStorage';
    x.flags.storageAad = true;
    x.v('storage_account_name', 'string', 'Storage account name; null builds a unique one from the project name', c.name || null, { condition: 'var.storage_account_name == null || can(regex("^[a-z0-9]{3,24}$", var.storage_account_name))', error: 'Storage account names are 3-24 lowercase letters and digits.' });
    x.v('storage_replication_type', 'string', 'Replication: LRS, ZRS, GRS, RAGRS, GZRS or RAGZRS', c.replication, { condition: 'contains(["LRS", "ZRS", "GRS", "RAGRS", "GZRS", "RAGZRS"], var.storage_replication_type)', error: 'Unknown replication type.' });
    x.v('storage_soft_delete_days', 'number', 'Days deleted blobs and containers are kept', +c.soft_delete, { condition: 'var.storage_soft_delete_days >= 1 && var.storage_soft_delete_days <= 365', error: 'Use 1 to 365 days.' });
    x.local('storage_account_name', 'coalesce(var.storage_account_name, substr("st${local.name_compact}${local.unique_suffix}", 0, 24))');
    x.flags.suffix = true; x.client();
    const pitr = blob && c.kind === 'StorageV2' && c.versioning && c.pitr;
    const net = !x.has('storage_network_rules') && (c.deny_default || pe);
    x.o('storage_account_id', 'azurerm_storage_account.main.id', 'ID of the storage account');
    x.o('storage_account_name', 'azurerm_storage_account.main.name', 'Name of the storage account');
    x.o('storage_primary_blob_endpoint', 'azurerm_storage_account.main.primary_blob_endpoint', 'Primary blob endpoint');
    return R('resource "azurerm_storage_account" "main"', [
      'name = local.storage_account_name', ...x.rgArgs('storage'), `account_kind = "${c.kind}"`, `account_tier = "${c.tier}"`, 'account_replication_type = var.storage_replication_type', c.kind === 'StorageV2' ? `access_tier = "${c.access_tier}"` : null, '',
      'https_traffic_only_enabled = true', 'min_tls_version = "TLS1_2"', 'allow_nested_items_to_be_public = false', 'cross_tenant_replication_enabled = false',
      `shared_access_key_enabled = ${!!c.shared_key}`, 'default_to_oauth_authentication = true', `public_network_access = "${pe ? 'Disabled' : c.public}"`, c.infra_enc ? 'infrastructure_encryption_enabled = true' : null, '',
      blob ? B('blob_properties', [`versioning_enabled = ${!!c.versioning}`, `change_feed_enabled = ${pitr}`, '', B('delete_retention_policy', ['days = var.storage_soft_delete_days']), '', B('container_delete_retention_policy', ['days = var.storage_soft_delete_days']),
        pitr ? '' : null, pitr ? '# Point-in-time restore needs versioning, change feed and soft delete; its window must be shorter than soft delete.' : null, pitr ? B('restore_policy', ['days = var.storage_soft_delete_days - 1']) : null]) : null, blob ? '' : null,
      net ? B('network_rules', ['default_action = "Deny"', 'bypass = ["AzureServices"]']) : null, net ? '' : null,
      B('identity', ['type = "SystemAssigned"']), '', x.tags,
    ]);
  },
});
