'use strict';

S({
  id: 'lb', name: 'Azure Load Balancer', cat: 'networking', diff: 'Intermediate', file: 'load_balancer',
  res: ['azurerm_lb', 'azurerm_public_ip', 'azurerm_lb_backend_address_pool', 'azurerm_lb_probe', 'azurerm_lb_rule', 'azurerm_network_interface_backend_address_pool_association'],
  deps: ['resource_group'], kw: 'load balancer layer 4 tcp backend pool health probe rule standard',
  azdoc: MS + 'load-balancer/load-balancer-overview',
  suggest: (c, has) => c.type === 'Internal' ? ['subnet'] : [],
  desc: 'A Standard layer-4 load balancer with a backend pool, health probe and rule. Selected VMs or the scale set join the pool.',
  use: 'Spread TCP traffic across VMs or a scale set, publicly or on a private IP.',
  fields: [
    { k: 'type', l: 'Frontend', t: 'select', o: ['Public', 'Internal'], d: 'Public' },
    { k: 'port', l: 'Frontend / backend port', t: 'number', d: 80 },
    { k: 'probe', l: 'Probe protocol', t: 'select', o: ['Tcp', 'Http'], d: 'Tcp' },
    { k: 'path', l: 'HTTP probe path', t: 'text', d: '/', when: c => c.probe === 'Http' },
  ],
  assume: ['Outbound SNAT through the load balancer is disabled; use a NAT gateway for egress.'],
  gen(c, x) {
    const pub = c.type === 'Public';
    x.v('lb_port', 'number', 'Frontend and backend port for the load-balancing rule', +c.port);
    const parts = [];
    if (pub) parts.push(R('resource "azurerm_public_ip" "lb"', ['name = ' + x.n('pip', 'lb'), ...x.rgArgs('networking'), 'allocation_method = "Static"', 'sku = "Standard"', 'zones = ["1", "2", "3"]', '', x.tags]));
    parts.push(R('resource "azurerm_lb" "main"', ['name = ' + x.n('lbe'), ...x.rgArgs('networking'), 'sku = "Standard"', '',
      B('frontend_ip_configuration', pub ? ['name = "frontend"', 'public_ip_address_id = azurerm_public_ip.lb.id'] : ['name = "frontend"', 'subnet_id = ' + x.subnetId('app'), 'private_ip_address_allocation = "Dynamic"', 'zones = ["1", "2", "3"]']), '', x.tags]));
    parts.push(R('resource "azurerm_lb_backend_address_pool" "main"', ['name = "backend"', 'loadbalancer_id = azurerm_lb.main.id']));
    parts.push(R('resource "azurerm_lb_probe" "main"', ['name = "probe"', 'loadbalancer_id = azurerm_lb.main.id', `protocol = "${c.probe}"`, 'port = var.lb_port', c.probe === 'Http' ? `request_path = ${hq(c.path)}` : null, 'interval_in_seconds = 5', 'number_of_probes = 2']));
    parts.push(R('resource "azurerm_lb_rule" "main"', ['name = "rule-tcp-${var.lb_port}"', 'loadbalancer_id = azurerm_lb.main.id', 'protocol = "Tcp"', 'frontend_port = var.lb_port', 'backend_port = var.lb_port', 'frontend_ip_configuration_name = "frontend"', 'backend_address_pool_ids = [azurerm_lb_backend_address_pool.main.id]', 'probe_id = azurerm_lb_probe.main.id', 'disable_outbound_snat = true', 'tcp_reset_enabled = true']));
    if (x.vm()) parts.push('# Put each VM NIC into the backend pool.', R('resource "azurerm_network_interface_backend_address_pool_association" "vm"', ['for_each = azurerm_network_interface.vm', '', 'network_interface_id = each.value.id', 'ip_configuration_name = "internal"', 'backend_address_pool_id = azurerm_lb_backend_address_pool.main.id']));
    x.o('lb_frontend_ip', pub ? 'azurerm_public_ip.lb.ip_address' : 'azurerm_lb.main.frontend_ip_configuration[0].private_ip_address', 'Frontend IP of the load balancer');
    return parts.join('\n\n');
  },
});
