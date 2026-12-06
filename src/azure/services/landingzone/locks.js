'use strict';

S({
  id: 'locks', name: 'Resource Locks', cat: 'landingzone', diff: 'Beginner', file: 'locks',
  res: ['azurerm_management_lock'], deps: ['resource_group'], kw: 'lock cannotdelete readonly protect delete governance',
  azdoc: MS + 'azure-resource-manager/management/lock-resources',
  desc: 'A CanNotDelete or ReadOnly lock on the project resource groups.',
  use: 'Stop an accidental delete of a production resource group, even by an Owner.',
  fields: [
    { k: 'level', l: 'Lock level', t: 'select', o: ['CanNotDelete', 'ReadOnly'], d: 'CanNotDelete', h: 'ReadOnly also blocks many write operations, such as listing storage keys or scaling. Use it sparingly.' },
  ],
  assume: ['terraform destroy fails while the lock exists. Remove the lock (or this file) first.'],
  gen(c, x) {
    x.v('lock_level', 'string', 'CanNotDelete or ReadOnly', c.level, { condition: 'contains(["CanNotDelete", "ReadOnly"], var.lock_level)', error: 'lock_level must be CanNotDelete or ReadOnly.' });
    const per = x.has('resource_group') && x.cfgOf('resource_group').layout === 'One per workload layer';
    x.o('lock_ids', per ? '{ for k, l in azurerm_management_lock.rg : k => l.id }' : 'azurerm_management_lock.rg.id', 'ID of each resource lock');
    if (per) return R('resource "azurerm_management_lock" "rg"', ['for_each = azurerm_resource_group.layer', '', 'name = "lock-${each.value.name}"', 'scope = each.value.id', 'lock_level = var.lock_level', 'notes = "Managed by Terraform. Remove the lock before deleting this resource group."']);
    return R('resource "azurerm_management_lock" "rg"', ['name = "lock-${local.name_prefix}"', `scope = ${x.rg('landingzone').id}`, 'lock_level = var.lock_level', 'notes = "Managed by Terraform. Remove the lock before deleting this resource group."']);
  },
});
