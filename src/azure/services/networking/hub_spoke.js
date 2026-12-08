'use strict';

S({
  id: 'hub_spoke', name: 'Hub-and-Spoke Network', cat: 'networking', diff: 'Advanced', file: 'hub_spoke',
  res: ['azurerm_virtual_network_peering', 'azurerm_virtual_network', 'azurerm_subnet', 'azurerm_resource_group'],
  deps: ['vnet'], kw: 'hub spoke peering topology shared services connectivity landing zone',
  azdoc: MS + 'architecture/networking/architecture/hub-spoke',
  desc: 'A hub VNet for shared services (firewall, Bastion, VPN gateway) peered both ways with the workload VNet and extra spokes.',
  use: 'Centralise inspection and hybrid connectivity once, and let every application VNet use it.',
  suggest: () => ['firewall', 'bastion', 'route_table', 'private_dns'],
  fields: [
    { k: 'hub_space', l: 'Hub address space', t: 'text', d: '10.100.0.0/16' },
    { k: 'shared', l: 'Hub shared-services subnet', t: 'text', d: '10.100.10.0/24' },
    { k: 'firewall', l: 'Hub AzureFirewallSubnet', t: 'text', d: '10.100.1.0/26', when: (c, has) => has('firewall') },
    { k: 'bastion', l: 'Hub AzureBastionSubnet', t: 'text', d: '10.100.2.0/26', when: (c, has) => has('bastion') },
    { k: 'gateway', l: 'Hub GatewaySubnet', t: 'text', d: '10.100.3.0/27', when: (c, has) => has('vpn_gw') },
    { k: 'spokes', l: 'Additional spokes (name=CIDR)', t: 'list', d: 'nonprod=10.2.0.0/16, shared=10.3.0.0/16', h: 'The selected Virtual Network is the first spoke.' },
  ],
  assume: ['In multi-subscription mode the hub is created in the connectivity subscription through the azurerm.connectivity provider alias.', 'Peering is non-transitive: spoke-to-spoke traffic needs the firewall (or another NVA) in the hub plus route tables.'],
  gen(c, x) {
    const h = x.hub();
    const subnets = { shared: [c.shared] };
    if (x.has('firewall')) subnets.AzureFirewallSubnet = [c.firewall];
    if (x.has('bastion')) subnets.AzureBastionSubnet = [c.bastion];
    if (x.has('vpn_gw')) subnets.GatewaySubnet = [c.gateway];
    x.v('hub_address_space', 'list(string)', 'Address space of the hub VNet', [c.hub_space]);
    x.v('hub_subnets', 'map(list(string))', 'Hub subnets: name => address prefixes', subnets);
    x.v('additional_spokes', 'map(string)', 'Extra spoke VNets: name => address space', kvList(c.spokes));
    const gw = x.has('vpn_gw');
    const prov = h.prov;
    const parts = [];
    if (x.multi()) parts.push('# Connectivity subscription: the hub has its own resource group.', R('resource "azurerm_resource_group" "connectivity"', [prov, '', 'name = "rg-${local.name_prefix}-connectivity"', 'location = var.location', '', x.tags]));
    parts.push(
      R('resource "azurerm_virtual_network" "hub"', [prov, prov ? '' : null, 'name = ' + x.n('vnet', 'hub'), 'resource_group_name = ' + h.name, 'location = ' + h.loc, 'address_space = var.hub_address_space', x.has('ddos') ? '' : null, x.has('ddos') ? B('ddos_protection_plan', ['id = azurerm_network_ddos_protection_plan.main.id', 'enable = true']) : null, '', x.tags]),
      R('resource "azurerm_subnet" "hub"', [prov, 'for_each = var.hub_subnets', '', 'name = each.key == "shared" ? "snet-shared" : each.key', 'resource_group_name = ' + h.name, 'virtual_network_name = azurerm_virtual_network.hub.name', 'address_prefixes = each.value']),
      '# Peering is configured on both sides. The hub offers its gateway; the spoke uses it.',
      R('resource "azurerm_virtual_network_peering" "hub_to_spoke"', [prov, prov ? '' : null, 'name = "peer-hub-to-spoke"', 'resource_group_name = ' + h.name, 'virtual_network_name = azurerm_virtual_network.hub.name', 'remote_virtual_network_id = ' + x.vnetId(), 'allow_virtual_network_access = true', 'allow_forwarded_traffic = true', `allow_gateway_transit = ${gw}`]),
      R('resource "azurerm_virtual_network_peering" "spoke_to_hub"', ['name = "peer-spoke-to-hub"', 'resource_group_name = ' + x.rg('networking').name, 'virtual_network_name = ' + x.vnetName(), 'remote_virtual_network_id = azurerm_virtual_network.hub.id', 'allow_virtual_network_access = true', 'allow_forwarded_traffic = true', `use_remote_gateways = ${gw}`,
        gw ? '' : null, gw ? '# use_remote_gateways fails until the hub gateway exists, and nothing references it: an explicit depends_on is the right tool here.' : null, gw ? 'depends_on = [azurerm_virtual_network_gateway.main, azurerm_virtual_network_peering.hub_to_spoke]' : null]),
      R('resource "azurerm_virtual_network" "spoke"', ['for_each = var.additional_spokes', '', 'name = "vnet-${local.name_prefix}-${each.key}"', ...x.rgArgs('networking'), 'address_space = [each.value]', '', 'tags = merge(local.common_tags, { Spoke = each.key })']),
      R('resource "azurerm_virtual_network_peering" "hub_to_spokes"', [prov, 'for_each = azurerm_virtual_network.spoke', '', 'name = "peer-hub-to-${each.key}"', 'resource_group_name = ' + h.name, 'virtual_network_name = azurerm_virtual_network.hub.name', 'remote_virtual_network_id = each.value.id', 'allow_forwarded_traffic = true', `allow_gateway_transit = ${gw}`]),
      R('resource "azurerm_virtual_network_peering" "spokes_to_hub"', ['for_each = azurerm_virtual_network.spoke', '', 'name = "peer-${each.key}-to-hub"', 'resource_group_name = each.value.resource_group_name', 'virtual_network_name = each.value.name', 'remote_virtual_network_id = azurerm_virtual_network.hub.id', 'allow_forwarded_traffic = true', `use_remote_gateways = ${gw}`, gw ? 'depends_on = [azurerm_virtual_network_gateway.main, azurerm_virtual_network_peering.hub_to_spokes]' : null]),
    );
    x.o('hub_vnet_id', 'azurerm_virtual_network.hub.id', 'ID of the hub VNet');
    x.o('spoke_vnet_ids', '{ for k, v in azurerm_virtual_network.spoke : k => v.id }', 'IDs of the additional spoke VNets');
    return parts.join('\n\n');
  },
});
