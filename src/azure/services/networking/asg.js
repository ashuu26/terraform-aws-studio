'use strict';

S({
  id: 'asg', name: 'Application Security Group', cat: 'networking', diff: 'Intermediate', file: 'asg',
  res: ['azurerm_application_security_group', 'azurerm_network_interface_application_security_group_association'],
  deps: ['nsg'], kw: 'asg application security group micro-segmentation nic',
  azdoc: MS + 'virtual-network/application-security-groups',
  desc: 'A named group of NICs that NSG rules can target instead of IP addresses.',
  use: 'Write "allow 443 to web servers" once, and every VM that joins the group gets it.',
  gen(c, x) {
    const vm = x.vm();
    x.o('asg_id', 'azurerm_application_security_group.web.id', 'ID of the web application security group');
    const parts = [R('resource "azurerm_application_security_group" "web"', ['name = ' + x.n('asg', 'web'), ...x.rgArgs('networking'), '', x.tags])];
    if (vm) parts.push(R('resource "azurerm_network_interface_application_security_group_association" "vm"', ['for_each = azurerm_network_interface.vm', '', 'network_interface_id = each.value.id', 'application_security_group_id = azurerm_application_security_group.web.id']));
    return parts.join('\n\n');
  },
});
