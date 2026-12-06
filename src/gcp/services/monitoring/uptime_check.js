'use strict';

S({
  id: 'uptime_check', name: 'Uptime Check', cat: 'monitoring', diff: 'Beginner', file: 'uptime_check',
  res: ['google_monitoring_uptime_check_config'], apis: ['monitoring.googleapis.com'],
  gcpdoc: GCP + 'monitoring/uptime-checks',
  suggest: () => ['alert_policy'], kw: 'uptime check http probe availability synthetic',
  desc: 'An HTTPS probe from several regions every minute, checked for a 2xx response and a valid certificate.',
  use: 'Detect outages of a public endpoint from the outside.',
  fields: [{ k: 'host', l: 'Host', t: 'text', d: 'app.example.com' }, { k: 'path', l: 'Path', t: 'text', d: '/' }],
  gen(c, x) {
    x.o('uptime_check_id', 'google_monitoring_uptime_check_config.main.uptime_check_id', 'Uptime check ID');
    x.v('uptime_host', 'string', 'Public host name the uptime check probes', c.host);
    return R('resource "google_monitoring_uptime_check_config" "main"', [
      'display_name = "${local.name_prefix} https"', x.p, 'timeout = "10s"', 'period = "60s"', '',
      B('http_check', ['path = ' + hq(c.path), 'port = 443', 'use_ssl = true', 'validate_ssl = true']), '',
      B('monitored_resource', ['type = "uptime_url"', 'labels = {\n  project_id = local.project_id\n  host       = var.uptime_host\n}']),
    ]);
  },
});
