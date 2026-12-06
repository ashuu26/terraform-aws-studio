'use strict';

S({
  id: 'policy', name: 'Azure Policy', cat: 'landingzone', diff: 'Advanced', file: 'policy',
  res: ['azurerm_policy_definition', 'azurerm_management_group_policy_set_definition', 'azurerm_policy_set_definition', 'azurerm_management_group_policy_assignment', 'azurerm_subscription_policy_assignment', 'azurerm_role_assignment', 'data.azurerm_policy_definition_built_in', 'data.azurerm_policy_set_definition'],
  kw: 'policy governance initiative definition assignment compliance allowed locations tags deny audit modify mcsb',
  azdoc: MS + 'governance/policy/overview',
  desc: 'Guardrails: a custom definition, a governance initiative, and assignments for locations, tags, storage and the Microsoft cloud security benchmark.',
  use: 'Deny deployments outside approved regions, require tags, and audit security posture across every subscription.',
  suggest: (c, has) => has('mgmt_groups') ? [] : ['mgmt_groups'],
  fields: [
    { k: 'locations', l: 'Allowed locations', t: 'list', d: 'southeastasia, eastasia', h: 'Comma-separated region names. Deployments elsewhere are denied.' },
    { k: 'tags', l: 'Required tags on resource groups', t: 'list', d: 'Environment, Owner', h: 'Resource groups must carry these tags; resources inherit them when missing.' },
    { k: 'env_values', l: 'Allowed Environment tag values', t: 'list', d: 'dev, test, prod' },
    { k: 'inherit', l: 'Inherit required tags from the resource group (Modify effect)', t: 'bool', d: true, h: 'Creates a managed identity per assignment with Contributor at the scope.' },
    { k: 'mcsb', l: 'Assign the Microsoft cloud security benchmark (audit)', t: 'bool', d: true },
    { k: 'storage', l: 'Storage guardrails', t: 'select', o: ['Audit', 'Deny', 'Off'], d: 'Audit', h: 'Secure transfer required and public network access disallowed.' },
    { k: 'nic_public_ip', l: 'Deny public IPs on network interfaces', t: 'bool', d: false },
    { k: 'vm_skus', l: 'Allowed VM sizes (blank = no restriction)', t: 'list', d: '' },
  ],
  assume: ['Built-in definitions are looked up by their fixed GUIDs, so renamed display names do not break the code.', 'Assignments target the intermediate root management group when Management Groups is selected; otherwise the current subscription.'],
  guide: ['Roll out new Deny policies with enforce = false (DoNotEnforce) first, check compliance, then enforce.', 'Modify and DeployIfNotExists assignments need a managed identity and a role assignment, or remediation fails.'],
  gen(c, x) {
    const sc = x.scope(), mg = sc.kind === 'mg';
    const parts = [];
    const tagsList = csv(c.tags);
    x.v('policy_allowed_locations', 'list(string)', 'Regions where resources may be deployed', csv(c.locations), { condition: 'length(var.policy_allowed_locations) > 0', error: 'Allow at least one location.' });
    x.v('policy_required_tags', 'list(string)', 'Tags every resource group must carry', tagsList);
    x.v('policy_allowed_environments', 'list(string)', 'Allowed values for the Environment tag', csv(c.env_values));
    const builtins = ['allowed_locations', 'allowed_locations_rg', 'require_tag_rg'];
    if (c.inherit && tagsList.length) builtins.push('inherit_tag');
    if (c.storage !== 'Off') builtins.push('storage_https', 'storage_public');
    if (c.nic_public_ip) builtins.push('nic_public_ip');
    if (csv(c.vm_skus).length) builtins.push('vm_skus');
    parts.push('# Built-in definitions by GUID (display name in the comment).');
    for (const b of builtins) parts.push(`# ${BUILTIN_POLICY[b][1]}\n` + R(`data "azurerm_policy_definition_built_in" "${b}"`, [`name = "${BUILTIN_POLICY[b][0]}"`]));
    if (c.mcsb) parts.push(`# ${MCSB_INITIATIVE[1]} (built-in initiative)\n` + R('data "azurerm_policy_set_definition" "mcsb"', [`name = "${MCSB_INITIATIVE[0]}"`]));

    // Custom definition
    parts.push('# A custom policy definition: the Environment tag, when present, must use an approved value.',
      R('resource "azurerm_policy_definition" "environment_tag_values"', [
        'name = "${local.name_prefix}-env-tag-values"', 'display_name = "Environment tag must use an approved value"', 'description = "Denies resources whose Environment tag is not in the allowed list."',
        'policy_type = "Custom"', 'mode = "Indexed"', mg ? 'management_group_id = azurerm_management_group.root.id' : null, '',
        'metadata = jsonencode({\n  category = "Tags"\n  version  = "1.0.0"\n})', '',
        'parameters = jsonencode({\n  allowedValues = {\n    type     = "Array"\n    metadata = { displayName = "Allowed Environment values" }\n  }\n})', '',
        'policy_rule = jsonencode({\n  "if" = {\n    allOf = [\n      { field = "tags[\'Environment\']", exists = "true" },\n      { field = "tags[\'Environment\']", notIn = "[parameters(\'allowedValues\')]" },\n    ]\n  }\n  "then" = { effect = "deny" }\n})',
      ]));

    // Initiative
    const setType = mg ? 'azurerm_management_group_policy_set_definition' : 'azurerm_policy_set_definition';
    parts.push('# An initiative (policy set) groups related definitions so they are assigned and reported together.',
      R(`resource "${setType}" "governance"`, [
        'name = "${local.name_prefix}-governance"', 'display_name = "Governance baseline (${local.name_prefix})"', 'policy_type = "Custom"', mg ? 'management_group_id = azurerm_management_group.root.id' : null, '',
        'parameters = jsonencode({\n  allowedLocations = {\n    type     = "Array"\n    metadata = { displayName = "Allowed locations", strongType = "location" }\n  }\n  allowedEnvironments = {\n    type     = "Array"\n    metadata = { displayName = "Allowed Environment tag values" }\n  }\n})', '',
        B('policy_definition_reference', ['policy_definition_id = data.azurerm_policy_definition_built_in.allowed_locations.id', 'reference_id = "allowedLocations"', 'parameter_values = jsonencode({\n  listOfAllowedLocations = { value = "[parameters(\'allowedLocations\')]" }\n})']),
        B('policy_definition_reference', ['policy_definition_id = data.azurerm_policy_definition_built_in.allowed_locations_rg.id', 'reference_id = "allowedLocationsResourceGroups"', 'parameter_values = jsonencode({\n  listOfAllowedLocations = { value = "[parameters(\'allowedLocations\')]" }\n})']),
        B('policy_definition_reference', ['policy_definition_id = azurerm_policy_definition.environment_tag_values.id', 'reference_id = "environmentTagValues"', 'parameter_values = jsonencode({\n  allowedValues = { value = "[parameters(\'allowedEnvironments\')]" }\n})']),
        B('dynamic "policy_definition_reference"', ['for_each = toset(var.policy_required_tags)', '', B('content', ['policy_definition_id = data.azurerm_policy_definition_built_in.require_tag_rg.id', 'reference_id = "requireTag${replace(policy_definition_reference.value, " ", "")}"', 'parameter_values = jsonencode({\n  tagName = { value = policy_definition_reference.value }\n})'])]),
      ]));

    // Assignments
    const scopeArg = mg ? 'management_group_id = azurerm_management_group.root.id' : `subscription_id = ${sc.id}`;
    const aType = mg ? 'azurerm_management_group_policy_assignment' : 'azurerm_subscription_policy_assignment';
    const assign = (local, name, display, def, extra) => R(`resource "${aType}" "${local}"`, [name, `display_name = "${display}"`, scopeArg, `policy_definition_id = ${def}`, ...(extra || [])]);
    parts.push(`# Assignments apply definitions to ${sc.label}. Management group assignment names are limited to 24 characters.`,
      assign('governance', 'name = "gov-baseline"', 'Governance baseline', `${setType}.governance.id`, ['', 'parameters = jsonencode({\n  allowedLocations    = { value = var.policy_allowed_locations }\n  allowedEnvironments = { value = var.policy_allowed_environments }\n})', '', B('non_compliance_message', ['content = "Deploy only to approved regions, tag resource groups and use an approved Environment value."'])]));
    if (c.mcsb) parts.push(assign('mcsb', 'name = "mcsb-audit"', 'Microsoft cloud security benchmark', 'data.azurerm_policy_set_definition.mcsb.id'));
    if (c.storage !== 'Off') {
      parts.push(assign('storage_https', 'name = "storage-https"', 'Secure transfer to storage accounts', 'data.azurerm_policy_definition_built_in.storage_https.id', ['', `parameters = jsonencode({ effect = { value = "${c.storage}" } })`]));
      parts.push(assign('storage_public', 'name = "storage-no-public"', 'Storage public network access disallowed', 'data.azurerm_policy_definition_built_in.storage_public.id', ['', `parameters = jsonencode({ effect = { value = "${c.storage}" } })`]));
    }
    if (c.nic_public_ip) parts.push(assign('nic_public_ip', 'name = "deny-nic-public-ip"', 'Network interfaces should not have public IPs', 'data.azurerm_policy_definition_built_in.nic_public_ip.id'));
    if (csv(c.vm_skus).length) {
      x.v('policy_allowed_vm_skus', 'list(string)', 'VM sizes that may be deployed', csv(c.vm_skus));
      parts.push(assign('vm_skus', 'name = "allowed-vm-skus"', 'Allowed virtual machine size SKUs', 'data.azurerm_policy_definition_built_in.vm_skus.id', ['', 'parameters = jsonencode({ listOfAllowedSKUs = { value = var.policy_allowed_vm_skus } })']));
    }
    if (c.inherit && tagsList.length) {
      parts.push('# Modify policies change resources, so each assignment gets a managed identity and a role to do it.',
        R(`resource "${aType}" "inherit_tag"`, ['for_each = toset(var.policy_required_tags)', '', 'name = substr("inherit-${lower(replace(each.value, " ", ""))}", 0, 24)', 'display_name = "Inherit ${each.value} tag from the resource group"', scopeArg, 'policy_definition_id = data.azurerm_policy_definition_built_in.inherit_tag.id', 'location = var.location', '', 'parameters = jsonencode({ tagName = { value = each.value } })', '', B('identity', ['type = "SystemAssigned"'])]),
        '# The built-in definition lists Contributor as the role its Modify effect needs.',
        R('resource "azurerm_role_assignment" "policy_inherit_tag"', [`for_each = ${aType}.inherit_tag`, '', `scope = ${sc.id}`, 'role_definition_name = "Contributor"', 'principal_id = each.value.identity[0].principal_id', 'principal_type = "ServicePrincipal"']));
    }
    x.o('policy_initiative_id', `${setType}.governance.id`, 'ID of the governance initiative');
    x.o('policy_assignment_id', `${aType}.governance.id`, 'ID of the governance initiative assignment');
    return parts.join('\n\n');
  },
});
