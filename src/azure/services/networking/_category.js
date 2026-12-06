/* ==========================================================================
   services/networking — Networking generator. Subnets are one for_each map;
   special subnets (AzureFirewallSubnet, GatewaySubnet, delegated subnets)
   are added automatically for the services that need them.
   ========================================================================== */

'use strict';

const DELEGATIONS = {
  postgres: ['Microsoft.DBforPostgreSQL/flexibleServers', ['Microsoft.Network/virtualNetworks/subnets/join/action']],
  mysql: ['Microsoft.DBforMySQL/flexibleServers', ['Microsoft.Network/virtualNetworks/subnets/join/action']],
  appsvc: ['Microsoft.Web/serverFarms', ['Microsoft.Network/virtualNetworks/subnets/action']],
  func: ['Microsoft.App/environments', ['Microsoft.Network/virtualNetworks/subnets/join/action']],
  aca: ['Microsoft.App/environments', ['Microsoft.Network/virtualNetworks/subnets/join/action']],
  aci: ['Microsoft.ContainerInstance/containerGroups', ['Microsoft.Network/virtualNetworks/subnets/action']],
};

const HUB_KEYS = ['AzureFirewallSubnet', 'AzureBastionSubnet', 'GatewaySubnet'];

// Subnets that must not get an NSG, route table or NAT gateway from this generator.
const SPECIAL_KEYS = [...HUB_KEYS, 'appgw'];

// The subnets the Subnet service creates for the current selection: [{ key, cidr, delegation, min, field }].
function subnetPlan(c, has) {
  const hub = has('hub_spoke');
  const out = [
    { key: 'app', cidr: c.app }, { key: 'data', cidr: c.data }, { key: 'endpoints', cidr: c.endpoints },
  ];
  const add = (cond, key, field, extra) => { if (cond) out.push(Object.assign({ key, cidr: c[field], field }, extra || {})); };
  add(has('aks'), 'aks', 'aks');
  add(has('appgw'), 'appgw', 'appgw', { min: 26 });
  add(has('bastion') && !hub, 'AzureBastionSubnet', 'bastion', { min: 26 });
  add(has('firewall') && !hub, 'AzureFirewallSubnet', 'firewall', { min: 26 });
  add(has('vpn_gw') && !hub, 'GatewaySubnet', 'gateway', { min: 27 });
  add(has('postgres') && c._pgPrivate, 'postgres', 'postgres', { delegation: 'postgres' });
  add(has('mysql') && c._myPrivate, 'mysql', 'mysql', { delegation: 'mysql' });
  add(has('web_app') && c._webVnet, 'appsvc', 'appsvc', { delegation: 'appsvc' });
  add(has('function_app') && c._funcVnet, 'func', 'func', { delegation: 'func' });
  add(has('container_apps') && c._acaVnet, 'aca', 'aca', { delegation: 'aca', min: 27 });
  add(has('aci') && c._aciPrivate, 'aci', 'aci', { delegation: 'aci' });
  return out;
}

// The subnet plan needs to know how other services are configured; the generator fills these flags.
function subnetFlags(c, x) {
  const f = Object.assign({}, c);
  f._pgPrivate = x.has('postgres') && x.cfgOf('postgres').network === 'Private (VNet integration)';
  f._myPrivate = x.has('mysql') && x.cfgOf('mysql').network === 'Private (VNet integration)';
  f._webVnet = x.has('web_app') && x.cfgOf('web_app').vnet;
  f._funcVnet = x.has('function_app') && x.cfgOf('function_app').vnet;
  f._acaVnet = x.has('container_apps') && x.cfgOf('container_apps').vnet;
  f._aciPrivate = x.has('aci') && x.cfgOf('aci').ip === 'Private';
  return f;
}

// Workload subnets an NSG / route table / NAT gateway can attach to (no special or delegated subnets except app service ones).
const workloadKeys = plan => plan.filter(s => !SPECIAL_KEYS.includes(s.key) && s.key !== 'endpoints').map(s => s.key);

// PaaS services with a private endpoint: id => [endpoint key, sub-resource, private DNS zone key, zone name, target expression].
function peTargets(has, x) {
  const t = [];
  const cosmosApi = x ? x.cfgOf('cosmos').api : 'NoSQL';
  if (has('storage_account')) t.push(['storage_blob', 'blob', 'blob', 'privatelink.blob.core.windows.net', 'azurerm_storage_account.main.id', 'storage_account']);
  if (has('storage_account') && has('file_share')) t.push(['storage_file', 'file', 'file', 'privatelink.file.core.windows.net', 'azurerm_storage_account.main.id', 'file_share']);
  if (has('sql_server')) t.push(['sql', 'sqlServer', 'sql', 'privatelink.database.windows.net', 'azurerm_mssql_server.main.id', 'sql_server']);
  if (has('cosmos')) t.push(cosmosApi === 'MongoDB' ? ['cosmos', 'MongoDB', 'cosmos_mongo', 'privatelink.mongo.cosmos.azure.com', 'azurerm_cosmosdb_account.main.id', 'cosmos'] : ['cosmos', 'Sql', 'cosmos_sql', 'privatelink.documents.azure.com', 'azurerm_cosmosdb_account.main.id', 'cosmos']);
  if (has('acr')) t.push(['acr', 'registry', 'acr', 'privatelink.azurecr.io', 'azurerm_container_registry.main.id', 'acr']);
  if (has('redis')) t.push(['redis', 'redisEnterprise', 'redis', 'privatelink.redis.azure.net', 'azurerm_managed_redis.main.id', 'redis']);
  if (has('web_app')) t.push(['web_app', 'sites', 'sites', 'privatelink.azurewebsites.net', 'azurerm_linux_web_app.main.id', 'web_app']);
  if (has('function_app')) t.push(['function_app', 'sites', 'sites', 'privatelink.azurewebsites.net', 'azurerm_function_app_flex_consumption.main.id', 'function_app']);
  return t;
}

// Private DNS zones the project needs: key => zone name expression.
function dnsZonesFor(x) {
  const z = {};
  if (x.has('private_endpoint')) for (const t of peTargets(x.has, x)) z[t[2]] = hq(t[3]);
  if (x.has('postgres') && x.cfgOf('postgres').network === 'Private (VNet integration)') z.postgres = '"${local.name_prefix}.private.postgres.database.azure.com"';
  if (x.has('mysql') && x.cfgOf('mysql').network === 'Private (VNet integration)') z.mysql = '"${local.name_prefix}.private.mysql.database.azure.com"';
  return z;
}
