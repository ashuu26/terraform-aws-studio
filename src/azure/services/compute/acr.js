'use strict';

S({
  id: 'acr', name: 'Container Registry', cat: 'compute', diff: 'Intermediate', file: 'acr',
  res: ['azurerm_container_registry', 'azurerm_role_assignment'], deps: ['resource_group'], kw: 'acr container registry docker images oci',
  azdoc: MS + 'container-registry/container-registry-intro',
  desc: 'A private OCI registry with the admin user off. AKS and the managed identity pull with Entra ID.',
  use: 'Store and serve container images close to AKS, Container Apps and App Service.',
  fields: [
    { k: 'sku', l: 'SKU', t: 'select', o: ['Basic', 'Standard', 'Premium'], d: 'Premium', h: 'Premium is needed for private endpoints, geo-replication and zone redundancy.' },
    { k: 'geo', l: 'Geo-replicate to the paired region', t: 'bool', d: false, when: c => c.sku === 'Premium' },
  ],
  gen(c, x) {
    const prem = c.sku === 'Premium', pe = x.has('private_endpoint') && prem;
    const pair = REGION_PAIR[x.g.region] || 'eastasia';
    const parts = [R('resource "azurerm_container_registry" "main"', [
      '# Registry names are 5-50 letters and digits, globally unique.', 'name = ' + x.uname('acr', 50, false), ...x.rgArgs('compute'), `sku = "${c.sku}"`, 'admin_enabled = false', 'anonymous_pull_enabled = false',
      prem ? `public_network_access_enabled = ${!pe}` : null, prem ? 'zone_redundancy_enabled = true' : null,
      prem && c.geo ? '' : null, prem && c.geo ? B('georeplications', [`location = "${pair}"`, 'zone_redundancy_enabled = true', 'global_endpoint_routing_enabled = true']) : null, '', x.tags])];
    if (x.uai()) parts.push(R('resource "azurerm_role_assignment" "identity_acr_pull"', ['scope = azurerm_container_registry.main.id', 'role_definition_name = "AcrPull"', `principal_id = ${x.uai()}.principal_id`, 'principal_type = "ServicePrincipal"']));
    x.o('acr_login_server', 'azurerm_container_registry.main.login_server', 'Login server, for example myacr.azurecr.io');
    return parts.join('\n\n');
  },
});
