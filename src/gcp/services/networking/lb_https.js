'use strict';

S({
  id: 'lb_https', name: 'External HTTPS Load Balancer', cat: 'networking', diff: 'Advanced', file: 'lb_https',
  res: ['google_compute_global_address', 'google_compute_backend_service', 'google_compute_region_network_endpoint_group', 'google_compute_health_check', 'google_compute_url_map', 'google_compute_managed_ssl_certificate', 'google_compute_target_https_proxy', 'google_compute_target_http_proxy', 'google_compute_global_forwarding_rule'],
  apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'load-balancing/docs/https',
  kw: 'load balancer https application global ssl certificate cdn url map',
  desc: 'A global external Application Load Balancer with a Google-managed certificate, HTTP-to-HTTPS redirect and optional Cloud CDN.',
  use: 'Public web apps on a managed instance group or Cloud Run, behind one anycast IP.',
  suggest: (c, has) => (has('mig') || has('cloud_run') ? [] : ['mig']).concat(['cloud_armor']),
  guide: ['load_balancing_scheme is set to EXTERNAL_MANAGED (the global Envoy-based load balancer), which google 8.x also defaults to.', 'A Google-managed certificate stays PROVISIONING until each domain resolves to the load balancer IP.'],
  fields: [
    { k: 'domains', l: 'Domains for the managed certificate', t: 'text', d: 'app.example.com', h: 'Leave empty to serve HTTP only.' },
    { k: 'cdn', l: 'Enable Cloud CDN', t: 'bool', d: false },
    { k: 'logs', l: 'Request logging sample rate (0-1)', t: 'number', d: 1 },
  ],
  gen(c, x) {
    const domains = csv(c.domains);
    const armor = x.has('cloud_armor') ? 'security_policy = google_compute_security_policy.edge.id' : null;
    const cdn = c.cdn ? ['enable_cdn = true', B('cdn_policy', ['cache_mode = "CACHE_ALL_STATIC"', 'default_ttl = 3600', 'client_ttl = 3600', 'max_ttl = 86400'])] : [];
    const log = B('log_config', ['enable = true', 'sample_rate = ' + (+c.logs)]);
    const out = [R('resource "google_compute_global_address" "lb"', ['name = ' + x.n('lb-ip'), x.p])];
    const backends = [];
    if (x.has('mig')) {
      backends.push('mig');
      out.push(R('resource "google_compute_backend_service" "mig"', [
        'name = ' + x.n('mig-backend'), x.p, 'load_balancing_scheme = "EXTERNAL_MANAGED"', 'protocol = "HTTP"', 'port_name = "http"', 'timeout_sec = 30',
        'health_checks = [google_compute_health_check.app.id]', armor, ...cdn, '',
        B('backend', ['group = google_compute_region_instance_group_manager.app.instance_group', 'balancing_mode = "UTILIZATION"', 'capacity_scaler = 1.0']), '', log,
      ]));
    }
    if (x.has('cloud_run')) {
      backends.push('run');
      out.push(R('resource "google_compute_region_network_endpoint_group" "run"', ['name = ' + x.n('run-neg'), x.p, 'region = var.region', 'network_endpoint_type = "SERVERLESS"', '', B('cloud_run', ['service = google_cloud_run_v2_service.app.name'])]));
      out.push(R('resource "google_compute_backend_service" "run"', [
        '# Serverless NEG backends take no health check, port or timeout.',
        'name = ' + x.n('run-backend'), x.p, 'load_balancing_scheme = "EXTERNAL_MANAGED"', 'protocol = "HTTPS"', armor, ...cdn, '',
        B('backend', ['group = google_compute_region_network_endpoint_group.run.id']), '', log,
      ]));
    }
    if (!backends.length) {
      backends.push('default');
      out.push(R('resource "google_compute_health_check" "lb"', ['name = ' + x.n('lb-hc'), x.p, '', B('http_health_check', ['port = 80', 'request_path = "/"'])]));
      out.push(R('resource "google_compute_backend_service" "default"', [
        '# No backend service selected: add a backend block for your instance group or NEG.',
        'name = ' + x.n('backend'), x.p, 'load_balancing_scheme = "EXTERNAL_MANAGED"', 'protocol = "HTTP"', 'port_name = "http"', 'health_checks = [google_compute_health_check.lb.id]', armor, ...cdn, '', log,
      ]));
    }
    const primary = `google_compute_backend_service.${backends[0]}.id`;
    const urlItems = ['name = ' + x.n('urlmap'), x.p, 'default_service = ' + primary];
    if (backends.length > 1) urlItems.push('',
      B('host_rule', ['hosts = ["*"]', 'path_matcher = "main"']), '',
      B('path_matcher', ['name = "main"', 'default_service = ' + primary, '', '# /api/* goes to Cloud Run, everything else to the instance group.', B('path_rule', ['paths = ["/api/*"]', 'service = google_compute_backend_service.run.id'])]));
    out.push(R('resource "google_compute_url_map" "main"', urlItems));
    if (domains.length) {
      x.v('lb_domains', 'list(string)', 'Domains on the Google-managed certificate. Point each one at the load balancer IP.', domains, { condition: 'length(var.lb_domains) > 0', error: 'Give at least one domain.' });
      out.push(R('resource "google_compute_managed_ssl_certificate" "main"', ['name = ' + x.n('cert'), x.p, '', B('managed', ['domains = var.lb_domains'])]));
      out.push(R('resource "google_compute_target_https_proxy" "main"', ['name = ' + x.n('https-proxy'), x.p, 'url_map = google_compute_url_map.main.id', 'ssl_certificates = [google_compute_managed_ssl_certificate.main.id]']));
      out.push(R('resource "google_compute_global_forwarding_rule" "https"', ['name = ' + x.n('https'), x.p, 'load_balancing_scheme = "EXTERNAL_MANAGED"', 'ip_protocol = "TCP"', 'ip_address = google_compute_global_address.lb.id', 'port_range = "443"', 'target = google_compute_target_https_proxy.main.id']));
      out.push(R('resource "google_compute_url_map" "http_redirect"', ['name = ' + x.n('http-redirect'), x.p, '', B('default_url_redirect', ['https_redirect = true', 'strip_query = false', 'redirect_response_code = "MOVED_PERMANENTLY_DEFAULT"'])]));
    }
    out.push(R('resource "google_compute_target_http_proxy" "main"', ['name = ' + x.n('http-proxy'), x.p, 'url_map = ' + (domains.length ? 'google_compute_url_map.http_redirect.id' : 'google_compute_url_map.main.id')]));
    out.push(R('resource "google_compute_global_forwarding_rule" "http"', ['name = ' + x.n('http'), x.p, 'load_balancing_scheme = "EXTERNAL_MANAGED"', 'ip_protocol = "TCP"', 'ip_address = google_compute_global_address.lb.id', 'port_range = "80"', 'target = google_compute_target_http_proxy.main.id']));
    x.o('lb_ip', 'google_compute_global_address.lb.address', 'Public IP of the load balancer: point your DNS records here');
    return out.join('\n\n');
  },
});
