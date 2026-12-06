'use strict';

S({
  id: 'expressroute', name: 'ExpressRoute Circuit', cat: 'networking', diff: 'Advanced', file: 'expressroute',
  res: ['azurerm_express_route_circuit'], deps: ['resource_group'], kw: 'expressroute private connection hybrid circuit peering provider',
  azdoc: MS + 'expressroute/expressroute-introduction',
  desc: 'A private, provider-delivered circuit to Microsoft. Peerings and a gateway connection follow once the provider provisions it.',
  use: 'Predictable, private bandwidth from a data centre to Azure that does not cross the internet.',
  fields: [
    { k: 'provider', l: 'Service provider', t: 'text', d: 'Equinix' },
    { k: 'location', l: 'Peering location', t: 'text', d: 'Singapore' },
    { k: 'bandwidth', l: 'Bandwidth (Mbps)', t: 'select', o: ['50', '100', '200', '500', '1000', '2000'], d: '50' },
    { k: 'tier', l: 'SKU tier', t: 'select', o: ['Standard', 'Premium', 'Local'], d: 'Standard' },
  ],
  assume: ['Peerings (azurerm_express_route_circuit_peering) and the ExpressRoute gateway connection are added after the provider provisions the circuit.'],
  gen(c, x) {
    x.v('er_service_provider', 'string', 'ExpressRoute connectivity provider name as listed by Azure', c.provider);
    x.v('er_peering_location', 'string', 'ExpressRoute peering location', c.location);
    x.v('er_bandwidth_mbps', 'number', 'Circuit bandwidth in Mbps', +c.bandwidth);
    x.o('er_service_key', 'azurerm_express_route_circuit.main.service_key', 'Service key to give the connectivity provider', true);
    return R('resource "azurerm_express_route_circuit" "main"', ['name = ' + x.n('erc'), ...x.hubArgs(), 'service_provider_name = var.er_service_provider', 'peering_location = var.er_peering_location', 'bandwidth_in_mbps = var.er_bandwidth_mbps', 'allow_classic_operations = false', '',
      B('sku', [`tier = "${c.tier}"`, 'family = "MeteredData"']), '', x.tags]);
  },
});
