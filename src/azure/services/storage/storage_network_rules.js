'use strict';

S({
  id: 'storage_network_rules', name: 'Storage Network Rules', cat: 'storage', diff: 'Intermediate', file: 'storage_network_rules',
  res: ['azurerm_storage_account_network_rules'], deps: ['storage_account', 'subnet'], kw: 'storage firewall network rules service endpoint ip allow',
  azdoc: MS + 'storage/common/storage-network-security',
  desc: 'The storage firewall as its own resource: deny by default, allow the app subnet (service endpoint) and listed IPs.',
  use: 'Restrict the account to your VNet and office IPs when private endpoints are not an option.',
  fields: [{ k: 'ips', l: 'Allowed public IPs or ranges', t: 'list', d: '', h: 'IPv4 addresses or CIDRs, without /31 or /32.' }],
  assume: ['The app subnet gets a Microsoft.Storage service endpoint so it can be allowed by subnet ID.', 'When this resource exists, the storage account omits its inline network_rules block (both would fight).'],
  gen(c, x) {
    x.v('storage_allowed_ips', 'list(string)', 'Public IPs or CIDR ranges allowed through the storage firewall', csv(c.ips));
    x.o('storage_network_rules_id', 'azurerm_storage_account_network_rules.main.id', 'ID of the storage network rules');
    return R('resource "azurerm_storage_account_network_rules" "main"', [`storage_account_id = ${stAccount(x)}`, 'default_action = "Deny"', 'bypass = ["AzureServices", "Logging", "Metrics"]', 'ip_rules = var.storage_allowed_ips', `virtual_network_subnet_ids = [${x.subnetId('app')}]`]);
  },
});
