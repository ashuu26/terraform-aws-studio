'use strict';

S({
  id: 'interconnect', name: 'Partner Interconnect', cat: 'networking', diff: 'Advanced', file: 'interconnect',
  res: ['google_compute_router', 'google_compute_interconnect_attachment'], apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'network-connectivity/docs/interconnect/concepts/partner-overview',
  deps: ['vpc'], kw: 'interconnect partner vlan attachment hybrid private',
  desc: 'Partner Interconnect VLAN attachments on a Cloud Router. Two attachments in different edge availability domains give 99.9% availability.',
  use: 'Private, high-bandwidth connectivity to on-premises through a service provider.',
  guide: ['Partner attachments need Cloud Router ASN 16550.', 'Each attachment returns a pairing key; give it to the partner to finish provisioning.'],
  fields: [{ k: 'redundant', l: 'Two attachments (99.9% SLA)', t: 'bool', d: true }, { k: 'mtu', l: 'MTU', t: 'select', o: ['1440', '1500', '8896'], d: '1500' }],
  gen(c, x) {
    x.local('interconnect_domains', hv(c.redundant ? ['1', '2'] : ['1']));
    x.o('interconnect_pairing_keys', '{ for k, a in google_compute_interconnect_attachment.partner : k => a.pairing_key }', 'Pairing keys to give your connectivity partner', true);
    return [
      R('resource "google_compute_router" "interconnect"', ['name = ' + x.n('ic-router'), x.np(), 'region = var.region', 'network = ' + x.network(), '', B('bgp', ['# Partner Interconnect requires ASN 16550.', 'asn = 16550'])]),
      R('resource "google_compute_interconnect_attachment" "partner"', ['for_each = toset(local.interconnect_domains)', '', 'name = "${local.name_prefix}-vlan-${each.key}"', x.np(), 'region = var.region', 'type = "PARTNER"', 'router = google_compute_router.interconnect.id', 'edge_availability_domain = "AVAILABILITY_DOMAIN_${each.key}"', 'admin_enabled = true', 'mtu = ' + hq(c.mtu)]),
    ].join('\n\n');
  },
});
