'use strict';

S({
  id: 'diagnostics', name: 'Diagnostic Settings', cat: 'monitoring', diff: 'Intermediate', file: 'diagnostic_settings',
  res: ['azurerm_monitor_diagnostic_setting', 'data.azurerm_monitor_diagnostic_categories', 'data.azurerm_subscription'], deps: ['log_analytics'],
  kw: 'diagnostic settings logs metrics activity log audit categories',
  azdoc: MS + 'azure-monitor/essentials/diagnostic-settings',
  desc: 'Sends every selected resource\'s logs and metrics, plus the subscription Activity Log, to Log Analytics.',
  use: 'Resource logs are off by default in Azure; this turns them on consistently.',
  fields: [
    { k: 'resources', l: 'Resource logs and metrics for selected services', t: 'bool', d: true },
    { k: 'activity', l: 'Subscription Activity Log', t: 'bool', d: true },
  ],
  assume: ['Log categories are read from data.azurerm_monitor_diagnostic_categories, so each resource gets exactly the categories it supports (allLogs where available).'],
  gen(c, x) {
    const law = x.lawOrVar();
    const t = diagTargets(x);
    const parts = [];
    if (c.resources && t.length) {
      x.o('diagnostic_setting_ids', '{ for k, d in azurerm_monitor_diagnostic_setting.this : k => d.id }', 'Diagnostic setting ID per resource');
      x.local('diagnostic_targets', '{\n' + t.map(([k, v]) => `  ${k} = ${v}`).join('\n') + '\n}');
      parts.push('# Ask Azure which log categories and metrics each resource supports.',
        R('data "azurerm_monitor_diagnostic_categories" "this"', ['for_each = local.diagnostic_targets', '', 'resource_id = each.value']),
        R('resource "azurerm_monitor_diagnostic_setting" "this"', ['for_each = local.diagnostic_targets', '', 'name = "diag-to-law"', 'target_resource_id = each.value', `log_analytics_workspace_id = ${law}`, '',
          '# Prefer the allLogs category group; fall back to individual categories.',
          B('dynamic "enabled_log"', ['for_each = contains(data.azurerm_monitor_diagnostic_categories.this[each.key].log_category_groups, "allLogs") ? ["allLogs"] : []', '', B('content', ['category_group = enabled_log.value'])]), '',
          B('dynamic "enabled_log"', ['for_each = contains(data.azurerm_monitor_diagnostic_categories.this[each.key].log_category_groups, "allLogs") ? [] : data.azurerm_monitor_diagnostic_categories.this[each.key].log_category_types', '', B('content', ['category = enabled_log.value'])]), '',
          B('dynamic "enabled_metric"', ['for_each = data.azurerm_monitor_diagnostic_categories.this[each.key].metrics', '', B('content', ['category = enabled_metric.value'])])]));
    } else if (c.resources) x.note('No selected service supports resource diagnostic settings yet, so only the Activity Log is exported.');
    if (c.activity) {
      x.o('activity_log_diagnostic_setting_id', 'azurerm_monitor_diagnostic_setting.activity_log.id', 'ID of the Activity Log export');
      x.v('activity_log_categories', 'list(string)', 'Activity Log categories exported to Log Analytics', ['Administrative', 'Security', 'ServiceHealth', 'Alert', 'Recommendation', 'Policy', 'Autoscale', 'ResourceHealth']);
      parts.push('# The Activity Log is a subscription-level diagnostic setting.',
        R('resource "azurerm_monitor_diagnostic_setting" "activity_log"', ['name = "activity-to-law"', `target_resource_id = ${x.sub()}.id`, `log_analytics_workspace_id = ${law}`, '', B('dynamic "enabled_log"', ['for_each = toset(var.activity_log_categories)', '', B('content', ['category = enabled_log.value'])])]));
    }
    if (!parts.length) return '# Turn on resource logs or the Activity Log in the Diagnostic Settings panel.\n';
    return parts.join('\n\n');
  },
});
