/* ==========================================================================
   services/monitoring — Cloud Logging buckets, sinks and metrics, Cloud
   Monitoring channels, alerts, uptime checks and dashboards, and Data Access
   audit logs.
   ========================================================================== */

'use strict';

// Metrics worth alerting on and charting, for the selected services: [key, title, filter, threshold, aligner].
function watchedMetrics(x) {
  const m = [];
  if (x.has('instance') || x.has('mig')) m.push(['vm_cpu', 'VM CPU above 80%', 'resource.type = "gce_instance" AND metric.type = "compute.googleapis.com/instance/cpu/utilization"', 0.8, 'ALIGN_MEAN']);
  if (x.has('gke')) m.push(['gke_cpu', 'GKE node CPU above 80% of allocatable', 'resource.type = "k8s_node" AND metric.type = "kubernetes.io/node/cpu/allocatable_utilization"', 0.8, 'ALIGN_MEAN']);
  if (x.has('cloud_run')) m.push(['run_5xx', 'Cloud Run 5xx responses', 'resource.type = "cloud_run_revision" AND metric.type = "run.googleapis.com/request_count" AND metric.labels.response_code_class = "5xx"', 5, 'ALIGN_SUM']);
  if (x.has('cloudsql_postgres') || x.has('cloudsql_mysql')) m.push(['sql_cpu', 'Cloud SQL CPU above 80%', 'resource.type = "cloudsql_database" AND metric.type = "cloudsql.googleapis.com/database/cpu/utilization"', 0.8, 'ALIGN_MEAN']);
  if (x.has('memorystore')) m.push(['redis_memory', 'Redis memory above 85%', 'resource.type = "redis_instance" AND metric.type = "redis.googleapis.com/stats/memory/usage_ratio"', 0.85, 'ALIGN_MEAN']);
  if (x.has('lb_https')) m.push(['lb_5xx', 'Load balancer 5xx responses', 'resource.type = "https_lb_rule" AND metric.type = "loadbalancing.googleapis.com/https/request_count" AND metric.labels.response_code_class = 500', 10, 'ALIGN_SUM']);
  return m;
}
