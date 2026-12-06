'use strict';

S({
  id: 'dcr', name: 'VM Insights (Data Collection Rule)', cat: 'monitoring', diff: 'Advanced', file: 'data_collection',
  res: ['azurerm_monitor_data_collection_rule', 'azurerm_monitor_data_collection_endpoint', 'azurerm_virtual_machine_extension', 'azurerm_monitor_data_collection_rule_association'],
  deps: ['log_analytics', 'vm'], kw: 'dcr data collection rule azure monitor agent ama vm insights performance syslog event',
  azdoc: MS + 'azure-monitor/vm/vminsights-overview',
  desc: 'The Azure Monitor Agent on each VM plus a data collection rule for VM Insights performance counters and Syslog or Windows events.',
  use: 'CPU, memory, disk and network metrics and OS logs from every VM in Log Analytics.',
  fields: [{ k: 'dce', l: 'Create a data collection endpoint', t: 'bool', d: false, h: 'Needed for private link (AMPLS) ingestion.' }],
  assume: ['The agent authenticates with the VM\'s user-assigned identity when Managed Identity is selected, otherwise with its system-assigned identity.'],
  gen(c, x) {
    const vm = x.vm();
    const win = vm && vm.win;
    const law = x.lawOrVar();
    const u = x.uai();
    const parts = [];
    if (c.dce) parts.push(R('resource "azurerm_monitor_data_collection_endpoint" "main"', ['name = ' + x.n('dce'), ...x.rgArgs('monitoring'), '', x.tags]));
    parts.push(R('resource "azurerm_monitor_data_collection_rule" "vm_insights"', ['name = ' + x.n('dcr', 'vminsights'), ...x.rgArgs('monitoring'), 'description = "VM Insights performance counters and OS logs"', c.dce ? 'data_collection_endpoint_id = azurerm_monitor_data_collection_endpoint.main.id' : null, '',
      B('destinations', [B('log_analytics', ['name = "law"', `workspace_resource_id = ${law}`])]), '',
      B('data_flow', ['streams = ["Microsoft-InsightsMetrics"]', 'destinations = ["law"]']), '',
      B('data_flow', [win ? 'streams = ["Microsoft-Event"]' : 'streams = ["Microsoft-Syslog"]', 'destinations = ["law"]']), '',
      B('data_sources', [B('performance_counter', ['name = "VMInsightsPerfCounters"', 'streams = ["Microsoft-InsightsMetrics"]', 'sampling_frequency_in_seconds = 60', 'counter_specifiers = ["\\\\VmInsights\\\\DetailedMetrics"]']), '',
        win ? B('windows_event_log', ['name = "eventlogs"', 'streams = ["Microsoft-Event"]', 'x_path_queries = ["System!*[System[(Level=1 or Level=2 or Level=3)]]", "Application!*[System[(Level=1 or Level=2 or Level=3)]]"]'])
          : B('syslog', ['name = "syslog"', 'streams = ["Microsoft-Syslog"]', 'facility_names = ["auth", "authpriv", "daemon", "kern", "syslog", "user"]', 'log_levels = ["Warning", "Error", "Critical", "Alert", "Emergency"]'])]), '', x.tags]));
    if (vm) {
      const settings = u ? `settings = jsonencode({\n  authentication = {\n    managedIdentity = {\n      identifier-name  = "mi_res_id"\n      identifier-value = ${u}.id\n    }\n  }\n})` : null;
      parts.push(R('resource "azurerm_virtual_machine_extension" "ama"', [`for_each = ${vm.res}`, '', `name = "${win ? 'AzureMonitorWindowsAgent' : 'AzureMonitorLinuxAgent'}"`, 'virtual_machine_id = each.value.id', 'publisher = "Microsoft.Azure.Monitor"', `type = "${win ? 'AzureMonitorWindowsAgent' : 'AzureMonitorLinuxAgent'}"`, 'type_handler_version = "1.0"', 'auto_upgrade_minor_version = true', 'automatic_upgrade_enabled = true', settings, '', x.tags]));
      parts.push(R('resource "azurerm_monitor_data_collection_rule_association" "vm"', [`for_each = ${vm.res}`, '', 'name = "dcra-${each.key}"', 'target_resource_id = each.value.id', 'data_collection_rule_id = azurerm_monitor_data_collection_rule.vm_insights.id']));
    } else x.note('Select Virtual Machines to install the agent and associate the rule.');
    x.o('data_collection_rule_id', 'azurerm_monitor_data_collection_rule.vm_insights.id', 'ID of the VM Insights data collection rule');
    return parts.join('\n\n');
  },
});
