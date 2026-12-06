'use strict';

S({
  id: 'bastion', name: 'Azure Bastion', cat: 'networking', diff: 'Intermediate', file: 'bastion',
  res: ['azurerm_bastion_host', 'azurerm_public_ip'], deps: ['subnet'], kw: 'bastion ssh rdp jump host secure access browser',
  azdoc: MS + 'bastion/bastion-overview',
  desc: 'Managed RDP and SSH to VMs over TLS, with no public IPs on the VMs.',
  use: 'Replace jump boxes and open management ports.',
  fields: [{ k: 'sku', l: 'SKU', t: 'select', o: ['Basic', 'Standard'], d: 'Standard', h: 'Standard adds native client tunnelling, scaling and shareable links.' }],
  gen(c, x) {
    const a = x.hubArgs();
    const std = c.sku === 'Standard';
    x.o('bastion_dns_name', 'azurerm_bastion_host.main.dns_name', 'DNS name of the Bastion host');
    return [
      R('resource "azurerm_public_ip" "bastion"', ['name = ' + x.n('pip', 'bas'), ...a, 'allocation_method = "Static"', 'sku = "Standard"', '', x.tags]),
      R('resource "azurerm_bastion_host" "main"', ['name = ' + x.n('bas'), ...a, `sku = "${c.sku}"`, std ? 'tunneling_enabled = true' : null, std ? 'copy_paste_enabled = true' : null, '',
        B('ip_configuration', ['name = "configuration"', 'subnet_id = ' + x.specialSubnetId('AzureBastionSubnet'), 'public_ip_address_id = azurerm_public_ip.bastion.id']), '', x.tags]),
    ].join('\n\n');
  },
});
