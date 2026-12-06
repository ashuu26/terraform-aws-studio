'use strict';

S({
  id: 'cosmos', name: 'Azure Cosmos DB', cat: 'database', diff: 'Intermediate', file: 'cosmosdb',
  res: ['azurerm_cosmosdb_account', 'azurerm_cosmosdb_sql_database', 'azurerm_cosmosdb_sql_container', 'azurerm_cosmosdb_mongo_database', 'azurerm_cosmosdb_mongo_collection', 'azurerm_cosmosdb_sql_role_assignment'],
  deps: ['resource_group'], kw: 'cosmos db nosql document mongodb global distribution consistency serverless',
  azdoc: MS + 'cosmos-db/introduction',
  suggest: (c, has) => has('vnet') ? ['private_endpoint'] : [],
  desc: 'A Cosmos DB account (NoSQL or MongoDB API) with a database and container, chosen consistency, continuous backup and optional second region.',
  use: 'Globally distributed, low-latency NoSQL data for web, mobile and IoT apps.',
  fields: [
    { k: 'api', l: 'API', t: 'select', o: ['NoSQL', 'MongoDB'], d: 'NoSQL' },
    { k: 'consistency', l: 'Consistency level', t: 'select', o: ['Session', 'Strong', 'BoundedStaleness', 'ConsistentPrefix', 'Eventual'], d: 'Session' },
    { k: 'serverless', l: 'Serverless capacity', t: 'bool', d: false },
    { k: 'free_tier', l: 'Free tier (one per subscription)', t: 'bool', d: false },
    { k: 'secondary', l: 'Replicate to the paired region', t: 'bool', d: false },
    { k: 'backup', l: 'Backup', t: 'select', o: ['Continuous7Days', 'Continuous30Days', 'Periodic'], d: 'Continuous7Days' },
    { k: 'partition', l: 'Partition key path', t: 'text', d: '/tenantId' },
  ],
  assume: ['NoSQL accounts disable key-based auth (local_authentication_enabled = false); apps use Entra ID data-plane roles. MongoDB accounts keep keys because the Mongo wire protocol needs them.'],
  gen(c, x) {
    const mongo = c.api === 'MongoDB';
    const pe = x.has('private_endpoint');
    const pair = REGION_PAIR[x.g.region] || 'eastasia';
    const rg = x.rg('database');
    const bounded = c.consistency === 'BoundedStaleness';
    x.v('cosmos_autoscale_max_throughput', 'number', 'Autoscale maximum RU/s for the database (ignored when serverless)', 1000);
    const parts = [R('resource "azurerm_cosmosdb_account" "main"', [
      'name = ' + x.uname('cosmos', 44), ...x.rgArgs('database'), 'offer_type = "Standard"', `kind = "${mongo ? 'MongoDB' : 'GlobalDocumentDB'}"`, mongo ? 'mongo_server_version = "7.0"' : null, '',
      `free_tier_enabled = ${!!c.free_tier}`, `automatic_failover_enabled = ${!!c.secondary}`, `local_authentication_enabled = ${mongo}`, `public_network_access_enabled = ${!pe}`, 'minimal_tls_version = "Tls12"', '',
      B('consistency_policy', [`consistency_level = "${c.consistency}"`, bounded ? 'max_interval_in_seconds = 300' : null, bounded ? 'max_staleness_prefix = 100000' : null]), '',
      B('geo_location', ['location = ' + rg.loc, 'failover_priority = 0', 'zone_redundant = false']), c.secondary ? '' : null,
      c.secondary ? B('geo_location', [`location = "${pair}"`, 'failover_priority = 1']) : null, '',
      c.serverless ? B('capabilities', ['name = "EnableServerless"']) : null, c.serverless ? '' : null,
      mongo ? B('capabilities', ['name = "EnableMongo"']) : null, mongo ? '' : null,
      c.backup === 'Periodic' ? B('backup', ['type = "Periodic"', 'interval_in_minutes = 240', 'retention_in_hours = 8', 'storage_redundancy = "Geo"']) : B('backup', ['type = "Continuous"', `tier = "${c.backup}"`]), '', x.tags,
    ])];
    const thr = c.serverless ? null : B('autoscale_settings', ['max_throughput = var.cosmos_autoscale_max_throughput']);
    if (mongo) {
      parts.push(R('resource "azurerm_cosmosdb_mongo_database" "main"', ['name = "appdb"', 'resource_group_name = ' + rg.name, 'account_name = azurerm_cosmosdb_account.main.name', thr ? '' : null, thr]));
      parts.push(R('resource "azurerm_cosmosdb_mongo_collection" "items"', ['name = "items"', 'resource_group_name = ' + rg.name, 'account_name = azurerm_cosmosdb_account.main.name', 'database_name = azurerm_cosmosdb_mongo_database.main.name', `shard_key = ${hq(c.partition.replace(/^\//, ''))}`, '', B('index', ['keys = ["_id"]', 'unique = true'])]));
    } else {
      parts.push(R('resource "azurerm_cosmosdb_sql_database" "main"', ['name = "appdb"', 'resource_group_name = ' + rg.name, 'account_name = azurerm_cosmosdb_account.main.name', thr ? '' : null, thr]));
      parts.push(R('resource "azurerm_cosmosdb_sql_container" "items"', ['name = "items"', 'resource_group_name = ' + rg.name, 'account_name = azurerm_cosmosdb_account.main.name', 'database_name = azurerm_cosmosdb_sql_database.main.name', `partition_key_paths = [${hq(c.partition)}]`, 'partition_key_version = 2', '',
        B('indexing_policy', ['indexing_mode = "consistent"', '', B('included_path', ['path = "/*"'])])]));
      if (x.uai()) parts.push('# Data-plane access with Entra ID: the built-in "Cosmos DB Built-in Data Contributor" role.', R('resource "azurerm_cosmosdb_sql_role_assignment" "identity"', ['resource_group_name = ' + rg.name, 'account_name = azurerm_cosmosdb_account.main.name', 'role_definition_id = "${azurerm_cosmosdb_account.main.id}/sqlRoleDefinitions/00000000-0000-0000-0000-000000000002"', `principal_id = ${x.uai()}.principal_id`, 'scope = azurerm_cosmosdb_account.main.id']));
    }
    x.o('cosmos_endpoint', 'azurerm_cosmosdb_account.main.endpoint', 'Cosmos DB account endpoint');
    return parts.join('\n\n');
  },
});
