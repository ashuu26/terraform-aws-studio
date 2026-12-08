'use strict';

S({
  id: 'log_metric', name: 'Log-based Metric', cat: 'monitoring', diff: 'Beginner', file: 'log_metric',
  res: ['google_logging_metric'], apis: ['logging.googleapis.com'],
  gcpdoc: GCP + 'logging/docs/logs-based-metrics',
  suggest: () => ['alert_policy'], kw: 'log metric counter error rate logs based',
  desc: 'A counter of log entries matching a filter (errors by default), usable in alerts and dashboards.',
  use: 'Alert on application errors that only show up in logs.',
  fields: [{ k: 'filter', l: 'Filter', t: 'text', d: 'severity >= ERROR' }],
  gen(c, x) {
    x.v('log_metric_filter', 'string', 'Logging query counted by the log-based metric', c.filter);
    x.o('log_metric_type', '"logging.googleapis.com/user/${google_logging_metric.errors.name}"', 'Metric type to chart or alert on');
    return R('resource "google_logging_metric" "errors"', ['name = "${local.name_prefix}/error-count"', x.p, 'description = "Log entries matching var.log_metric_filter"', 'filter = var.log_metric_filter', '', B('metric_descriptor', ['metric_kind = "DELTA"', 'value_type = "INT64"', 'unit = "1"'])]);
  },
});
