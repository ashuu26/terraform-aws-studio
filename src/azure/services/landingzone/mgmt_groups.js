'use strict';

S({
  id: 'mgmt_groups', name: 'Management Groups', cat: 'landingzone', diff: 'Advanced', file: 'management_groups',
  res: ['azurerm_management_group', 'azurerm_management_group_subscription_association', 'azurerm_subscription', 'data.azurerm_subscription'],
  kw: 'management group hierarchy tenant root landing zone alz caf subscription organization enterprise',
  azdoc: MS + 'governance/management-groups/overview',
  desc: 'A management group hierarchy under the tenant root group, with subscriptions placed into it.',
  use: 'Apply policy and RBAC once at a management group, and every subscription below inherits it.',
  suggest: () => ['policy', 'rbac'],
  fields: [
    { k: 'model', l: 'Landing zone type', t: 'select', o: ['Enterprise', 'Standard'], d: 'Enterprise', h: 'Enterprise: Platform (Management, Connectivity, Identity), Landing Zones (Corp, Online), Sandbox, Decommissioned. Standard: Production, Non-Production, Sandbox.' },
    { k: 'root_id', l: 'Intermediate root ID', t: 'text', d: 'contoso', h: 'Lowercase ID of the top management group you own. Child IDs are prefixed with it.' },
    { k: 'root_name', l: 'Intermediate root display name', t: 'text', d: 'Contoso' },
    { k: 'place_current', l: 'Place the current subscription in', t: 'select', o: ['Do not move it', 'corp', 'online', 'management', 'connectivity', 'identity', 'prod', 'nonprod', 'sandbox'], d: 'Do not move it', h: 'Moving a subscription changes which policies and roles it inherits.' },
    { k: 'create_subs', l: 'Create subscriptions with subscription aliases', t: 'bool', d: false, h: 'Needs a billing account role (EA, MCA or MPA). Off by default.' },
    { k: 'note', t: 'note', l: 'Management group operations need tenant-level permissions (for example Management Group Contributor at the tenant root) and a subscription that has registered Microsoft.Management.', level: 'warn' },
  ],
  assume: ['The hierarchy hangs off the Tenant Root Group, which Azure creates for you.', 'Additional subscriptions are placed with var.subscription_placement (subscription ID to management group key).'],
  guide: ['Keep the hierarchy shallow (3-4 levels). Azure allows six levels below the root.', 'Assign policy at the intermediate root, not the Tenant Root Group, so you can test changes in a second hierarchy.'],
  gen(c, x) {
    const m = MG_MODELS[c.model] || MG_MODELS.Enterprise;
    const keys = mgKeys(c.model);
    x.v('mg_root_id', 'string', 'ID of the intermediate root management group (lowercase, no spaces)', c.root_id, { condition: 'can(regex("^[a-z0-9][a-z0-9-]{1,40}$", var.mg_root_id))', error: 'mg_root_id must be lowercase letters, digits and hyphens.' });
    x.v('mg_root_display_name', 'string', 'Display name of the intermediate root management group', c.root_name);
    x.v('subscription_placement', 'map(string)', `Subscription IDs (GUIDs) to place, mapped to a management group key: ${keys.join(', ')}`, {}, { condition: `alltrue([for mg in values(var.subscription_placement) : contains(${hv(keys)}, mg)])`, error: 'Each value must be one of the management group keys.' });
    x.local('mg_level1', hv(m.level1));
    if (Object.keys(m.level2).length) x.local('mg_level2', hv(Object.fromEntries(Object.entries(m.level2).map(([k, [p, n]]) => [k, { parent: p, display_name: n }]))));
    const parts = [
      '# The Tenant Root Group is the implicit parent of the intermediate root.',
      R('resource "azurerm_management_group" "root"', ['name = var.mg_root_id', 'display_name = var.mg_root_display_name']),
      R('resource "azurerm_management_group" "level1"', ['for_each = local.mg_level1', '', 'name = "${var.mg_root_id}-${each.key}"', 'display_name = each.value', 'parent_management_group_id = azurerm_management_group.root.id']),
    ];
    if (Object.keys(m.level2).length) parts.push(R('resource "azurerm_management_group" "level2"', ['for_each = local.mg_level2', '', 'name = "${var.mg_root_id}-${each.key}"', 'display_name = each.value.display_name', 'parent_management_group_id = azurerm_management_group.level1[each.value.parent].id']));
    const mgIdMap = Object.keys(m.level2).length ? 'merge(\n  { for k, mg in azurerm_management_group.level1 : k => mg.id },\n  { for k, mg in azurerm_management_group.level2 : k => mg.id },\n)' : '{ for k, mg in azurerm_management_group.level1 : k => mg.id }';
    x.local('mg_ids', mgIdMap);
    parts.push('# A subscription belongs to exactly one management group. Associating it moves it.', R('resource "azurerm_management_group_subscription_association" "placement"', ['for_each = var.subscription_placement', '', 'management_group_id = local.mg_ids[each.value]', 'subscription_id = "/subscriptions/${each.key}"']));
    if (c.place_current !== 'Do not move it' && keys.includes(c.place_current)) {
      parts.push(R('resource "azurerm_management_group_subscription_association" "current"', [`management_group_id = ${mgAddr(c.model, c.place_current)}.id`, `subscription_id = ${x.sub()}.id`]));
    } else if (c.place_current !== 'Do not move it') x.note(`"${c.place_current}" is not part of the ${c.model} hierarchy, so the current subscription is not moved.`);
    if (c.create_subs) {
      x.v('billing_scope_id', 'string', 'Billing scope for new subscriptions, for example an MCA invoice section or EA enrollment account resource ID');
      x.v('new_subscriptions', 'map(object({ management_group = string, workload = optional(string, "Production") }))', 'Subscriptions to create, keyed by display name', { [`sub-${x.g.project}-${x.g.env}`]: { management_group: keys.includes('corp') ? 'corp' : 'nonprod' } });
      parts.push('# Subscription aliases create subscriptions. Destroying the alias cancels the subscription (Azure keeps it disabled for a grace period).',
        R('resource "azurerm_subscription" "this"', ['for_each = var.new_subscriptions', '', 'alias = each.key', 'subscription_name = each.key', 'billing_scope_id = var.billing_scope_id', 'workload = each.value.workload', '', x.tags]),
        R('resource "azurerm_management_group_subscription_association" "new"', ['for_each = var.new_subscriptions', '', 'management_group_id = local.mg_ids[each.value.management_group]', 'subscription_id = "/subscriptions/${azurerm_subscription.this[each.key].subscription_id}"']));
      x.o('new_subscription_ids', '{ for k, s in azurerm_subscription.this : k => s.subscription_id }', 'IDs of the subscriptions created by alias');
    }
    x.o('management_group_root_id', 'azurerm_management_group.root.id', 'Resource ID of the intermediate root management group');
    x.o('management_group_ids', 'local.mg_ids', 'Resource ID of each child management group');
    return parts.join('\n\n');
  },
});
