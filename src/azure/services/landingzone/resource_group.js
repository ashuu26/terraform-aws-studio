'use strict';

S({
  id: 'resource_group', name: 'Resource Group', cat: 'landingzone', diff: 'Beginner', file: 'resource_groups',
  res: ['azurerm_resource_group'], kw: 'rg resource group container lifecycle',
  azdoc: MS + 'azure-resource-manager/management/manage-resource-groups-portal',
  desc: 'A logical container that holds related resources sharing one lifecycle, access policy and region of metadata.',
  use: 'Every Azure resource lives in exactly one resource group. Group by lifecycle: what you deploy and delete together.',
  fields: [
    { k: 'layout', l: 'Layout', t: 'select', o: ['Single resource group', 'One per workload layer'], d: 'Single resource group', h: 'Per layer creates network, app, data and ops groups. Each service lands in the group for its category.' },
  ],
  assume: ['Group names follow rg-<project>-<environment>[-<layer>].', 'Every resource in the project is placed in one of these groups.'],
  guide: ['Assign RBAC at resource group scope for workload teams; keep subscription-level Owner rare.', 'Use a CanNotDelete lock on production groups (see Resource Locks).'],
  gen(c, x) {
    if (c.layout === 'One per workload layer') {
      const g = x.g, m = {};
      for (const l of ['network', 'app', 'data', 'ops']) m[l] = `rg-${g.project}-${g.env}-${l}`;
      x.v('resource_groups', 'map(string)', 'Resource group name per workload layer (network, app, data, ops)', m, { condition: 'alltrue([for k in ["network", "app", "data", "ops"] : contains(keys(var.resource_groups), k)])', error: 'resource_groups must define network, app, data and ops.' });
      x.o('resource_group_names', '{ for k, rg in azurerm_resource_group.layer : k => rg.name }', 'Resource group name per layer');
      x.o('resource_group_ids', '{ for k, rg in azurerm_resource_group.layer : k => rg.id }', 'Resource group ID per layer');
      return R('resource "azurerm_resource_group" "layer"', ['for_each = var.resource_groups', '', 'name = each.value', 'location = var.location', '', 'tags = merge(local.common_tags, { Layer = each.key })']);
    }
    x.v('resource_group_name', 'string', 'Name of the Azure Resource Group', `rg-${x.g.project}-${x.g.env}`, { condition: 'can(regex("^[-\\\\w._()]{1,89}[-\\\\w_()]$", var.resource_group_name))', error: 'Resource group names are 1-90 characters: letters, digits, underscores, hyphens, periods and parentheses, not ending in a period.' });
    x.o('resource_group_name', 'azurerm_resource_group.main.name', 'Name of the Azure Resource Group');
    x.o('resource_group_id', 'azurerm_resource_group.main.id', 'ID of the Azure Resource Group');
    return R('resource "azurerm_resource_group" "main"', ['name = var.resource_group_name', 'location = var.location', '', x.tags]);
  },
});
