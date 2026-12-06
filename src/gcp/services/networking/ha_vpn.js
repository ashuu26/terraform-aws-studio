'use strict';

S({
  id: 'ha_vpn', name: 'HA VPN', cat: 'networking', diff: 'Advanced', file: 'ha_vpn',
  res: ['google_compute_ha_vpn_gateway', 'google_compute_external_vpn_gateway', 'google_compute_router', 'google_compute_vpn_tunnel', 'google_compute_router_interface', 'google_compute_router_peer'],
  apis: ['compute.googleapis.com'],
  gcpdoc: GCP + 'network-connectivity/docs/vpn/concepts/topologies',
  deps: ['vpc'], kw: 'vpn ipsec on-premises hybrid bgp tunnel',
  desc: 'An HA VPN gateway with two IPsec tunnels and BGP sessions to an on-premises VPN device (99.99% SLA with two peer interfaces).',
  use: 'Encrypted hybrid connectivity over the internet, or as a backup path for Interconnect.',
  assume: ['The peer device supports IKEv2 and BGP.'],
  guide: ['The shared secret is a write-only argument (shared_secret_wo) fed by an ephemeral variable, so it never lands in state or plan. Bump vpn_shared_secret_version to rotate it.'],
  fields: [
    { k: 'peer_ip', l: 'Peer VPN public IP', t: 'text', d: '203.0.113.10' },
    { k: 'peer_asn', l: 'Peer BGP ASN', t: 'number', d: 65010 },
    { k: 'asn', l: 'Cloud Router ASN', t: 'number', d: 64514 },
  ],
  gen(c, x) {
    x.v('vpn_peer_ip', 'string', 'Public IP of the on-premises VPN device', c.peer_ip);
    x.v('vpn_peer_asn', 'number', 'BGP ASN of the on-premises router', +c.peer_asn);
    x.v('vpn_shared_secret', 'string', 'IKE pre-shared key, from your secret store (TF_VAR_vpn_shared_secret)', undefined, undefined, { sensitive: true, ephemeral: true });
    x.v('vpn_shared_secret_version', 'number', 'Increase to push a new shared secret (write-only arguments are not compared with state)', 1);
    x.local('vpn_tunnels', hv({ 0: { cidr: '169.254.0.1/30', peer: '169.254.0.2' }, 1: { cidr: '169.254.0.5/30', peer: '169.254.0.6' } }));
    x.o('vpn_gateway_ips', 'google_compute_ha_vpn_gateway.main.vpn_interfaces[*].ip_address', 'Public IPs of the HA VPN gateway interfaces: configure them on the peer');
    return [
      R('resource "google_compute_ha_vpn_gateway" "main"', ['name = ' + x.n('havpn'), x.np(), 'region = var.region', 'network = ' + x.network()]),
      R('resource "google_compute_external_vpn_gateway" "peer"', ['name = ' + x.n('peer-gw'), x.np(), 'redundancy_type = "SINGLE_IP_INTERNALLY_REDUNDANT"', '', B('interface', ['id = 0', 'ip_address = var.vpn_peer_ip'])]),
      R('resource "google_compute_router" "vpn"', ['name = ' + x.n('vpn-router'), x.np(), 'region = var.region', 'network = ' + x.network(), '', B('bgp', ['asn = ' + (+c.asn)])]),
      R('resource "google_compute_vpn_tunnel" "tunnel"', [
        'for_each = local.vpn_tunnels', '', 'name = "${local.name_prefix}-tunnel-${each.key}"', x.np(), 'region = var.region',
        'vpn_gateway = google_compute_ha_vpn_gateway.main.id', 'vpn_gateway_interface = tonumber(each.key)',
        'peer_external_gateway = google_compute_external_vpn_gateway.peer.id', 'peer_external_gateway_interface = 0',
        'router = google_compute_router.vpn.id', 'ike_version = 2', '',
        '# Write-only: sent to Google, never stored in state.',
        'shared_secret_wo = var.vpn_shared_secret', 'shared_secret_wo_version = var.vpn_shared_secret_version',
      ]),
      R('resource "google_compute_router_interface" "tunnel"', ['for_each = local.vpn_tunnels', '', 'name = "${local.name_prefix}-if-${each.key}"', x.np(), 'region = var.region', 'router = google_compute_router.vpn.name', 'ip_range = each.value.cidr', 'vpn_tunnel = google_compute_vpn_tunnel.tunnel[each.key].name']),
      R('resource "google_compute_router_peer" "tunnel"', ['for_each = local.vpn_tunnels', '', 'name = "${local.name_prefix}-bgp-${each.key}"', x.np(), 'region = var.region', 'router = google_compute_router.vpn.name', 'interface = google_compute_router_interface.tunnel[each.key].name', 'peer_ip_address = each.value.peer', 'peer_asn = var.vpn_peer_asn']),
    ].join('\n\n');
  },
});
