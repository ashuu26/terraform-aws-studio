'use strict';

S({
  id: 'private_dns', name: 'Private DNS Zone', cat: 'networking', diff: 'Intermediate', file: 'private_dns',
  res: ['azurerm_private_dns_zone', 'azurerm_private_dns_zone_virtual_network_link'],
  deps: ['vnet'], kw: 'private dns zone privatelink resolution vnet link',
  azdoc: MS + 'dns/private-dns-overview',
  desc: 'The privatelink.* zones your private endpoints and private databases need, linked to the VNet (and hub).',
  use: 'Make mystorage.blob.core.windows.net resolve to a private IP from inside the VNet.',
  assume: ['Zones are derived from the selected services; the zone names come from Microsoft\'s private endpoint DNS table.', 'With nothing that needs a zone selected, a privatelink.blob.core.windows.net zone is created as a starting point.'],
  gen(c, x) {
    let z = dnsZonesFor(x);
    if (!Object.keys(z).length) z = { blob: '"privatelink.blob.core.windows.net"' };
    x.local('private_dns_zones', '{\n' + Object.entries(z).map(([k, v]) => `  ${k} = ${v}`).join('\n') + '\n}');
    x.o('private_dns_zone_ids', '{ for k, z in azurerm_private_dns_zone.this : k => z.id }', 'Private DNS zone IDs keyed by service');
    const parts = [
      R('resource "azurerm_private_dns_zone" "this"', ['for_each = local.private_dns_zones', '', 'name = each.value', 'resource_group_name = ' + x.rg('networking').name, '', x.tags]),
      R('resource "azurerm_private_dns_zone_virtual_network_link" "spoke"', ['for_each = azurerm_private_dns_zone.this', '', 'name = "link-${each.key}-spoke"', 'private_dns_zone_id = each.value.id', 'virtual_network_id = ' + x.vnetId(), 'registration_enabled = false', '', x.tags]),
    ];
    if (x.has('hub_spoke')) parts.push(R('resource "azurerm_private_dns_zone_virtual_network_link" "hub"', ['for_each = azurerm_private_dns_zone.this', '', 'name = "link-${each.key}-hub"', 'private_dns_zone_id = each.value.id', 'virtual_network_id = azurerm_virtual_network.hub.id', 'registration_enabled = false', '', x.tags]));
    return parts.join('\n\n');
  },
});
