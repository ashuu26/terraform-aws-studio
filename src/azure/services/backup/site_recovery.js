'use strict';

S({
  id: 'site_recovery', name: 'Azure Site Recovery', cat: 'backup', diff: 'Advanced', file: 'site_recovery',
  res: ['azurerm_site_recovery_fabric', 'azurerm_recovery_services_vault', 'azurerm_resource_group', 'azurerm_site_recovery_protection_container', 'azurerm_site_recovery_replication_policy', 'azurerm_site_recovery_protection_container_mapping', 'azurerm_site_recovery_replication_recovery_plan'],
  deps: ['resource_group'], kw: 'site recovery asr disaster recovery dr replication failover recovery plan',
  azdoc: MS + 'site-recovery/site-recovery-overview',
  suggest: () => ['vm'],
  desc: 'Azure-to-Azure disaster recovery scaffolding: a vault in the DR region, fabrics, protection containers, a replication policy, a container mapping and a recovery plan.',
  use: 'Fail VMs over to another region with an ordered recovery plan.',
  fields: [
    { k: 'dr_region', l: 'Disaster recovery region (blank = paired region)', t: 'text', d: '' },
    { k: 'retention', l: 'Recovery point retention (hours)', t: 'number', d: 24 },
    { k: 'app_consistent', l: 'App-consistent snapshot frequency (hours)', t: 'number', d: 4 },
  ],
  assume: ['Replicating individual VMs (azurerm_site_recovery_replicated_vm) needs a target VNet, cache storage account and disk mapping per VM; add it per VM once the DR network exists.'],
  gen(c, x) {
    const dr = c.dr_region || REGION_PAIR[x.g.region] || 'eastasia';
    x.v('dr_location', 'string', 'Region that VMs fail over to', dr);
    x.o('site_recovery_vault_id', 'azurerm_recovery_services_vault.dr.id', 'ID of the Site Recovery vault in the DR region');
    const v = ['resource_group_name = azurerm_resource_group.dr.name', 'recovery_vault_name = azurerm_recovery_services_vault.dr.name'];
    return [
      '# Site Recovery vaults live in the target (DR) region.',
      R('resource "azurerm_resource_group" "dr"', ['name = "rg-${local.name_prefix}-dr"', 'location = var.dr_location', '', x.tags]),
      R('resource "azurerm_recovery_services_vault" "dr"', ['name = ' + x.n('rsv', 'dr'), 'resource_group_name = azurerm_resource_group.dr.name', 'location = azurerm_resource_group.dr.location', 'sku = "Standard"', '', x.tags]),
      R('resource "azurerm_site_recovery_fabric" "primary"', ['name = "fabric-primary"', ...v, 'location = var.location']),
      R('resource "azurerm_site_recovery_fabric" "secondary"', ['name = "fabric-secondary"', ...v, 'location = var.dr_location']),
      R('resource "azurerm_site_recovery_protection_container" "primary"', ['name = "container-primary"', ...v, 'recovery_fabric_name = azurerm_site_recovery_fabric.primary.name']),
      R('resource "azurerm_site_recovery_protection_container" "secondary"', ['name = "container-secondary"', ...v, 'recovery_fabric_name = azurerm_site_recovery_fabric.secondary.name']),
      R('resource "azurerm_site_recovery_replication_policy" "main"', ['name = "policy-a2a"', ...v, `recovery_point_retention_in_minutes = ${+c.retention * 60}`, `application_consistent_snapshot_frequency_in_minutes = ${+c.app_consistent * 60}`]),
      R('resource "azurerm_site_recovery_protection_container_mapping" "main"', ['name = "mapping-primary-to-secondary"', ...v, 'recovery_fabric_name = azurerm_site_recovery_fabric.primary.name', 'recovery_source_protection_container_name = azurerm_site_recovery_protection_container.primary.name', 'recovery_target_protection_container_id = azurerm_site_recovery_protection_container.secondary.id', 'recovery_replication_policy_id = azurerm_site_recovery_replication_policy.main.id']),
      R('resource "azurerm_site_recovery_replication_recovery_plan" "main"', ['name = "plan-${local.name_prefix}"', 'recovery_vault_id = azurerm_recovery_services_vault.dr.id', 'source_recovery_fabric_id = azurerm_site_recovery_fabric.primary.id', 'target_recovery_fabric_id = azurerm_site_recovery_fabric.secondary.id', '',
        B('shutdown_recovery_group', []), '', B('failover_recovery_group', []), '', B('boot_recovery_group', [])]),
    ].join('\n\n');
  },
});
