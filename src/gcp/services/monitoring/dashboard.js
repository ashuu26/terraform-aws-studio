'use strict';

S({
  id: 'dashboard', name: 'Monitoring Dashboard', cat: 'monitoring', diff: 'Beginner', file: 'dashboard',
  res: ['google_monitoring_dashboard'], apis: ['monitoring.googleapis.com'],
  gcpdoc: GCP + 'monitoring/dashboards',
  kw: 'dashboard charts monitoring overview',
  desc: 'A Cloud Monitoring dashboard with a chart for each key metric of the selected services.',
  use: 'One page that shows the health of the whole environment.',
  gen(c, x) {
    const metrics = watchedMetrics(x);
    if (!metrics.length) metrics.push(['logs', 'Log entries by severity', 'metric.type = "logging.googleapis.com/log_entry_count"', 0, 'ALIGN_RATE']);
    const tiles = metrics.map(([, title, filter, , al], i) => ({
      xPos: (i % 2) * 24, yPos: Math.floor(i / 2) * 16, width: 24, height: 16,
      widget: { title, xyChart: { dataSets: [{ plotType: 'LINE', timeSeriesQuery: { timeSeriesFilter: { filter, aggregation: { alignmentPeriod: '60s', perSeriesAligner: al === 'ALIGN_SUM' ? 'ALIGN_RATE' : al } } } }] } },
    }));
    x.o('dashboard_id', 'google_monitoring_dashboard.main.id', 'Monitoring dashboard');
    return R('resource "google_monitoring_dashboard" "main"', [x.p, '', 'dashboard_json = jsonencode(' + hv({ displayName: '__NAME__', mosaicLayout: { columns: 48, tiles } }).replace('"__NAME__"', '"${local.name_prefix} overview"') + ')']);
  },
});
