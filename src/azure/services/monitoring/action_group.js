'use strict';

S({
  id: 'action_group', name: 'Action Group', cat: 'monitoring', diff: 'Beginner', file: 'action_group',
  res: ['azurerm_monitor_action_group'], deps: ['resource_group'], kw: 'action group notification email sms webhook alert routing',
  azdoc: MS + 'azure-monitor/alerts/action-groups',
  desc: 'Who gets notified when an alert or budget fires: email receivers using the common alert schema.',
  use: 'Route alerts to the on-call team.',
  fields: [{ k: 'emails', l: 'Email receivers (name=address)', t: 'list', d: 'oncall=oncall@example.com' }, { k: 'short', l: 'Short name (max 12)', t: 'text', d: 'ops' }],
  gen(c, x) {
    x.v('alert_email_receivers', 'map(string)', 'Alert email receivers: name => email address', kvList(c.emails));
    x.o('action_group_id', 'azurerm_monitor_action_group.main.id', 'ID of the action group');
    return R('resource "azurerm_monitor_action_group" "main"', ['name = ' + x.n('ag'), 'resource_group_name = ' + x.rg('monitoring').name, `short_name = ${hq(String(c.short).slice(0, 12))}`, '',
      B('dynamic "email_receiver"', ['for_each = var.alert_email_receivers', '', B('content', ['name = email_receiver.key', 'email_address = email_receiver.value', 'use_common_alert_schema = true'])]), '', x.tags]);
  },
});
