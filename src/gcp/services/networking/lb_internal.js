'use strict';

S({
  id: 'lb_internal', name: 'Internal Load Balancer', cat: 'networking', diff: 'Advanced', file: 'lb_internal',
  res: ['google_compute_region_health_check', 'google_compute_region_backend_service', 'google_compute_forwarding_rule'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'load-balancing/docs/internal',
  deps: ['mig', 'subnet'], kw: 'internal load balancer passthrough tcp private',
  desc: 'A regional internal passthrough Network Load Balancer: a private IP in the app subnet that spreads TCP traffic across a managed instance group.',
  use: 'Private services called by other workloads in the VPC or over VPN.',
  fields: [{ k: 'ports', l: 'Ports', t: 'text', d: '80' }],
  gen(c, x) {
    x.o('ilb_ip', 'google_compute_forwarding_rule.internal.ip_address', 'Private IP of the internal load balancer');
    return [
      R('resource "google_compute_region_health_check" "internal"', ['name = ' + x.n('ilb-hc'), x.p, 'region = var.region', '', B('tcp_health_check', ['port = ' + (+csv(c.ports)[0] || 80)])]),
      R('resource "google_compute_region_backend_service" "internal"', ['name = ' + x.n('ilb-backend'), x.p, 'region = var.region', 'load_balancing_scheme = "INTERNAL"', 'protocol = "TCP"', 'health_checks = [google_compute_region_health_check.internal.id]', '', B('backend', ['group = ' + (x.has('mig') ? 'google_compute_region_instance_group_manager.app.instance_group' : x.v('ilb_instance_group', 'string', 'Instance group URL behind the internal load balancer (the Managed Instance Group service is not selected)')), 'balancing_mode = "CONNECTION"'])]),
      R('resource "google_compute_forwarding_rule" "internal"', ['name = ' + x.n('ilb'), x.p, 'region = var.region', 'load_balancing_scheme = "INTERNAL"', 'backend_service = google_compute_region_backend_service.internal.id', 'ip_protocol = "TCP"', 'ports = ' + hv(csv(c.ports)), 'network = ' + x.network(), 'subnetwork = ' + x.subnet('app')]),
    ].join('\n\n');
  },
});
