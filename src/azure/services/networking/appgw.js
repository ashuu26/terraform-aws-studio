'use strict';

S({
  id: 'appgw', name: 'Application Gateway', cat: 'networking', diff: 'Intermediate', file: 'application_gateway',
  res: ['azurerm_application_gateway', 'azurerm_public_ip', 'azurerm_network_interface_application_gateway_backend_address_pool_association'],
  deps: ['subnet'], kw: 'application gateway layer 7 http https reverse proxy waf ingress',
  azdoc: MS + 'application-gateway/overview',
  suggest: () => ['appgw_waf'],
  desc: 'A v2 layer-7 load balancer with autoscaling, in its own subnet. Selected VMs or the scale set are the backend.',
  use: 'Path-based routing and TLS termination in front of web servers, optionally with a WAF.',
  fields: [
    { k: 'sku', l: 'SKU', t: 'select', o: ['Standard_v2', 'WAF_v2'], d: 'WAF_v2' },
    { k: 'min', l: 'Autoscale minimum', t: 'number', d: 1 },
    { k: 'max', l: 'Autoscale maximum', t: 'number', d: 3 },
  ],
  assume: ['The listener is HTTP on port 80 to keep certificates out of the code. Add an HTTPS listener with a Key Vault certificate for production.'],
  gen(c, x) {
    x.v('appgw_min_capacity', 'number', 'Minimum Application Gateway instances', +c.min);
    x.v('appgw_max_capacity', 'number', 'Maximum Application Gateway instances', +c.max);
    x.local('appgw_names', hv({ gateway_ip: 'gateway-ipcfg', frontend_ip: 'frontend-public', frontend_port: 'port-80', backend_pool: 'pool-app', http_settings: 'settings-http', listener: 'listener-http', rule: 'rule-http', probe: 'probe-http' }));
    const waf = x.has('appgw_waf') && c.sku === 'WAF_v2';
    const parts = [
      R('resource "azurerm_public_ip" "appgw"', ['name = ' + x.n('pip', 'agw'), ...x.rgArgs('networking'), 'allocation_method = "Static"', 'sku = "Standard"', 'zones = ["1", "2", "3"]', '', x.tags]),
      R('resource "azurerm_application_gateway" "main"', [
        'name = ' + x.n('agw'), ...x.rgArgs('networking'), 'zones = ["1", "2", "3"]', waf ? 'firewall_policy_id = azurerm_web_application_firewall_policy.main.id' : null, '',
        B('sku', [`name = "${c.sku}"`, `tier = "${c.sku}"`]), '',
        B('autoscale_configuration', ['min_capacity = var.appgw_min_capacity', 'max_capacity = var.appgw_max_capacity']), '',
        B('gateway_ip_configuration', ['name = local.appgw_names.gateway_ip', 'subnet_id = ' + x.subnetId('appgw')]), '',
        B('frontend_ip_configuration', ['name = local.appgw_names.frontend_ip', 'public_ip_address_id = azurerm_public_ip.appgw.id']), '',
        B('frontend_port', ['name = local.appgw_names.frontend_port', 'port = 80']), '',
        B('backend_address_pool', ['name = local.appgw_names.backend_pool']), '',
        B('probe', ['name = local.appgw_names.probe', 'protocol = "Http"', 'path = "/"', 'interval = 30', 'timeout = 30', 'unhealthy_threshold = 3', 'pick_host_name_from_backend_http_settings = true']), '',
        B('backend_http_settings', ['name = local.appgw_names.http_settings', 'cookie_based_affinity = "Disabled"', 'port = 80', 'protocol = "Http"', 'request_timeout = 30', 'probe_name = local.appgw_names.probe', 'pick_host_name_from_backend_address = true']), '',
        B('http_listener', ['name = local.appgw_names.listener', 'frontend_ip_configuration_name = local.appgw_names.frontend_ip', 'frontend_port_name = local.appgw_names.frontend_port', 'protocol = "Http"']), '',
        B('request_routing_rule', ['name = local.appgw_names.rule', 'priority = 100', 'rule_type = "Basic"', 'http_listener_name = local.appgw_names.listener', 'backend_address_pool_name = local.appgw_names.backend_pool', 'backend_http_settings_name = local.appgw_names.http_settings']), '',
        x.tags,
      ]),
    ];
    if (c.sku === 'WAF_v2' && !x.has('appgw_waf')) x.note('WAF_v2 is selected without a WAF policy. Select "Application Gateway WAF Policy" to attach managed rules.');
    if (x.vm()) parts.push(R('resource "azurerm_network_interface_application_gateway_backend_address_pool_association" "vm"', ['for_each = azurerm_network_interface.vm', '', 'network_interface_id = each.value.id', 'ip_configuration_name = "internal"', 'backend_address_pool_id = one(azurerm_application_gateway.main.backend_address_pool[*].id)']));
    x.o('appgw_public_ip', 'azurerm_public_ip.appgw.ip_address', 'Public IP of the Application Gateway');
    return parts.join('\n\n');
  },
});
