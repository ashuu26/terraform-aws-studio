'use strict';

S({
  id: 'web_app', name: 'Web App (App Service)', cat: 'compute', diff: 'Intermediate', file: 'web_app',
  res: ['azurerm_linux_web_app'], deps: ['app_service_plan'], kw: 'web app app service paas website api linux node python dotnet',
  azdoc: MS + 'app-service/overview',
  suggest: () => ['app_insights', 'identity'],
  desc: 'A Linux web app on the plan: HTTPS only, TLS 1.2, FTP and basic publishing off, managed identity and Application Insights.',
  use: 'Host a web site or API without managing servers.',
  fields: [
    { k: 'stack', l: 'Runtime', t: 'select', o: ['Node 22 LTS', 'Python 3.12', '.NET 8'], d: 'Node 22 LTS' },
    { k: 'vnet', l: 'VNet integration (outbound through the VNet)', t: 'bool', d: false },
  ],
  gen(c, x) {
    const stack = { 'Node 22 LTS': 'node_version = "22-lts"', 'Python 3.12': 'python_version = "3.12"', '.NET 8': 'dotnet_version = "8.0"' }[c.stack];
    const pe = x.has('private_endpoint');
    const appi = x.appiConn();
    const plan = x.has('app_service_plan') ? 'azurerm_service_plan.main.id' : x.v('app_service_plan_id', 'string', 'ID of an existing Linux App Service plan');
    const sku = x.has('app_service_plan') ? x.cfgOf('app_service_plan').sku : 'P0v3';
    x.o('web_app_hostname', 'azurerm_linux_web_app.main.default_hostname', 'Default host name of the web app');
    return R('resource "azurerm_linux_web_app" "main"', [
      'name = ' + x.uname('app', 60), ...x.rgArgs('compute'), `service_plan_id = ${plan}`, 'https_only = true', `public_network_access_enabled = ${!pe}`, 'ftp_publish_basic_authentication_enabled = false', 'webdeploy_publish_basic_authentication_enabled = false',
      c.vnet ? 'virtual_network_subnet_id = ' + x.subnetId('appsvc') : null, '',
      B('site_config', [`always_on = ${sku !== 'F1'}`, 'minimum_tls_version = "1.2"', 'ftps_state = "Disabled"', 'http2_enabled = true', 'health_check_path = "/"', 'health_check_eviction_time_in_min = 5', c.vnet ? 'vnet_route_all_enabled = true' : null, '', B('application_stack', [stack])]), '',
      appi ? `app_settings = {\n  APPLICATIONINSIGHTS_CONNECTION_STRING = ${appi}\n}` : null, appi ? '' : null,
      x.identityBlock(), '', x.tags,
    ]);
  },
});
