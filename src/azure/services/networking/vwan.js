'use strict';

S({
  id: 'vwan', name: 'Virtual WAN', cat: 'networking', diff: 'Advanced', file: 'virtual_wan',
  res: ['azurerm_virtual_wan', 'azurerm_virtual_hub', 'azurerm_virtual_hub_connection'],
  deps: ['vnet'], kw: 'virtual wan vwan hub transit branch global',
  azdoc: MS + 'virtual-wan/virtual-wan-about',
  desc: 'A Microsoft-managed hub: Virtual WAN, a Standard virtual hub and a connection to the spoke VNet.',
  use: 'Global transit between many VNets, branches and users without building your own hub VNet.',
  fields: [{ k: 'prefix', l: 'Hub address prefix (/23 or larger)', t: 'text', d: '10.200.0.0/23' }],
  gen(c, x) {
    x.v('vhub_address_prefix', 'string', 'Address prefix of the virtual hub', c.prefix);
    x.o('virtual_hub_id', 'azurerm_virtual_hub.main.id', 'ID of the virtual hub');
    const a = x.hubArgs();
    return [
      R('resource "azurerm_virtual_wan" "main"', ['name = ' + x.n('vwan'), ...a, 'type = "Standard"', 'allow_branch_to_branch_traffic = true', '', x.tags]),
      R('resource "azurerm_virtual_hub" "main"', ['name = ' + x.n('vhub'), ...a, 'virtual_wan_id = azurerm_virtual_wan.main.id', 'address_prefix = var.vhub_address_prefix', 'sku = "Standard"', '', x.tags]),
      R('resource "azurerm_virtual_hub_connection" "spoke"', [x.hub().prov, 'name = "conn-spoke"', 'virtual_hub_id = azurerm_virtual_hub.main.id', 'remote_virtual_network_id = ' + x.vnetId(), 'internet_security_enabled = false']),
    ].join('\n\n');
  },
});
