'use strict';

S({
  id: 'nsg', name: 'Network Security Group', cat: 'networking', diff: 'Beginner', file: 'nsg',
  res: ['azurerm_network_security_group', 'azurerm_network_security_rule', 'azurerm_subnet_network_security_group_association'],
  deps: ['subnet'], kw: 'nsg firewall rules security inbound outbound port acl',
  azdoc: MS + 'virtual-network/network-security-groups-overview',
  desc: 'A stateful allow/deny rule set attached to workload subnets, with rules as separate resources.',
  use: 'Allow HTTPS to the app tier, SSH or RDP only from Azure Bastion, and nothing else from outside the VNet.',
  fields: [
    { k: 'ports', l: 'Inbound HTTPS/HTTP ports', t: 'list', d: '443', h: 'Opened to the source below.' },
    { k: 'source', l: 'Allowed source', t: 'select', o: ['VirtualNetwork', 'AzureLoadBalancer', 'Internet'], d: 'VirtualNetwork', h: 'A service tag. Internet opens the ports to everyone.' },
    { k: 'subnets', l: 'Attach to subnets', t: 'multi', o: ['app', 'data', 'aks', 'postgres', 'mysql', 'appsvc'], d: 'app, data' },
  ],
  assume: ['The NSG is not attached to App Gateway, Bastion, firewall or gateway subnets: those have their own rules or forbid NSGs.', 'Azure default rules (allow VNet and load balancer, deny the rest) still apply below priority 4096.'],
  guide: ['Never open 22 or 3389 to Internet. Use Azure Bastion or Just-In-Time access.'],
  gen(c, x) {
    const plan = x.has('subnet') ? subnetPlan(subnetFlags(x.cfgOf('subnet'), x), x.has).map(s => s.key) : null;
    const keys = csv(c.subnets).filter(k => !plan || plan.includes(k));
    x.v('nsg_allowed_ports', 'list(string)', 'Destination ports allowed inbound from var.nsg_allowed_source', csv(c.ports));
    x.v('nsg_allowed_source', 'string', 'Service tag or CIDR allowed to reach the app ports', c.source);
    const rules = {
      'allow-app-inbound': { priority: 100, ports: 'var.nsg_allowed_ports', source: 'var.nsg_allowed_source' },
    };
    if (x.has('bastion')) {
      const bastionCidr = x.has('hub_spoke') ? x.cfgOf('hub_spoke').bastion : x.has('subnet') ? x.cfgOf('subnet').bastion : null;
      if (bastionCidr) rules['allow-bastion-inbound'] = { priority: 110, ports: '["22", "3389"]', source: hq(bastionCidr) };
    }
    const rg = x.rg('networking');
    const asg = x.has('asg');
    x.local('nsg_rules', '{\n' + Object.entries(rules).map(([k, r]) => `  ${hq(k)} = {\n    priority = ${r.priority}\n    ports    = ${r.ports}\n    source   = ${r.source}\n  }`).join('\n') + '\n}');
    x.o('nsg_id', 'azurerm_network_security_group.main.id', 'ID of the network security group');
    return [
      R('resource "azurerm_network_security_group" "main"', ['name = ' + x.n('nsg'), ...x.rgArgs('networking'), '', x.tags]),
      '# Rules as separate resources: easier to review in a plan than inline security_rule blocks.',
      R('resource "azurerm_network_security_rule" "this"', [
        'for_each = local.nsg_rules', '', 'name = each.key', 'resource_group_name = ' + rg.name, 'network_security_group_name = azurerm_network_security_group.main.name',
        'priority = each.value.priority', 'direction = "Inbound"', 'access = "Allow"', 'protocol = "Tcp"', 'source_port_range = "*"', 'destination_port_ranges = each.value.ports', 'source_address_prefix = each.value.source',
        asg ? '# Only VMs in the web application security group receive this traffic.' : null,
        asg ? 'destination_application_security_group_ids = [azurerm_application_security_group.web.id]' : 'destination_address_prefix = "VirtualNetwork"',
      ]),
      R('resource "azurerm_subnet_network_security_group_association" "this"', ['for_each = ' + x.subnetIdMap(keys, 'nsg_subnet_ids', 'protect with the NSG'), '', 'subnet_id = each.value', 'network_security_group_id = azurerm_network_security_group.main.id']),
    ].join('\n\n');
  },
});
