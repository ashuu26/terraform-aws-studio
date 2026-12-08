'use strict';

S({
  id: 'cloud_nat', name: 'Cloud NAT', cat: 'networking', diff: 'Intermediate', file: 'cloud_nat',
  res: ['google_compute_router', 'google_compute_router_nat', 'google_compute_address'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'nat/docs/overview',
  deps: ['vpc'], kw: 'nat egress outbound router internet',
  desc: 'Managed outbound internet access for VMs and GKE nodes without external IPs, through a Cloud Router.',
  use: 'Private workloads that download packages or call external APIs.',
  fields: [
    { k: 'ips', l: 'IP addresses', t: 'select', o: ['Automatic', 'Reserved static IPs'], d: 'Automatic', h: 'Reserve static IPs when a partner must allow-list your egress addresses.' },
    { k: 'count', l: 'Number of static IPs', t: 'number', d: 1, when: c => c.ips === 'Reserved static IPs' },
    { k: 'min_ports', l: 'Minimum ports per VM', t: 'number', d: 64 },
  ],
  gen(c, x) {
    const manual = c.ips === 'Reserved static IPs';
    const out = [R('resource "google_compute_router" "nat"', ['name = ' + x.n('nat-router'), x.np(), 'region = var.region', 'network = ' + x.network()])];
    if (manual) {
      x.v('nat_ip_count', 'number', 'Number of reserved external IPs for Cloud NAT', +c.count, { condition: 'var.nat_ip_count >= 1', error: 'At least one address.' });
      out.push(R('resource "google_compute_address" "nat"', ['count = var.nat_ip_count', '', 'name = "${local.name_prefix}-nat-${count.index + 1}"', x.np(), 'region = var.region']));
      x.o('nat_ips', 'google_compute_address.nat[*].address', 'Egress IP addresses of Cloud NAT');
    }
    x.o('nat_router', 'google_compute_router.nat.name', 'Cloud Router that hosts Cloud NAT');
    out.push(R('resource "google_compute_router_nat" "main"', [
      'name = ' + x.n('nat'), x.np(), 'region = var.region', 'router = google_compute_router.nat.name', '',
      `nat_ip_allocate_option = "${manual ? 'MANUAL_ONLY' : 'AUTO_ONLY'}"`, manual ? 'nat_ips = google_compute_address.nat[*].self_link' : null,
      'source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"', 'min_ports_per_vm = ' + (+c.min_ports), '',
      B('log_config', ['enable = true', 'filter = "ERRORS_ONLY"']),
    ]));
    return out.join('\n\n');
  },
});
