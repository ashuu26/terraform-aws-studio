'use strict';

S({
  id: 'static_ip', name: 'Static IP Addresses', cat: 'networking', diff: 'Beginner', file: 'static_ip',
  res: ['google_compute_address'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/reserve-static-external-ip-address',
  kw: 'static ip address external reserved',
  desc: 'Reserved regional external IP addresses that survive VM recreation.',
  use: 'A fixed address for a VM, a regional load balancer or a partner allow-list.',
  guide: ['A reserved address that is not attached to anything is billed hourly.'],
  fields: [{ k: 'names', l: 'Address names', t: 'text', d: 'web' }],
  gen(c, x) {
    x.v('static_ip_names', 'list(string)', 'Names of the regional external addresses to reserve', csv(c.names));
    x.o('static_ips', '{ for k, a in google_compute_address.static : k => a.address }', 'Reserved external IP addresses');
    return R('resource "google_compute_address" "static"', ['for_each = toset(var.static_ip_names)', '', 'name = "${local.name_prefix}-${each.key}"', x.p, 'region = var.region', 'address_type = "EXTERNAL"', 'network_tier = "PREMIUM"']);
  },
});
