'use strict';

S({
  id: 'alerts', name: 'Alerts', cat: 'monitoring', diff: 'Intermediate', file: 'alerts',
  res: ['azurerm_monitor_metric_alert', 'azurerm_monitor_scheduled_query_rules_alert_v2', 'azurerm_monitor_activity_log_alert'], deps: ['action_group'],
  kw: 'alerts metric alert log query alert activity log service health severity',
  azdoc: MS + 'azure-monitor/alerts/alerts-overview',
  suggest: () => ['log_analytics'],
  desc: 'Metric alerts for each selected service, a log query alert (VM heartbeat or failed operations) and Service Health and delete alerts.',
  use: 'Find problems before users do, and know when Azure itself has an incident in your region.',
  fields: [
    { k: 'severity', l: 'Metric alert severity', t: 'select', o: ['0 - Critical', '1 - Error', '2 - Warning', '3 - Informational', '4 - Verbose'], d: '2 - Warning' },
    { k: 'metric', l: 'Metric alerts', t: 'bool', d: true },
    { k: 'log', l: 'Log query alert', t: 'bool', d: true },
    { k: 'activity', l: 'Service Health and resource group delete alerts', t: 'bool', d: true },
  ],
  gen(c, x) {
    const sev = +String(c.severity)[0];
    const ag = x.has('action_group') ? 'azurerm_monitor_action_group.main.id' : null;
    const rg = x.rg('monitoring');
    const parts = [];
    x.v('alert_severity', 'number', 'Severity for metric alerts (0 critical to 4 verbose)', sev, { condition: 'var.alert_severity >= 0 && var.alert_severity <= 4', error: 'Severity is 0 to 4.' });
    if (c.metric) for (const [, local, ns, metric, agg, op, thr, scopes, desc] of metricAlerts(x)) {
      const multi = local === 'vm_cpu';
      parts.push(R(`resource "azurerm_monitor_metric_alert" "${local}"`, ['name = ' + x.n('alert', local.replace(/_/g, '-')), 'resource_group_name = ' + rg.name, `scopes = ${scopes}`, `description = "${desc}"`, 'severity = var.alert_severity', 'frequency = "PT1M"', 'window_size = "PT5M"',
        multi ? '# One rule watches every VM; multi-resource alerts need the type and region.' : null, multi ? `target_resource_type = "${ns}"` : null, multi ? 'target_resource_location = var.location' : null, '',
        B('criteria', [`metric_namespace = "${ns}"`, `metric_name = "${metric}"`, `aggregation = "${agg}"`, `operator = "${op}"`, `threshold = ${thr}`]),
        ag ? '' : null, ag ? B('action', [`action_group_id = ${ag}`]) : null, '', x.tags]));
    }
    const mas = c.metric ? metricAlerts(x) : [];
    if (mas.length) x.o('metric_alert_ids', '{\n' + mas.map(a => `  ${a[1]} = azurerm_monitor_metric_alert.${a[1]}.id`).join('\n') + '\n}', 'IDs of the metric alerts');
    if (c.activity) x.o('service_health_alert_id', 'azurerm_monitor_activity_log_alert.service_health.id', 'ID of the Service Health alert');
    if (c.metric && !metricAlerts(x).length) x.note('No selected service has a metric alert template yet; select VMs, AKS, a database, storage or a gateway.');
    const law = x.law();
    if (c.log && law) {
      const vm = x.vm() && x.has('dcr');
      const q = vm ? 'Heartbeat\n| summarize LastHeartbeat = max(TimeGenerated) by Computer\n| where LastHeartbeat < ago(10m)' : 'AzureActivity\n| where ActivityStatusValue == "Failure"';
      parts.push(R('resource "azurerm_monitor_scheduled_query_rules_alert_v2" "log"', ['name = ' + x.n('alert', vm ? 'vm-heartbeat' : 'failed-operations'), ...x.rgArgs('monitoring'), `description = "${vm ? 'A VM stopped sending heartbeats for 10 minutes' : 'An Azure operation failed in the subscription'}"`, `scopes = [${law}]`, 'severity = 1', 'evaluation_frequency = "PT5M"', 'window_duration = "PT15M"', '',
        B('criteria', [`query = <<-KQL\n  ${q.split('\n').join('\n  ')}\nKQL`, 'time_aggregation_method = "Count"', 'operator = "GreaterThan"', 'threshold = 0', '', B('failing_periods', ['minimum_failing_periods_to_trigger_alert = 1', 'number_of_evaluation_periods = 1'])]),
        ag ? '' : null, ag ? B('action', [`action_groups = [${ag}]`]) : null, '', x.tags]));
    } else if (c.log) x.note('The log query alert needs the Log Analytics workspace selected.');
    if (c.activity) {
      const sub = x.sub();
      parts.push(R('resource "azurerm_monitor_activity_log_alert" "service_health"', ['name = ' + x.n('alert', 'service-health'), 'resource_group_name = ' + rg.name, 'location = "global"', `scopes = [${sub}.id]`, 'description = "Azure service incidents affecting this region"', '',
        B('criteria', ['category = "ServiceHealth"', '', B('service_health', ['events = ["Incident", "Maintenance"]', 'locations = [var.location]'])]), ag ? '' : null, ag ? B('action', [`action_group_id = ${ag}`]) : null, '', x.tags]));
      parts.push(R('resource "azurerm_monitor_activity_log_alert" "rg_delete"', ['name = ' + x.n('alert', 'rg-delete'), 'resource_group_name = ' + rg.name, 'location = "global"', `scopes = [${sub}.id]`, 'description = "A resource group was deleted"', '',
        B('criteria', ['category = "Administrative"', 'operation_name = "Microsoft.Resources/subscriptions/resourceGroups/delete"']), ag ? '' : null, ag ? B('action', [`action_group_id = ${ag}`]) : null, '', x.tags]));
    }
    if (!parts.length) return '# No alert type is turned on.\n';
    return parts.join('\n\n');
  },
});
