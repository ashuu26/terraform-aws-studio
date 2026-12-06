'use strict';

S({
  id: 'log_bucket', name: 'Log Bucket', cat: 'monitoring', diff: 'Beginner', file: 'log_bucket',
  res: ['google_logging_project_bucket_config'], apis: ['logging.googleapis.com'],
  gcpdoc: GCP + 'logging/docs/buckets',
  kw: 'logging log bucket retention log analytics',
  desc: 'A regional Cloud Logging bucket with longer retention and Log Analytics (SQL over logs).',
  use: 'Keep application logs longer than the 30-day default and query them with SQL.',
  fields: [
    { k: 'days', l: 'Retention (days)', t: 'number', d: 90 },
    { k: 'analytics', l: 'Log Analytics', t: 'bool', d: true },
  ],
  gen(c, x) {
    x.v('log_retention_days', 'number', 'Days logs stay in the log bucket', +c.days, { condition: 'var.log_retention_days >= 1 && var.log_retention_days <= 3650', error: 'Use 1 to 3650 days.' });
    x.o('log_bucket', 'google_logging_project_bucket_config.app.id', 'Log bucket for application logs');
    return R('resource "google_logging_project_bucket_config" "app"', ['project = local.project_id', 'location = var.region', 'bucket_id = "${local.name_prefix}-logs"', 'description = "Application logs for ${local.name_prefix}"', 'retention_days = var.log_retention_days', 'enable_analytics = ' + !!c.analytics]);
  },
});
