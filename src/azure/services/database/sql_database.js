'use strict';

S({
  id: 'sql_database', name: 'Azure SQL Database', cat: 'database', diff: 'Intermediate', file: 'sql_database',
  res: ['azurerm_mssql_database'], deps: ['sql_server'], kw: 'sql database serverless vcore dtu backup retention ltr',
  azdoc: MS + 'azure-sql/database/sql-database-paas-overview',
  suggest: (c, has) => has('vnet') ? ['private_endpoint', 'private_dns', 'diagnostics'] : ['diagnostics'],
  desc: 'A database on the server: serverless or provisioned, with short-term PITR and long-term weekly, monthly and yearly backups.',
  use: 'A managed relational database for applications, with backups handled by Azure.',
  fields: [
    { k: 'name', l: 'Database name', t: 'text', d: 'appdb' },
    { k: 'sku', l: 'SKU', t: 'select', o: ['GP_S_Gen5_2', 'GP_Gen5_2', 'S0', 'Basic', 'HS_Gen5_2'], d: 'GP_S_Gen5_2', h: 'GP_S is General Purpose serverless: it auto-pauses when idle.' },
    { k: 'max_size', l: 'Max size (GB)', t: 'number', d: 32 },
    { k: 'backup_redundancy', l: 'Backup storage redundancy', t: 'select', o: ['Geo', 'Zone', 'Local'], d: 'Geo' },
    { k: 'pitr_days', l: 'Point-in-time restore (days)', t: 'number', d: 7 },
    { k: 'ltr', l: 'Long-term retention', t: 'bool', d: true },
  ],
  gen(c, x) {
    const pool = x.has('sql_elastic_pool');
    const serverless = !pool && /_S_/.test(c.sku);
    const server = x.has('sql_server') ? 'azurerm_mssql_server.main.id' : x.v('sql_server_id', 'string', 'ID of an existing SQL server');
    x.v('sql_database_name', 'string', 'Name of the database', c.name);
    if (!pool) x.v('sql_database_sku', 'string', 'Database SKU', c.sku);
    x.o('sql_database_id', 'azurerm_mssql_database.main.id', 'ID of the SQL database');
    return R('resource "azurerm_mssql_database" "main"', [
      'name = var.sql_database_name', `server_id = ${server}`, pool ? 'elastic_pool_id = azurerm_mssql_elasticpool.main.id' : null, pool ? 'sku_name = "ElasticPool"' : 'sku_name = var.sql_database_sku',
      `max_size_gb = ${+c.max_size}`, 'collation = "SQL_Latin1_General_CP1_CI_AS"', `storage_account_type = "${c.backup_redundancy}"`, 'transparent_data_encryption_enabled = true',
      serverless ? 'auto_pause_delay_in_minutes = 60' : null, serverless ? 'min_capacity = 0.5' : null, '',
      B('short_term_retention_policy', [`retention_days = ${+c.pitr_days}`, 'backup_interval_in_hours = 12']), c.ltr ? '' : null,
      c.ltr ? B('long_term_retention_policy', ['weekly_retention = "P4W"', 'monthly_retention = "P12M"', 'yearly_retention = "P5Y"', 'week_of_year = 1']) : null, '', x.tags,
    ]);
  },
});
