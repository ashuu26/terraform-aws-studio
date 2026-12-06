'use strict';

S({
  id: 'public_ip', name: 'Public IP Address', cat: 'networking', diff: 'Beginner', file: 'public_ip',
  res: ['azurerm_public_ip'], deps: ['resource_group'], kw: 'public ip static standard sku internet',
  azdoc: MS + 'virtual-network/ip-services/public-ip-addresses',
  desc: 'Standard, static public IPs. With Virtual Machines selected, one per VM, attached to its NIC.',
  use: 'Direct inbound access to a VM for labs. In production, put VMs behind a load balancer, App Gateway or Bastion instead.',
  fields: [{ k: 'zones', l: 'Zone redundancy', t: 'select', o: ['Zone-redundant (1, 2, 3)', 'No zone'], d: 'Zone-redundant (1, 2, 3)' }],
  guide: ['A public IP on a VM exposes it to internet scanning; pair it with a tight NSG.'],
  gen(c, x) {
    const z = c.zones === 'No zone' ? null : 'zones = ["1", "2", "3"]';
    if (x.vm()) {
      x.o('vm_public_ips', '{ for k, ip in azurerm_public_ip.vm : k => ip.ip_address }', 'Public IP of each VM');
      return R('resource "azurerm_public_ip" "vm"', ['for_each = var.vms', '', 'name = "pip-${local.name_prefix}-${each.key}"', ...x.rgArgs('networking'), 'allocation_method = "Static"', 'sku = "Standard"', '# A VM public IP must be in the same zone as the VM (or have no zone).', 'zones = each.value.zone == null ? null : [each.value.zone]', '', x.tags]);
    }
    x.o('public_ip_address', 'azurerm_public_ip.main.ip_address', 'The public IP address');
    return R('resource "azurerm_public_ip" "main"', ['name = ' + x.n('pip'), ...x.rgArgs('networking'), 'allocation_method = "Static"', 'sku = "Standard"', z, '', x.tags]);
  },
});
