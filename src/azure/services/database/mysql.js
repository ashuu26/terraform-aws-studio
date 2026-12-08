'use strict';

S({
  id: 'mysql', name: 'MySQL Flexible Server', cat: 'database', diff: 'Intermediate', file: 'mysql',
  res: ['azurerm_mysql_flexible_server', 'azurerm_mysql_flexible_database'], deps: ['resource_group'],
  kw: 'mysql flexible server database open source write-only password ephemeral',
  azdoc: MS + 'mysql/flexible-server/overview',
  suggest: c => c.network === 'Private (VNet integration)' ? ['vnet', 'subnet', 'private_dns'] : [],
  desc: 'MySQL Flexible Server with private VNet integration, backups and HA. The admin password is write-only: never in code or state.',
  use: 'Managed MySQL for applications such as WordPress or Laravel.',
  fields: [
    { k: 'sku', l: 'Compute SKU', t: 'select', o: ['B_Standard_B1ms', 'B_Standard_B2s', 'GP_Standard_D2ds_v4', 'GP_Standard_D4ds_v4'], d: 'GP_Standard_D2ds_v4' },
    { k: 'storage', l: 'Storage (GB)', t: 'number', d: 32 },
    { k: 'network', l: 'Networking', t: 'select', o: ['Private (VNet integration)', 'Public (firewall rules)'], d: 'Private (VNet integration)' },
    { k: 'ha', l: 'Zone-redundant high availability', t: 'bool', d: false },
    { k: 'backup_days', l: 'Backup retention (days)', t: 'number', d: 14 },
  ],
  assume: ['administrator_password_wo is a write-only argument (Terraform 1.11+): the value comes from an ephemeral variable and is never stored in state. Bump mysql_admin_password_version to rotate it.'],
  guide: ['Add a Microsoft Entra administrator after creation so applications can use tokens instead of the password.'],
  gen(c, x) {
    const priv = c.network === 'Private (VNet integration)';
    x.v('mysql_admin_login', 'string', 'MySQL administrator login', 'mysqladmin');
    x.v('mysql_admin_password', 'string', 'MySQL administrator password. Ephemeral and write-only: set TF_VAR_mysql_admin_password at plan and apply time.', undefined, { condition: 'length(var.mysql_admin_password) >= 12', error: 'Use at least 12 characters.' }, { sensitive: true, ephemeral: true });
    x.v('mysql_admin_password_version', 'number', 'Increment to rotate the write-only administrator password', 1);
    x.v('mysql_backup_retention_days', 'number', 'Backup retention, 1-35 days', +c.backup_days);
    x.o('mysql_server_fqdn', 'azurerm_mysql_flexible_server.main.fqdn', 'FQDN of the MySQL server');
    return [
      R('resource "azurerm_mysql_flexible_server" "main"', [
        'name = ' + x.uname('mysql', 63), ...x.rgArgs('database'), 'version = "8.0.21"', `sku_name = "${c.sku}"`, 'zone = "1"', '',
        'administrator_login = var.mysql_admin_login', '# Write-only: sent to Azure, never saved in the plan or state.', 'administrator_password_wo = var.mysql_admin_password', 'administrator_password_wo_version = var.mysql_admin_password_version', '',
        'backup_retention_days = var.mysql_backup_retention_days', 'geo_redundant_backup_enabled = false', '',
        priv ? 'delegated_subnet_id = ' + x.subnetId('mysql') : null, priv ? 'private_dns_zone_id = ' + x.dnsZoneId('mysql', 'MySQL') : null, `public_network_access = "${priv ? 'Disabled' : 'Enabled'}"`, '',
        B('storage', [`size_gb = ${+c.storage}`, 'auto_grow_enabled = true', 'io_scaling_enabled = true']), '',
        c.ha ? B('high_availability', ['mode = "ZoneRedundant"', 'standby_availability_zone = "2"']) : null, c.ha ? '' : null, x.tags, '',
        B('lifecycle', ['ignore_changes = [zone, high_availability[0].standby_availability_zone]']),
        priv && x.has('private_dns') ? 'depends_on = [azurerm_private_dns_zone_virtual_network_link.spoke]' : null,
      ]),
      R('resource "azurerm_mysql_flexible_database" "app"', ['name = "appdb"', 'resource_group_name = ' + x.rg('database').name, 'server_name = azurerm_mysql_flexible_server.main.name', 'charset = "utf8mb4"', 'collation = "utf8mb4_unicode_ci"']),
    ].join('\n\n');
  },
});
