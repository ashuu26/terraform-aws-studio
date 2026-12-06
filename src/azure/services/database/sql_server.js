'use strict';

S({
  id: 'sql_server', name: 'Azure SQL Server', cat: 'database', diff: 'Intermediate', file: 'sql_server',
  res: ['azurerm_mssql_server', 'azurerm_mssql_firewall_rule', 'data.azurerm_client_config'], deps: ['resource_group'],
  kw: 'sql server mssql azure sql logical server entra authentication firewall tls',
  azdoc: MS + 'azure-sql/database/sql-database-paas-overview',
  suggest: (c, has) => ['sql_database', ...(has('vnet') ? ['private_endpoint'] : [])],
  desc: 'A logical SQL server with Microsoft Entra-only authentication (no SQL password), TLS 1.2 and a managed identity.',
  use: 'The host for Azure SQL databases and elastic pools.',
  fields: [
    { k: 'admin_login', l: 'Entra admin display name', t: 'text', d: 'sql-admins', h: 'The Entra group or user that administers the server.' },
    { k: 'allow_azure', l: 'Allow Azure services (0.0.0.0 rule)', t: 'bool', d: false, h: 'Lets any Azure service in any tenant try to connect. Prefer private endpoints.' },
    { k: 'ips', l: 'Allowed client IP ranges (name=start-end)', t: 'list', d: '' },
  ],
  assume: ['The Entra administrator defaults to the identity running Terraform (data.azurerm_client_config). Set sql_entra_admin_object_id to a group for real use.'],
  guide: ['Entra-only authentication removes SQL logins and passwords entirely.', 'Transparent Data Encryption is on by default with a service-managed key.'],
  gen(c, x) {
    const pe = x.has('private_endpoint');
    const cl = x.client();
    x.v('sql_entra_admin_login', 'string', 'Display name of the Entra administrator (group or user)', c.admin_login);
    x.v('sql_entra_admin_object_id', 'string', 'Object ID of the Entra administrator; null uses the identity running Terraform', null);
    const ranges = Object.fromEntries(Object.entries(kvList(c.ips)).map(([k, v]) => { const [a, b] = v.split('-').map(s => s.trim()); return [k, { start: a, end: b || a }]; }));
    const parts = [R('resource "azurerm_mssql_server" "main"', [
      'name = ' + x.uname('sql', 63), ...x.rgArgs('database'), 'version = "12.0"', 'minimum_tls_version = "1.2"', `public_network_access_enabled = ${!pe}`, '',
      '# Entra ID only: no administrator_login or password exists on this server.',
      B('azuread_administrator', ['login_username = var.sql_entra_admin_login', `object_id = coalesce(var.sql_entra_admin_object_id, ${cl}.object_id)`, `tenant_id = ${cl}.tenant_id`, 'azuread_authentication_only = true']), '',
      B('identity', ['type = "SystemAssigned"']), '', x.tags,
    ])];
    if (!pe && c.allow_azure) parts.push(R('resource "azurerm_mssql_firewall_rule" "azure_services"', ['name = "AllowAllWindowsAzureIps"', 'server_id = azurerm_mssql_server.main.id', 'start_ip_address = "0.0.0.0"', 'end_ip_address = "0.0.0.0"']));
    if (!pe) {
      x.v('sql_allowed_ip_ranges', 'map(object({ start = string, end = string }))', 'Client IP ranges allowed through the SQL firewall', ranges);
      parts.push(R('resource "azurerm_mssql_firewall_rule" "clients"', ['for_each = var.sql_allowed_ip_ranges', '', 'name = each.key', 'server_id = azurerm_mssql_server.main.id', 'start_ip_address = each.value.start', 'end_ip_address = each.value.end']));
    }
    x.o('sql_server_fqdn', 'azurerm_mssql_server.main.fully_qualified_domain_name', 'FQDN of the SQL server');
    return parts.join('\n\n');
  },
});
