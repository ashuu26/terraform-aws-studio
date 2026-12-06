'use strict';

S({
  id: 'hub_spoke', name: 'Hub-and-Spoke Peering', cat: 'networking', diff: 'Advanced', file: 'hub_spoke',
  res: ['google_compute_network', 'google_compute_subnetwork', 'google_compute_network_peering'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/vpc-peering',
  deps: ['vpc'], kw: 'hub spoke peering transit shared services',
  desc: 'A hub VPC for shared services peered with the workload VPC, exchanging custom routes so the spoke can use the hub\'s VPN or Interconnect.',
  use: 'Centralise hybrid connectivity and shared tools in one network. For many spokes, consider Network Connectivity Center.',
  guide: ['VPC peering is not transitive: two spokes peered to the same hub cannot reach each other.'],
  fields: [{ k: 'hub_cidr', l: 'Hub subnet', t: 'text', d: '10.0.0.0/24' }],
  gen(c, x) {
    x.o('hub_network_id', 'google_compute_network.hub.id', 'ID of the hub VPC');
    x.v('hub_cidr', 'string', 'Primary range of the hub subnet', c.hub_cidr, { condition: 'can(cidrnetmask(var.hub_cidr))', error: 'Use a valid IPv4 CIDR.' });
    return [
      R('resource "google_compute_network" "hub"', ['name = ' + x.n('hub-vpc'), x.np(), 'auto_create_subnetworks = false', 'routing_mode = "GLOBAL"']),
      R('resource "google_compute_subnetwork" "hub"', ['name = ' + x.n('hub'), x.np(), 'region = var.region', 'network = google_compute_network.hub.id', 'ip_cidr_range = var.hub_cidr', 'private_ip_google_access = true']),
      R('resource "google_compute_network_peering" "hub_to_spoke"', ['name = ' + x.n('hub-to-spoke'), 'network = google_compute_network.hub.self_link', 'peer_network = ' + x.networkSelfLink(), 'export_custom_routes = true', 'import_custom_routes = false']),
      R('resource "google_compute_network_peering" "spoke_to_hub"', ['name = ' + x.n('spoke-to-hub'), 'network = ' + x.networkSelfLink(), 'peer_network = google_compute_network.hub.self_link', 'export_custom_routes = false', 'import_custom_routes = true', '', '# Peering changes on one network must not run in parallel.', 'depends_on = [google_compute_network_peering.hub_to_spoke]']),
    ].join('\n\n');
  },
});
