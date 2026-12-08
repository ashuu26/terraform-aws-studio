'use strict';

S({
  id: 'firewall', name: 'Firewall Rules', cat: 'networking', diff: 'Beginner', file: 'firewall',
  res: ['google_compute_firewall'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'firewall/docs/firewalls',
  deps: ['vpc'], kw: 'firewall ingress allow deny iap ssh health check',
  desc: 'VPC firewall rules: traffic inside the VPC, SSH and RDP through Identity-Aware Proxy, and load balancer health checks.',
  use: 'Every VPC: ingress is denied by default, so nothing reaches a VM until a rule allows it.',
  guide: ['Administer VMs through IAP TCP forwarding (gcloud compute ssh --tunnel-through-iap) instead of opening port 22 to the internet.', 'Rules with target_tags apply only to VMs carrying the tag.'],
  fields: [
    { k: 'internal', l: 'Allow traffic between subnets', t: 'bool', d: true },
    { k: 'iap', l: 'Allow SSH/RDP from Identity-Aware Proxy', t: 'bool', d: true },
    { k: 'health', l: 'Allow load balancer health checks', t: 'bool', d: true, h: 'Needed by managed instance groups behind a load balancer and by autohealing.' },
    { k: 'ssh_world', l: 'Allow SSH from the internet (not recommended)', t: 'bool', d: false },
    { k: 'logs', l: 'Firewall rule logging', t: 'bool', d: true },
  ],
  gen(c, x) {
    const logs = c.logs ? B('log_config', ['metadata = "INCLUDE_ALL_METADATA"']) : null;
    const internal = x.has('subnet')
      ? 'flatten([for s in google_compute_subnetwork.this : concat([s.ip_cidr_range], [for r in s.secondary_ip_range : r.ip_cidr_range])])'
      : x.v('internal_ranges', 'list(string)', 'Internal ranges allowed to talk to each other (the Subnets service is not selected)', ['10.0.0.0/8']);
    const rule = (name, desc, items) => R(`resource "google_compute_firewall" "${name}"`, ['name = ' + x.n(name.replace(/_/g, '-')), x.np(), 'network = ' + x.network(), 'description = ' + hq(desc), 'direction = "INGRESS"', ...items, logs ? '' : null, logs]);
    const out = [];
    if (c.internal) out.push(rule('allow_internal', 'Traffic between workloads inside the VPC', ['priority = 1000', 'source_ranges = ' + internal, '', B('allow', ['protocol = "tcp"']), B('allow', ['protocol = "udp"']), B('allow', ['protocol = "icmp"'])]));
    if (c.iap) out.push(rule('allow_iap', 'SSH and RDP through Identity-Aware Proxy TCP forwarding', ['priority = 1000', `source_ranges = ["${IAP_RANGE}"]`, '', B('allow', ['protocol = "tcp"', 'ports = ["22", "3389"]'])]));
    if (c.health) out.push(rule('allow_health_checks', 'Google Cloud load balancer and autohealing health checks', ['priority = 1000', 'source_ranges = ' + hv(HEALTH_CHECK_RANGES), 'target_tags = ["app"]', '', B('allow', ['protocol = "tcp"', 'ports = ["80", "8080", "443"]'])]));
    if (c.ssh_world) out.push(rule('allow_ssh_internet', 'SSH from anywhere: replace with IAP before production', ['priority = 1000', 'source_ranges = ["0.0.0.0/0"]', '', B('allow', ['protocol = "tcp"', 'ports = ["22"]'])]));
    if (!out.length) out.push('# No firewall rules selected. Ingress is denied by the implied VPC rule.');
    else x.o('firewall_rules', `[${out.map(r => 'google_compute_firewall.' + r.match(/"google_compute_firewall" "([a-z_]+)"/)[1] + '.name').join(', ')}]`, 'Firewall rules in the VPC');
    return out.join('\n\n');
  },
});
