'use strict';

S({
  id: 'log_analytics', name: 'Log Analytics Workspace', cat: 'monitoring', diff: 'Beginner', file: 'log_analytics',
  res: ['azurerm_log_analytics_workspace', 'azurerm_resource_group'], deps: ['resource_group'], kw: 'log analytics workspace kql logs azure monitor law retention',
  azdoc: MS + 'azure-monitor/logs/log-analytics-workspace-overview',
  suggest: () => ['diagnostics'],
  desc: 'The central store for logs and metrics, queried with KQL. Diagnostic settings, AKS, VM Insights and App Insights all send here.',
  use: 'One place to search, alert on and retain operational logs.',
  fields: [
    { k: 'retention', l: 'Retention (days)', t: 'number', d: 30 },
    { k: 'quota', l: 'Daily cap (GB, -1 = none)', t: 'number', d: -1 },
  ],
  assume: ['In multi-subscription mode the workspace is created in the management subscription through the azurerm.management provider alias.'],
  gen(c, x) {
    const multi = x.multi();
    x.v('log_analytics_retention_days', 'number', 'Days logs are retained (30-730)', +c.retention, { condition: 'var.log_analytics_retention_days >= 30 && var.log_analytics_retention_days <= 730', error: 'Use 30 to 730 days.' });
    x.v('log_analytics_daily_quota_gb', 'number', 'Daily ingestion cap in GB; -1 for no cap', +c.quota);
    x.o('log_analytics_workspace_id', 'azurerm_log_analytics_workspace.main.id', 'Resource ID of the Log Analytics workspace');
    x.o('log_analytics_customer_id', 'azurerm_log_analytics_workspace.main.workspace_id', 'Workspace (customer) ID used by agents and queries');
    const parts = [];
    let rg = x.rg('monitoring');
    if (multi) {
      x.flags.management = true;
      parts.push('# Management subscription: central logging has its own resource group.', R('resource "azurerm_resource_group" "management"', ['provider = azurerm.management', '', 'name = "rg-${local.name_prefix}-management"', 'location = var.location', '', x.tags]));
      rg = { name: 'azurerm_resource_group.management.name', loc: 'azurerm_resource_group.management.location' };
    }
    parts.push(R('resource "azurerm_log_analytics_workspace" "main"', [multi ? 'provider = azurerm.management' : null, multi ? '' : null, 'name = ' + x.n('log'), 'resource_group_name = ' + rg.name, 'location = ' + rg.loc, 'sku = "PerGB2018"', 'retention_in_days = var.log_analytics_retention_days', 'daily_quota_gb = var.log_analytics_daily_quota_gb', '', x.tags]));
    return parts.join('\n\n');
  },
});
