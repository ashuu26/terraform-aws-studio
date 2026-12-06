/* ==========================================================================
   services/monitoring — Monitoring generator: Log Analytics, Application
   Insights, diagnostic settings (resources and Activity Log), action
   groups, metric/log/activity alerts, a workbook and VM Insights
   data collection.
   ========================================================================== */

'use strict';

// Resources whose diagnostic logs and metrics are sent to Log Analytics: [service id, key, target expression].
function diagTargets(x) {
  const t = [];
  const add = (id, key, expr) => { if (x.has(id)) t.push([key, expr]); };
  add('nsg', 'nsg', 'azurerm_network_security_group.main.id');
  add('firewall', 'firewall', 'azurerm_firewall.main.id');
  add('appgw', 'appgw', 'azurerm_application_gateway.main.id');
  add('lb', 'lb', 'azurerm_lb.main.id');
  add('frontdoor', 'frontdoor', 'azurerm_cdn_frontdoor_profile.main.id');
  add('bastion', 'bastion', 'azurerm_bastion_host.main.id');
  add('vpn_gw', 'vpn_gateway', 'azurerm_virtual_network_gateway.main.id');
  add('storage_account', 'storage_blob', '"${azurerm_storage_account.main.id}/blobServices/default"');
  add('sql_database', 'sql_database', 'azurerm_mssql_database.main.id');
  add('postgres', 'postgres', 'azurerm_postgresql_flexible_server.main.id');
  add('mysql', 'mysql', 'azurerm_mysql_flexible_server.main.id');
  add('cosmos', 'cosmos', 'azurerm_cosmosdb_account.main.id');
  add('aks', 'aks', 'azurerm_kubernetes_cluster.main.id');
  add('acr', 'acr', 'azurerm_container_registry.main.id');
  add('web_app', 'web_app', 'azurerm_linux_web_app.main.id');
  add('function_app', 'function_app', 'azurerm_function_app_flex_consumption.main.id');
  add('recovery_vault', 'recovery_vault', 'azurerm_recovery_services_vault.main.id');
  add('container_apps', 'container_apps', 'azurerm_container_app_environment.main.id');
  return t;
}

// Metric alerts per selected service: [service, local name, namespace, metric, aggregation, operator, threshold, scope expression, description].
function metricAlerts(x) {
  const a = [], vm = x.vm(), ss = x.vmss();
  if (vm) a.push(['vm', 'vm_cpu', 'Microsoft.Compute/virtualMachines', 'Percentage CPU', 'Average', 'GreaterThan', 80, `[for vm in ${vm.res} : vm.id]`, 'VM CPU above 80%']);
  if (ss) a.push(['vmss', 'vmss_cpu', 'Microsoft.Compute/virtualMachineScaleSets', 'Percentage CPU', 'Average', 'GreaterThan', 80, `[${ss.res}.id]`, 'Scale set CPU above 80%']);
  if (x.has('aks')) a.push(['aks', 'aks_node_cpu', 'Microsoft.ContainerService/managedClusters', 'node_cpu_usage_percentage', 'Average', 'GreaterThan', 80, '[azurerm_kubernetes_cluster.main.id]', 'AKS node CPU above 80%']);
  if (x.has('sql_database')) a.push(['sql_database', 'sql_cpu', 'Microsoft.Sql/servers/databases', 'cpu_percent', 'Average', 'GreaterThan', 80, '[azurerm_mssql_database.main.id]', 'SQL database CPU above 80%']);
  if (x.has('postgres')) a.push(['postgres', 'pg_cpu', 'Microsoft.DBforPostgreSQL/flexibleServers', 'cpu_percent', 'Average', 'GreaterThan', 80, '[azurerm_postgresql_flexible_server.main.id]', 'PostgreSQL CPU above 80%']);
  if (x.has('mysql')) a.push(['mysql', 'mysql_cpu', 'Microsoft.DBforMySQL/flexibleServers', 'cpu_percent', 'Average', 'GreaterThan', 80, '[azurerm_mysql_flexible_server.main.id]', 'MySQL CPU above 80%']);
  if (x.has('cosmos')) a.push(['cosmos', 'cosmos_ru', 'Microsoft.DocumentDB/databaseAccounts', 'NormalizedRUConsumption', 'Maximum', 'GreaterThan', 90, '[azurerm_cosmosdb_account.main.id]', 'Cosmos DB normalized RU above 90%']);
  if (x.has('storage_account')) a.push(['storage_account', 'storage_availability', 'Microsoft.Storage/storageAccounts', 'Availability', 'Average', 'LessThan', 99, '[azurerm_storage_account.main.id]', 'Storage availability below 99%']);
  if (x.has('appgw')) a.push(['appgw', 'appgw_unhealthy', 'Microsoft.Network/applicationGateways', 'UnhealthyHostCount', 'Average', 'GreaterThan', 0, '[azurerm_application_gateway.main.id]', 'Application Gateway has unhealthy backends']);
  if (x.has('lb')) a.push(['lb', 'lb_health', 'Microsoft.Network/loadBalancers', 'DipAvailability', 'Average', 'LessThan', 90, '[azurerm_lb.main.id]', 'Load balancer health probe availability below 90%']);
  if (x.has('firewall')) a.push(['firewall', 'firewall_health', 'Microsoft.Network/azureFirewalls', 'FirewallHealth', 'Average', 'LessThan', 90, '[azurerm_firewall.main.id]', 'Azure Firewall health below 90%']);
  if (x.has('web_app')) a.push(['web_app', 'web_5xx', 'Microsoft.Web/sites', 'Http5xx', 'Total', 'GreaterThan', 10, '[azurerm_linux_web_app.main.id]', 'Web app returned more than 10 HTTP 5xx']);
  return a;
}
