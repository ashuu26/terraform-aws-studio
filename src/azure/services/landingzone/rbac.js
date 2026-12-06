'use strict';

S({
  id: 'rbac', name: 'Role-Based Access Control', cat: 'landingzone', diff: 'Intermediate', file: 'rbac',
  res: ['azurerm_role_definition', 'azurerm_role_assignment'],
  kw: 'rbac iam role assignment custom role entra permissions least privilege access',
  azdoc: MS + 'role-based-access-control/overview',
  desc: 'Role assignments for Microsoft Entra groups, plus an optional least-privilege custom role.',
  use: 'Give a platform team Contributor on a landing zone and an operations group a custom "VM Operator" role.',
  fields: [
    { k: 'scope', l: 'Assignment scope', t: 'select', o: ['Resource group', 'Subscription', 'Management group'], d: 'Resource group', h: 'Management group falls back to the subscription when Management Groups is not selected.' },
    { k: 'custom_role', l: 'Create a custom "VM Operator" role', t: 'bool', d: true, h: 'Start, restart and deallocate VMs, nothing else.' },
    { k: 'note', t: 'note', l: 'Principal IDs are Entra object IDs, set in terraform.tfvars. Assign roles to groups, not individual users.' },
  ],
  assume: ['var.role_assignments is empty by default. Fill it with group object IDs and built-in role names.'],
  guide: ['Prefer built-in roles. Custom roles need maintenance when Azure adds actions.', 'Use Privileged Identity Management for standing Owner or User Access Administrator access.'],
  gen(c, x) {
    let scope;
    if (c.scope === 'Management group' && x.has('mgmt_groups')) scope = 'azurerm_management_group.root.id';
    else if (c.scope === 'Resource group') scope = x.rg('landingzone').id;
    else scope = x.sub() + '.id';
    x.v('role_assignments', 'map(object({\n  role_definition_name = string\n  principal_id         = string\n  principal_type       = optional(string, "Group")\n}))', 'Built-in role assignments, keyed by a short label. principal_id is an Entra object ID.', {}, { condition: 'alltrue([for a in values(var.role_assignments) : contains(["User", "Group", "ServicePrincipal"], a.principal_type)])', error: 'principal_type must be User, Group or ServicePrincipal.' });
    const parts = [R('resource "azurerm_role_assignment" "this"', ['for_each = var.role_assignments', '', `scope = ${scope}`, 'role_definition_name = each.value.role_definition_name', 'principal_id = each.value.principal_id', 'principal_type = each.value.principal_type'])];
    if (c.custom_role) {
      x.v('vm_operator_principal_ids', 'list(string)', 'Entra object IDs (groups) that get the custom VM Operator role', []);
      parts.unshift(R('resource "azurerm_role_definition" "vm_operator"', [
        'name = "VM Operator (${local.name_prefix})"', `scope = ${scope}`, 'description = "Read, start, restart and deallocate virtual machines."', '',
        B('permissions', ['actions = [\n  "Microsoft.Compute/virtualMachines/read",\n  "Microsoft.Compute/virtualMachines/start/action",\n  "Microsoft.Compute/virtualMachines/restart/action",\n  "Microsoft.Compute/virtualMachines/deallocate/action",\n  "Microsoft.Compute/virtualMachines/powerOff/action",\n]', 'not_actions = []']), '',
        `assignable_scopes = [${scope}]`,
      ]));
      parts.push(R('resource "azurerm_role_assignment" "vm_operator"', ['for_each = toset(var.vm_operator_principal_ids)', '', `scope = ${scope}`, 'role_definition_id = azurerm_role_definition.vm_operator.role_definition_resource_id', 'principal_id = each.value', 'principal_type = "Group"']));
      x.o('vm_operator_role_id', 'azurerm_role_definition.vm_operator.role_definition_resource_id', 'Resource ID of the custom VM Operator role');
    }
    return parts.join('\n\n');
  },
});
