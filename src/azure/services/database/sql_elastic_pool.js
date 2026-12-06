'use strict';

S({
  id: 'sql_elastic_pool', name: 'SQL Elastic Pool', cat: 'database', diff: 'Advanced', file: 'sql_elastic_pool',
  res: ['azurerm_mssql_elasticpool'], deps: ['sql_server', 'sql_database'], kw: 'elastic pool shared resources multi tenant saas',
  azdoc: MS + 'azure-sql/database/elastic-pool-overview',
  desc: 'Shared compute for many databases with unpredictable, staggered usage.',
  use: 'SaaS apps with a database per tenant.',
  fields: [{ k: 'size', l: 'Pool size', t: 'select', o: ['GeneralPurpose Gen5 2 vCores', 'GeneralPurpose Gen5 4 vCores', 'Standard 50 eDTU'], d: 'GeneralPurpose Gen5 2 vCores' }],
  gen(c, x) {
    const dtu = /eDTU/.test(c.size);
    const cap = dtu ? 50 : +c.size.match(/(\d+) vCores/)[1];
    const sku = dtu ? ['name = "StandardPool"', 'tier = "Standard"', 'capacity = 50'] : ['name = "GP_Gen5"', 'tier = "GeneralPurpose"', 'family = "Gen5"', `capacity = ${cap}`];
    const server = x.has('sql_server') ? 'azurerm_mssql_server.main.name' : x.v('sql_server_name', 'string', 'Name of an existing SQL server in the same resource group');
    x.o('sql_elastic_pool_id', 'azurerm_mssql_elasticpool.main.id', 'ID of the elastic pool');
    return R('resource "azurerm_mssql_elasticpool" "main"', ['name = ' + x.n('sqlep'), ...x.rgArgs('database'), `server_name = ${server}`, dtu ? 'max_size_gb = 50' : 'max_size_gb = 32', '',
      B('sku', sku), '', B('per_database_settings', ['min_capacity = 0', `max_capacity = ${cap}`]), '', x.tags]);
  },
});
