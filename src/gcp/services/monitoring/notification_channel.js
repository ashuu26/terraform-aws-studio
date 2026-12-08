'use strict';

S({
  id: 'notification_channel', name: 'Notification Channels', cat: 'monitoring', diff: 'Beginner', file: 'notification_channel',
  res: ['google_monitoring_notification_channel'], apis: ['monitoring.googleapis.com'],
  gcpdoc: GCP + 'monitoring/support/notification-options',
  kw: 'notification channel email alert on-call',
  desc: 'Email channels that alert policies and budgets notify.',
  use: 'Send alerts to the team mailbox. Add Slack, PagerDuty or webhooks the same way.',
  fields: [{ k: 'emails', l: 'Email addresses', t: 'text', d: 'oncall@example.com' }],
  gen(c, x) {
    x.v('alert_emails', 'list(string)', 'Email addresses that receive alerts', csv(c.emails));
    x.o('notification_channels', '[for c in google_monitoring_notification_channel.email : c.id]', 'Notification channel IDs');
    return R('resource "google_monitoring_notification_channel" "email"', ['for_each = toset(var.alert_emails)', '', 'display_name = "Email ${each.value}"', x.p, 'type = "email"', '', 'labels = {\n  email_address = each.value\n}']);
  },
});
