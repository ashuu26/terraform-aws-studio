'use strict';

S({
  id: 'alert_policy', name: 'Alert Policies', cat: 'monitoring', diff: 'Intermediate', file: 'alert_policy',
  res: ['google_monitoring_alert_policy'], apis: ['monitoring.googleapis.com'],
  gcpdoc: GCP + 'monitoring/alerts',
  suggest: () => ['notification_channel'], kw: 'alert policy monitoring threshold cpu errors incident',
  desc: 'Threshold alerts for the selected services: VM and GKE CPU, Cloud Run and load balancer 5xx, Cloud SQL CPU, Redis memory, error logs and uptime.',
  use: 'Know about problems before users report them.',
  gen(c, x) {
    const rows = watchedMetrics(x).map(([k, name, filter, th, al]) => ({ k, name, filter, th, al, reducer: null }));
    if (x.has('log_metric')) rows.push({ k: 'log_errors', name: 'Error log entries', filter: 'resource.type = "global" AND metric.type = "logging.googleapis.com/user/${google_logging_metric.errors.name}"', th: 10, al: 'ALIGN_SUM', reducer: null });
    if (x.has('uptime_check')) rows.push({ k: 'uptime', name: 'Uptime check failing', filter: 'resource.type = "uptime_url" AND metric.type = "monitoring.googleapis.com/uptime_check/check_passed" AND metric.labels.check_id = "${google_monitoring_uptime_check_config.main.uptime_check_id}"', th: 1, al: 'ALIGN_NEXT_OLDER', reducer: 'REDUCE_COUNT_FALSE' });
    if (!rows.length) rows.push({ k: 'error_logs', name: 'Error log volume', filter: 'resource.type = "global" AND metric.type = "logging.googleapis.com/log_entry_count" AND metric.labels.severity = "ERROR"', th: 10, al: 'ALIGN_SUM', reducer: null });
    const esc = s => s.replace(/"/g, '\\"');
    x.local('alert_policies', '{\n' + rows.map(r => `  ${r.k} = {\n    name      = "${r.name}"\n    filter    = "${esc(r.filter)}"\n    threshold = ${r.th}\n    aligner   = "${r.al}"\n    reducer   = ${r.reducer ? '"' + r.reducer + '"' : 'null'}\n  }`).join('\n') + '\n}');
    x.o('alert_policies', '{ for k, p in google_monitoring_alert_policy.this : k => p.name }', 'Alert policy resource names');
    return R('resource "google_monitoring_alert_policy" "this"', [
      'for_each = local.alert_policies', '',
      'display_name = "${local.name_prefix}: ${each.value.name}"', x.p, 'combiner = "OR"', 'severity = "WARNING"', '',
      B('conditions', ['display_name = each.value.name', '',
        B('condition_threshold', ['filter = each.value.filter', 'comparison = "COMPARISON_GT"', 'threshold_value = each.value.threshold', 'duration = "300s"', '',
          B('aggregations', ['alignment_period = "300s"', 'per_series_aligner = each.value.aligner', 'cross_series_reducer = each.value.reducer'])])]), '',
      'notification_channels = ' + x.channels(), '',
      B('alert_strategy', ['auto_close = "1800s"']), '',
      B('documentation', ['content = "${each.value.name} in ${local.name_prefix}. Check the service dashboard and recent deploys."', 'mime_type = "text/markdown"']),
    ]);
  },
});
