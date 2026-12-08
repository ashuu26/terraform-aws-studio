'use strict';

S({
  id: 'nat_gateway', name: 'NAT Gateway', cat: 'networking', diff: 'Intermediate', file: 'nat_gateway',
  res: ['azurerm_nat_gateway', 'azurerm_public_ip', 'azurerm_nat_gateway_public_ip_association', 'azurerm_subnet_nat_gateway_association'],
  deps: ['subnet'], kw: 'nat egress outbound snat public ip',
  azdoc: MS + 'nat-gateway/nat-overview',
  desc: 'Managed outbound internet access with a static public IP for private subnets.',
  use: 'Give private VMs and AKS nodes predictable egress IPs without public IPs on each machine.',
  fields: [
    { k: 'zone', l: 'Availability zone', t: 'select', o: ['No zone', '1', '2', '3'], d: '1', h: 'A NAT gateway is zonal or regional; its public IP must use the same zone.' },
    { k: 'idle', l: 'TCP idle timeout (minutes)', t: 'number', d: 4 },
    { k: 'subnets', l: 'Attach to subnets', t: 'multi', o: ['app', 'data', 'aks', 'appsvc'], d: 'app, data' },
  ],
  gen(c, x) {
    const plan = x.has('subnet') ? subnetPlan(subnetFlags(x.cfgOf('subnet'), x), x.has).map(s => s.key) : null;
    const keys = csv(c.subnets).filter(k => !plan || plan.includes(k));
    if (x.has('aks') && !keys.includes('aks') && (!plan || plan.includes('aks'))) keys.push('aks');
    const zones = c.zone === 'No zone' ? null : `["${c.zone}"]`;
    x.v('nat_idle_timeout_minutes', 'number', 'TCP idle timeout for the NAT gateway (4-120)', +c.idle, { condition: 'var.nat_idle_timeout_minutes >= 4 && var.nat_idle_timeout_minutes <= 120', error: 'Use 4 to 120 minutes.' });
    x.o('nat_public_ip', 'azurerm_public_ip.nat.ip_address', 'Outbound public IP of the NAT gateway');
    return [
      R('resource "azurerm_public_ip" "nat"', ['name = ' + x.n('pip', 'nat'), ...x.rgArgs('networking'), 'allocation_method = "Static"', 'sku = "Standard"', zones ? 'zones = ' + zones : null, '', x.tags]),
      R('resource "azurerm_nat_gateway" "main"', ['name = ' + x.n('ng'), ...x.rgArgs('networking'), 'sku_name = "Standard"', 'idle_timeout_in_minutes = var.nat_idle_timeout_minutes', zones ? 'zones = ' + zones : null, '', x.tags]),
      R('resource "azurerm_nat_gateway_public_ip_association" "main"', ['nat_gateway_id = azurerm_nat_gateway.main.id', 'public_ip_address_id = azurerm_public_ip.nat.id']),
      R('resource "azurerm_subnet_nat_gateway_association" "this"', ['for_each = ' + x.subnetIdMap(keys, 'nat_subnet_ids', 'send outbound traffic through the NAT gateway'), '', 'subnet_id = each.value', 'nat_gateway_id = azurerm_nat_gateway.main.id']),
    ].join('\n\n');
  },
});
