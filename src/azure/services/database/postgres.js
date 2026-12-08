'use strict';

S({
  id: 'postgres', name: 'PostgreSQL Flexible Server', cat: 'database', diff: 'Intermediate', file: 'postgresql',
  res: ['azurerm_postgresql_flexible_server', 'azurerm_postgresql_flexible_server_database', 'azurerm_postgresql_flexible_server_active_directory_administrator', 'azurerm_postgresql_flexible_server_firewall_rule'],
  deps: ['resource_group'], kw: 'postgresql postgres flexible server database open source entra ha zone redundant',
  azdoc: MS + 'postgresql/flexible-server/overview',
  suggest: c => c.network === 'Private (VNet integration)' ? ['vnet', 'subnet', 'private_dns'] : [],
  desc: 'PostgreSQL Flexible Server with Entra-only authentication, private VNet integration, configurable backups and zone-redundant HA.',
  use: 'Managed open-source relational database for applications.',
  fields: [
    { k: 'version', l: 'PostgreSQL version', t: 'select', o: ['17', '16', '15'], d: '16' },
    { k: 'sku', l: 'Compute SKU', t: 'select', o: ['B_Standard_B1ms', 'B_Standard_B2s', 'GP_Standard_D2ds_v5', 'GP_Standard_D4ds_v5', 'MO_Standard_E2ds_v5'], d: 'GP_Standard_D2ds_v5' },
    { k: 'storage', l: 'Storage (MB)', t: 'select', o: ['32768', '65536', '131072', '262144'], d: '32768' },
    { k: 'network', l: 'Networking', t: 'select', o: ['Private (VNet integration)', 'Public (firewall rules)'], d: 'Private (VNet integration)' },
    { k: 'ha', l: 'Zone-redundant high availability', t: 'bool', d: false },
    { k: 'backup_days', l: 'Backup retention (days)', t: 'number', d: 14 },
    { k: 'geo_backup', l: 'Geo-redundant backups', t: 'bool', d: false, h: 'Set at creation only.' },
    { k: 'admin_name', l: 'Entra admin principal name', t: 'text', d: 'pg-admins' },
    { k: 'admin_type', l: 'Entra admin principal type', t: 'select', o: ['Group', 'User', 'ServicePrincipal'], d: 'Group' },
  ],
  assume: ['Password authentication is disabled: only Microsoft Entra ID logins work.', 'The private DNS zone ends in .private.postgres.database.azure.com, as Azure requires for VNet-integrated servers.'],
  gen(c, x) {
    const priv = c.network === 'Private (VNet integration)';
    const cl = x.client();
    x.v('pg_sku_name', 'string', 'PostgreSQL compute SKU', c.sku);
    x.v('pg_backup_retention_days', 'number', 'Backup retention, 7-35 days', +c.backup_days, { condition: 'var.pg_backup_retention_days >= 7 && var.pg_backup_retention_days <= 35', error: 'Use 7 to 35 days.' });
    x.v('pg_entra_admin_name', 'string', 'Display name of the Entra administrator', c.admin_name);
    x.v('pg_entra_admin_object_id', 'string', 'Object ID of the Entra administrator; null uses the identity running Terraform', null);
    const parts = [R('resource "azurerm_postgresql_flexible_server" "main"', [
      'name = ' + x.uname('psql', 63), ...x.rgArgs('database'), `version = "${c.version}"`, 'sku_name = var.pg_sku_name', `storage_mb = ${+c.storage}`, 'auto_grow_enabled = true', 'zone = "1"', '',
      'backup_retention_days = var.pg_backup_retention_days', `geo_redundant_backup_enabled = ${!!c.geo_backup}`, '',
      priv ? 'delegated_subnet_id = ' + x.subnetId('postgres') : null, priv ? 'private_dns_zone_id = ' + x.dnsZoneId('postgres', 'PostgreSQL') : null, `public_network_access_enabled = ${!priv}`, '',
      '# Microsoft Entra ID only: no administrator_login or password.', B('authentication', ['active_directory_auth_enabled = true', 'password_auth_enabled = false', `tenant_id = ${cl}.tenant_id`]), '',
      c.ha ? B('high_availability', ['mode = "ZoneRedundant"', 'standby_availability_zone = "2"']) : null, c.ha ? '' : null,
      B('maintenance_window', ['day_of_week = 0', 'start_hour = 2', 'start_minute = 0']), '', x.tags, '',
      '# After a failover Azure swaps the zones; ignoring them stops Terraform from failing back.', B('lifecycle', ['ignore_changes = [zone, high_availability[0].standby_availability_zone]']),
      priv && x.has('private_dns') ? '' : null, priv && x.has('private_dns') ? '# The zone must be linked to the VNet before the server is created.' : null, priv && x.has('private_dns') ? 'depends_on = [azurerm_private_dns_zone_virtual_network_link.spoke]' : null,
    ])];
    parts.push(R('resource "azurerm_postgresql_flexible_server_active_directory_administrator" "main"', ['server_name = azurerm_postgresql_flexible_server.main.name', 'resource_group_name = ' + x.rg('database').name, `tenant_id = ${cl}.tenant_id`, `object_id = coalesce(var.pg_entra_admin_object_id, ${cl}.object_id)`, 'principal_name = var.pg_entra_admin_name', `principal_type = "${c.admin_type}"`]));
    parts.push(R('resource "azurerm_postgresql_flexible_server_database" "app"', ['name = "appdb"', 'server_id = azurerm_postgresql_flexible_server.main.id', 'charset = "UTF8"', 'collation = "en_US.utf8"']));
    if (!priv) {
      x.v('pg_allowed_ip_ranges', 'map(object({ start = string, end = string }))', 'Client IP ranges allowed through the PostgreSQL firewall', {});
      parts.push(R('resource "azurerm_postgresql_flexible_server_firewall_rule" "clients"', ['for_each = var.pg_allowed_ip_ranges', '', 'name = each.key', 'server_id = azurerm_postgresql_flexible_server.main.id', 'start_ip_address = each.value.start', 'end_ip_address = each.value.end']));
    }
    x.o('pg_server_fqdn', 'azurerm_postgresql_flexible_server.main.fqdn', 'FQDN of the PostgreSQL server');
    return parts.join('\n\n');
  },
});
