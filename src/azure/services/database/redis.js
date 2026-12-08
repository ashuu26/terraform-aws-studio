'use strict';

S({
  id: 'redis', name: 'Azure Managed Redis', cat: 'database', diff: 'Intermediate', file: 'redis',
  res: ['azurerm_managed_redis'], deps: ['resource_group'], kw: 'redis cache in-memory session managed redis',
  azdoc: MS + 'redis/overview',
  suggest: (c, has) => has('vnet') ? ['private_endpoint'] : [],
  desc: 'Azure Managed Redis (the successor to Azure Cache for Redis) with Entra ID auth, TLS-only and high availability.',
  use: 'Caching, session state and fast counters in front of a database.',
  fields: [
    { k: 'sku', l: 'SKU', t: 'select', o: ['Balanced_B0', 'Balanced_B1', 'Balanced_B3', 'MemoryOptimized_M10', 'ComputeOptimized_X3'], d: 'Balanced_B1' },
    { k: 'ha', l: 'High availability', t: 'bool', d: true },
  ],
  assume: ['Access keys are disabled; clients authenticate with Microsoft Entra ID.', 'azurerm_redis_cache (Basic, Standard, Premium) is still in the provider, but Microsoft recommends Azure Managed Redis for new deployments.'],
  gen(c, x) {
    const pe = x.has('private_endpoint');
    x.o('redis_hostname', 'azurerm_managed_redis.main.hostname', 'Host name of the Redis instance');
    return R('resource "azurerm_managed_redis" "main"', ['name = ' + x.uname('redis', 60), ...x.rgArgs('database'), `sku_name = "${c.sku}"`, `high_availability_enabled = ${!!c.ha}`, `public_network_access = "${pe ? 'Disabled' : 'Enabled'}"`, '',
      B('default_database', ['access_keys_authentication_enabled = false', 'client_protocol = "Encrypted"', 'clustering_policy = "OSSCluster"', 'eviction_policy = "VolatileLRU"']), '', x.tags]);
  },
});
