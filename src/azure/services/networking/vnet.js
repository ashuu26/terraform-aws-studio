'use strict';

S({
  id: 'vnet', name: 'Virtual Network', cat: 'networking', diff: 'Beginner', file: 'vnet',
  res: ['azurerm_virtual_network'], deps: ['resource_group'], kw: 'vnet network address space cidr dns',
  azdoc: MS + 'virtual-network/virtual-networks-overview',
  desc: 'An isolated private network in one region. Subnets, NICs and private endpoints all live inside it.',
  use: 'The network boundary for VMs, AKS nodes, private endpoints and VNet-integrated PaaS services.',
  suggest: () => ['subnet'],
  fields: [
    { k: 'address_space', l: 'Address space', t: 'list', d: '10.0.0.0/16', h: 'Comma-separated CIDRs. Must not overlap networks you will peer or connect to.' },
    { k: 'dns', l: 'DNS servers', t: 'select', o: ['Azure provided', 'Custom'], d: 'Azure provided' },
    { k: 'dns_servers', l: 'Custom DNS server IPs', t: 'list', d: '10.0.0.4, 10.0.0.5', when: c => c.dns === 'Custom' },
  ],
  guide: ['Plan address space for growth and peering up front; resizing a peered VNet needs a peering sync.'],
  gen(c, x) {
    x.v('vnet_address_space', 'list(string)', 'Address space of the virtual network', csv(c.address_space), { condition: 'alltrue([for c in var.vnet_address_space : can(cidrhost(c, 0))])', error: 'Each entry must be a valid IPv4 CIDR, for example 10.0.0.0/16.' });
    x.v('vnet_dns_servers', 'list(string)', 'Custom DNS servers; an empty list uses Azure-provided DNS', c.dns === 'Custom' ? csv(c.dns_servers) : []);
    x.o('vnet_id', 'azurerm_virtual_network.main.id', 'ID of the virtual network');
    x.o('vnet_name', 'azurerm_virtual_network.main.name', 'Name of the virtual network');
    return R('resource "azurerm_virtual_network" "main"', [
      'name = ' + x.n('vnet'), ...x.rgArgs('networking'), 'address_space = var.vnet_address_space', 'dns_servers = var.vnet_dns_servers',
      x.has('ddos') ? '' : null, x.has('ddos') ? B('ddos_protection_plan', ['id = azurerm_network_ddos_protection_plan.main.id', 'enable = true']) : null,
      '', x.tags,
    ]);
  },
});
