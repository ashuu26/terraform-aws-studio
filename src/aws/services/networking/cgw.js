'use strict';

S({
  id: 'cgw', name: 'Customer Gateway', cat: 'networking', diff: 'Advanced', file: 'customer_gateway',
  res: ['aws_customer_gateway'], kw: 'vpn cgw customer gateway hybrid on-premises',
  desc: 'Describes your on-premises VPN device (its public IP and BGP ASN) to AWS.',
  use: 'The on-premises side of a site-to-site VPN.',
  fields: [
    { k: 'ip', l: 'On-premises public IP', t: 'text', d: '203.0.113.10', h: 'The example value is from the documentation range; replace it.' },
    { k: 'asn', l: 'BGP ASN', t: 'number', d: 65000 },
  ],
  gen(c, x) {
    x.v('cgw_ip_address', 'string', 'Public IPv4 address of the on-premises VPN device', c.ip, { condition: 'can(cidrhost("${var.cgw_ip_address}/32", 0))', error: 'cgw_ip_address must be a valid IPv4 address.' });
    x.v('cgw_bgp_asn', 'number', 'BGP ASN of the on-premises network', Number(c.asn));
    x.o('customer_gateway_id', 'aws_customer_gateway.main.id', 'ID of the customer gateway');
    return R('resource "aws_customer_gateway" "main"', ['bgp_asn = var.cgw_bgp_asn', 'ip_address = var.cgw_ip_address', 'type = "ipsec.1"', '', tags(N('cgw'))]);
  },
});
