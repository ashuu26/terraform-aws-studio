'use strict';

S({
  id: 'subnet', name: 'Subnets', cat: 'networking', diff: 'Beginner', file: 'subnets',
  res: ['google_compute_subnetwork'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/subnets',
  deps: ['vpc'], kw: 'subnet cidr secondary range flow logs private google access',
  desc: 'Regional subnets for applications and data, with secondary ranges for GKE pods and services, Private Google Access and flow logs.',
  use: 'Every VPC needs subnets. Secondary ranges give GKE pods VPC-native IPs.',
  guide: ['Private Google Access lets VMs without external IPs reach Google APIs.', 'Every primary and secondary range must be unique within the VPC and across peered networks.'],
  fields: [
    { k: 'app', l: 'app subnet', t: 'text', d: '10.10.0.0/20' },
    { k: 'data', l: 'data subnet', t: 'text', d: '10.10.16.0/20' },
    { k: 'gke', l: 'gke subnet (nodes)', t: 'text', d: '10.10.32.0/20', when: (c, has) => has('gke') },
    { k: 'pods', l: 'gke pods secondary range', t: 'text', d: '10.64.0.0/14', when: (c, has) => has('gke') },
    { k: 'services', l: 'gke services secondary range', t: 'text', d: '10.68.0.0/20', when: (c, has) => has('gke') },
    { k: 'connector', l: 'Serverless VPC Access subnet (/28)', t: 'text', d: '10.10.48.0/28', when: (c, has) => has('vpc_connector') },
    { k: 'flow', l: 'VPC flow logs', t: 'bool', d: true },
    { k: 'sampling', l: 'Flow log sampling (0-1)', t: 'number', d: 0.5, when: c => c.flow },
  ],
  gen(c, x) {
    const plan = subnetPlan(c, x.has);
    const def = Object.fromEntries(plan.map(s => [s.key, { cidr: s.cidr, secondary: Object.fromEntries((s.secondary || []).map(r => [r.name, r.cidr])) }]));
    x.v('subnets', 'map(object({\n  cidr      = string\n  secondary = map(string)\n}))', 'Subnets by key, with optional secondary ranges (name => CIDR)', def,
      { condition: 'alltrue([for s in values(var.subnets) : can(cidrnetmask(s.cidr))])', error: 'Each subnet cidr must be a valid IPv4 CIDR block.' });
    if (c.flow) x.v('flow_log_sampling', 'number', 'Fraction of flows sampled into VPC flow logs (0-1)', +c.sampling, { condition: 'var.flow_log_sampling > 0 && var.flow_log_sampling <= 1', error: 'Use a value between 0 and 1.' });
    x.o('subnet_ids', '{ for k, s in google_compute_subnetwork.this : k => s.id }', 'Subnet IDs by key');
    return R('resource "google_compute_subnetwork" "this"', [
      'for_each = var.subnets', '',
      'name = "${local.name_prefix}-${each.key}"', x.np(), 'region = var.region', 'network = ' + x.network(), 'ip_cidr_range = each.value.cidr', '',
      '# VMs without external IPs can still reach Google APIs.',
      'private_ip_google_access = true', '',
      B('dynamic "secondary_ip_range"', ['for_each = each.value.secondary', '', B('content', ['range_name = secondary_ip_range.key', 'ip_cidr_range = secondary_ip_range.value'])]),
      c.flow ? '' : null,
      c.flow ? B('log_config', ['aggregation_interval = "INTERVAL_5_SEC"', 'flow_sampling = var.flow_log_sampling', 'metadata = "INCLUDE_ALL_METADATA"']) : null,
    ]);
  },
});
