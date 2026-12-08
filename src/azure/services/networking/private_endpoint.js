'use strict';

S({
  id: 'private_endpoint', name: 'Private Endpoint', cat: 'networking', diff: 'Intermediate', file: 'private_endpoint',
  res: ['azurerm_private_endpoint'], deps: ['subnet', 'private_dns'], kw: 'private endpoint private link paas no public access',
  azdoc: MS + 'private-link/private-endpoint-overview',
  desc: 'A private IP in the endpoints subnet for each selected PaaS service, registered in its private DNS zone.',
  use: 'Reach Storage, SQL, Cosmos DB and others over the VNet only, with public network access turned off.',
  assume: ['Services with a private endpoint set public network access to disabled.', 'One endpoint per service and sub-resource (blob, file, sqlServer, Sql, registry, sites).'],
  gen(c, x) {
    const t = peTargets(x.has, x);
    if (!t.length) { x.note('No supported PaaS service is selected, so no private endpoint was generated.'); return '# No supported PaaS service is selected yet: choose Storage, SQL, Cosmos DB, Container Registry, Managed Redis, Web App or Function App.\n'; }
    const seen = new Set();
    return t.map(([key, sub, zone, , target, svc]) => {
      const zoneId = x.dnsZoneId(zone, sub);
      seen.add(key);
      x.o(`pe_${key}_ip`, `azurerm_private_endpoint.${key}.private_service_connection[0].private_ip_address`, `Private IP of the ${SVC[svc].name} endpoint`);
      return R(`resource "azurerm_private_endpoint" "${key}"`, ['name = ' + x.n('pep', key.replace(/_/g, '-')), ...x.rgArgs('networking'), 'subnet_id = ' + x.subnetId('endpoints'), 'custom_network_interface_name = ' + x.n('nic-pep', key.replace(/_/g, '-')), '',
        B('private_service_connection', [`name = "psc-${key.replace(/_/g, '-')}"`, `private_connection_resource_id = ${target}`, `subresource_names = ["${sub}"]`, 'is_manual_connection = false']), '',
        B('private_dns_zone_group', ['name = "default"', `private_dns_zone_ids = [${zoneId}]`]), '', x.tags]);
    }).join('\n\n');
  },
});
