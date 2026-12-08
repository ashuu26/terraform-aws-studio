'use strict';

S({
  id: 'function_app', name: 'Function App (Flex Consumption)', cat: 'compute', diff: 'Intermediate', file: 'function_app',
  res: ['azurerm_function_app_flex_consumption', 'azurerm_service_plan', 'azurerm_storage_account', 'azurerm_storage_container', 'azurerm_user_assigned_identity', 'azurerm_role_assignment'],
  deps: ['resource_group'], kw: 'functions serverless function app flex consumption event driven trigger',
  azdoc: MS + 'azure-functions/flex-consumption-plan',
  suggest: () => ['app_insights'],
  desc: 'A Flex Consumption function app: its own FC1 plan, a deployment storage account reached with a managed identity (no keys), and Application Insights.',
  use: 'Event-driven code that scales to zero: queues, timers, HTTP APIs.',
  fields: [
    { k: 'runtime', l: 'Runtime', t: 'select', o: ['node 22', 'python 3.12', 'dotnet-isolated 8.0', 'java 21', 'powershell 7.4'], d: 'python 3.12' },
    { k: 'memory', l: 'Instance memory (MB)', t: 'select', o: ['512', '2048', '4096'], d: '2048' },
    { k: 'max', l: 'Maximum instances', t: 'number', d: 100 },
    { k: 'vnet', l: 'VNet integration', t: 'bool', d: false },
  ],
  assume: ['The function storage account has shared keys turned off. The host reaches it with the managed identity (AzureWebJobsStorage__credential = managedidentity).'],
  gen(c, x) {
    const [rt, ver] = c.runtime.split(' ');
    const u = x.uai() || 'azurerm_user_assigned_identity.func';
    const pe = x.has('private_endpoint');
    const appi = x.appiConn();
    const parts = [
      R('resource "azurerm_storage_account" "func"', ['# Deployment and host storage for the function app.', 'name = ' + x.uname('stfn', 24, false), ...x.rgArgs('compute'), 'account_tier = "Standard"', 'account_replication_type = "LRS"', 'min_tls_version = "TLS1_2"', 'https_traffic_only_enabled = true', 'allow_nested_items_to_be_public = false', 'shared_access_key_enabled = false', 'default_to_oauth_authentication = true', '', x.tags]),
      R('resource "azurerm_storage_container" "func"', ['name = "app-package"', 'storage_account_id = azurerm_storage_account.func.id', 'container_access_type = "private"']),
      R('resource "azurerm_service_plan" "func"', ['name = ' + x.n('asp', 'func'), ...x.rgArgs('compute'), 'os_type = "Linux"', 'sku_name = "FC1"', '', x.tags]),
    ];
    if (!x.uai()) parts.push(R('resource "azurerm_user_assigned_identity" "func"', ['name = ' + x.n('id', 'func'), ...x.rgArgs('compute'), '', x.tags]));
    x.flags.storageAad = true;
    parts.push('# The identity must be able to read and write deployment packages before the app starts.',
      R('resource "azurerm_role_assignment" "func_storage"', ['scope = azurerm_storage_account.func.id', 'role_definition_name = "Storage Blob Data Owner"', `principal_id = ${u}.principal_id`, 'principal_type = "ServicePrincipal"']),
      R('resource "azurerm_function_app_flex_consumption" "main"', [
        'name = ' + x.uname('func', 60), ...x.rgArgs('compute'), 'service_plan_id = azurerm_service_plan.func.id', '',
        'storage_container_type = "blobContainer"', 'storage_container_endpoint = "${azurerm_storage_account.func.primary_blob_endpoint}${azurerm_storage_container.func.name}"', 'storage_authentication_type = "UserAssignedIdentity"', `storage_user_assigned_identity_id = ${u}.id`, '',
        `runtime_name = "${rt}"`, `runtime_version = "${ver}"`, `instance_memory_in_mb = ${+c.memory}`, `maximum_instance_count = ${+c.max}`, 'https_only = true', `public_network_access_enabled = ${!pe}`,
        c.vnet ? 'virtual_network_subnet_id = ' + x.subnetId('func') : null, '',
        `app_settings = {\n  AzureWebJobsStorage__accountName = azurerm_storage_account.func.name\n  AzureWebJobsStorage__credential  = "managedidentity"\n  AzureWebJobsStorage__clientId    = ${u}.client_id\n}`, '',
        B('site_config', ['minimum_tls_version = "1.2"', appi ? `application_insights_connection_string = ${appi}` : null]), '',
        B('identity', ['type = "UserAssigned"', `identity_ids = [${u}.id]`]), '', x.tags, '',
        '# Nothing in this block references the role assignment, so the ordering is explicit.', 'depends_on = [azurerm_role_assignment.func_storage]',
      ]));
    x.o('function_app_hostname', 'azurerm_function_app_flex_consumption.main.default_hostname', 'Default host name of the function app');
    return parts.join('\n\n');
  },
});
