'use strict';

S({
  id: 'route_table', name: 'Route Table', cat: 'networking', diff: 'Intermediate', file: 'route_table',
  res: ['azurerm_route_table', 'azurerm_route', 'azurerm_subnet_route_table_association'],
  deps: ['subnet'], kw: 'udr route table user defined routes next hop firewall virtual appliance',
  azdoc: MS + 'virtual-network/virtual-networks-udr-overview',
  desc: 'User-defined routes. With Azure Firewall selected, 0.0.0.0/0 goes to the firewall.',
  use: 'Force internet-bound traffic through a firewall, or steer on-premises prefixes to a gateway.',
  fields: [
    { k: 'subnets', l: 'Attach to subnets', t: 'multi', o: ['app', 'data', 'aks', 'appsvc'], d: 'app, data' },
    { k: 'bgp', l: 'Propagate gateway routes (BGP)', t: 'bool', d: false, h: 'Off when a firewall must inspect everything; on-premises routes would otherwise bypass it.' },
  ],
  gen(c, x) {
    const fw = x.has('firewall');
    const plan = x.has('subnet') ? subnetPlan(subnetFlags(x.cfgOf('subnet'), x), x.has).map(s => s.key) : null;
    const keys = csv(c.subnets).filter(k => !plan || plan.includes(k));
    if (x.has('aks') && fw && !keys.includes('aks') && (!plan || plan.includes('aks'))) keys.push('aks');
    x.v('route_table_bgp_route_propagation', 'bool', 'Propagate routes learned by virtual network gateways', c.bgp);
    x.o('route_table_id', 'azurerm_route_table.main.id', 'ID of the route table');
    const rg = x.rg('networking');
    return [
      R('resource "azurerm_route_table" "main"', ['name = ' + x.n('rt'), ...x.rgArgs('networking'), 'bgp_route_propagation_enabled = var.route_table_bgp_route_propagation', '', x.tags]),
      fw ? '# Default route through Azure Firewall: its private IP is the next hop.' : '# Explicit default route to the internet (the same as the system route). Change next_hop_type to steer traffic.',
      R('resource "azurerm_route" "default"', [fw ? 'name = "default-via-firewall"' : 'name = "default-internet"', 'resource_group_name = ' + rg.name, 'route_table_name = azurerm_route_table.main.name', 'address_prefix = "0.0.0.0/0"', fw ? 'next_hop_type = "VirtualAppliance"' : 'next_hop_type = "Internet"', fw ? 'next_hop_in_ip_address = azurerm_firewall.main.ip_configuration[0].private_ip_address' : null]),
      R('resource "azurerm_subnet_route_table_association" "this"', ['for_each = ' + x.subnetIdMap(keys, 'route_table_subnet_ids', 'attach the route table to'), '', 'subnet_id = each.value', 'route_table_id = azurerm_route_table.main.id']),
    ].join('\n\n');
  },
});
