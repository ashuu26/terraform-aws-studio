'use strict';

S({
  id: 'vpc', name: 'VPC Network', cat: 'networking', diff: 'Beginner', file: 'vpc',
  res: ['google_compute_network'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'vpc/docs/vpc',
  kw: 'vpc network custom mode routing global',
  desc: 'A custom-mode VPC network. Google Cloud VPCs are global; subnets are regional.',
  use: 'The private network for VMs, GKE, private Cloud SQL and serverless egress.',
  guide: ['Custom mode (auto_create_subnetworks = false) so you choose every range; auto mode creates a subnet in every region with fixed ranges that collide when you peer networks.'],
  fields: [
    { k: 'routing', l: 'Dynamic routing mode', t: 'select', o: ['REGIONAL', 'GLOBAL'], d: 'GLOBAL', h: 'GLOBAL lets Cloud Routers share routes learned over VPN or Interconnect with every region.' },
    { k: 'mtu', l: 'MTU', t: 'select', o: ['1460', '1500', '8896'], d: '1460' },
  ],
  gen(c, x) {
    x.o('network_id', 'google_compute_network.main.id', 'ID of the VPC network');
    x.o('network_self_link', 'google_compute_network.main.self_link', 'Self link of the VPC network');
    return R('resource "google_compute_network" "main"', [
      'name = ' + x.n('vpc'), x.np(), '',
      'auto_create_subnetworks = false', `routing_mode = "${c.routing}"`, 'mtu = ' + c.mtu,
    ]);
  },
});
