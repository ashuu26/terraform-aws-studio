'use strict';

S({
  id: 'subnet', name: 'Subnets', cat: 'networking', diff: 'Beginner', file: 'subnet',
  res: ['azurerm_subnet'], deps: ['vnet'], kw: 'subnet address prefix delegation service endpoint gatewaysubnet azurefirewallsubnet azurebastionsubnet',
  azdoc: MS + 'virtual-network/virtual-network-manage-subnet',
  desc: 'App, data and private-endpoint subnets, plus the special and delegated subnets your other services need, created with for_each.',
  use: 'Separate tiers so NSGs, route tables and NAT gateways apply per tier.',
  fields: [
    { k: 'app', l: 'app subnet', t: 'text', d: '10.0.1.0/24' },
    { k: 'data', l: 'data subnet', t: 'text', d: '10.0.2.0/24' },
    { k: 'endpoints', l: 'endpoints subnet (private endpoints)', t: 'text', d: '10.0.3.0/24' },
    { k: 'outbound', l: 'Default outbound access', t: 'select', o: ['Automatic', 'Private (no default outbound)', 'Allowed'], d: 'Automatic', h: 'Automatic makes subnets private when a NAT gateway or Azure Firewall provides egress.' },
    { t: 'section', l: 'Subnets added for selected services' },
    { k: 'aks', l: 'aks subnet (AKS nodes)', t: 'text', d: '10.0.16.0/22', when: (c, has) => has('aks') },
    { k: 'appgw', l: 'appgw subnet (Application Gateway, /26 or larger)', t: 'text', d: '10.0.4.0/24', when: (c, has) => has('appgw') },
    { k: 'bastion', l: 'AzureBastionSubnet (/26 or larger)', t: 'text', d: '10.0.250.0/26', when: (c, has) => has('bastion') && !has('hub_spoke') },
    { k: 'firewall', l: 'AzureFirewallSubnet (/26 or larger)', t: 'text', d: '10.0.251.0/26', when: (c, has) => has('firewall') && !has('hub_spoke') },
    { k: 'gateway', l: 'GatewaySubnet (/27 or larger)', t: 'text', d: '10.0.252.0/27', when: (c, has) => has('vpn_gw') && !has('hub_spoke') },
    { k: 'postgres', l: 'postgres subnet (delegated)', t: 'text', d: '10.0.5.0/24', when: (c, has) => has('postgres') },
    { k: 'mysql', l: 'mysql subnet (delegated)', t: 'text', d: '10.0.6.0/24', when: (c, has) => has('mysql') },
    { k: 'appsvc', l: 'appsvc subnet (web app integration, delegated)', t: 'text', d: '10.0.7.0/24', when: (c, has) => has('web_app') },
    { k: 'func', l: 'func subnet (Flex Consumption integration, delegated)', t: 'text', d: '10.0.8.0/24', when: (c, has) => has('function_app') },
    { k: 'aca', l: 'aca subnet (Container Apps, /27 or larger)', t: 'text', d: '10.0.10.0/23', when: (c, has) => has('container_apps') },
    { k: 'aci', l: 'aci subnet (Container Instances, delegated)', t: 'text', d: '10.0.12.0/24', when: (c, has) => has('aci') },
  ],
  assume: ['Subnet names are snet-<key>, except the names Azure requires (AzureFirewallSubnet, AzureBastionSubnet, GatewaySubnet).', 'Delegated and special subnets appear only when the service that needs them is selected and configured for VNet integration.'],
  guide: ['Azure reserves five addresses in every subnet. Size AKS and App Gateway subnets for scale-out.'],
  gen(c, x) {
    const plan = subnetPlan(subnetFlags(c, x), x.has);
    const egress = x.has('nat_gateway') || x.has('firewall');
    const priv = c.outbound === 'Automatic' ? egress : c.outbound === 'Private (no default outbound)';
    const storageSe = x.has('storage_network_rules');
    const map = {};
    for (const s of plan) {
      const o = { address_prefixes: [s.cidr] };
      if (s.delegation) o.delegation = DELEGATIONS[s.delegation][0];
      if (storageSe && s.key === 'app') o.service_endpoints = ['Microsoft.Storage'];
      map[s.key] = o;
    }
    x.v('subnets', 'map(object({\n  address_prefixes  = list(string)\n  delegation        = optional(string)\n  service_endpoints = optional(list(string), [])\n}))', 'Subnets keyed by short name. Special names (AzureFirewallSubnet, GatewaySubnet, AzureBastionSubnet) are used as-is.', map);
    x.v('subnet_default_outbound_access', 'bool', 'Allow implicit default outbound internet access. false makes subnets private: egress then needs a NAT gateway or firewall.', !priv);
    x.local('subnet_delegation_actions', hv(Object.fromEntries(Object.values(DELEGATIONS).map(([n, a]) => [n, a]))));
    if (priv && !egress) x.note('Subnets are private (no default outbound access) and no NAT gateway or firewall is selected, so VMs cannot reach the internet.');
    x.o('subnet_ids', '{ for k, s in azurerm_subnet.this : k => s.id }', 'Subnet IDs keyed by short name');
    return R('resource "azurerm_subnet" "this"', [
      'for_each = var.subnets', '',
      '# Azure requires exact names for its special subnets; everything else is snet-<key>.',
      'name = startswith(each.key, "Azure") || each.key == "GatewaySubnet" ? each.key : "snet-${each.key}"',
      'resource_group_name = ' + x.rg('networking').name, 'virtual_network_name = ' + x.vnetName(), 'address_prefixes = each.value.address_prefixes',
      'default_outbound_access_enabled = contains(["AzureFirewallSubnet", "AzureBastionSubnet", "GatewaySubnet"], each.key) ? null : var.subnet_default_outbound_access', '',
      B('dynamic "service_endpoint"', ['for_each = toset(each.value.service_endpoints)', '', B('content', ['service = service_endpoint.value'])]), '',
      B('dynamic "delegation"', ['for_each = each.value.delegation == null ? [] : [each.value.delegation]', '', B('content', ['name = "delegation"', '', B('service_delegation', ['name = delegation.value', 'actions = local.subnet_delegation_actions[delegation.value]'])])]),
    ]);
  },
});
