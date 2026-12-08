'use strict';

S({
  id: 'vgw', name: 'VPN Gateway', cat: 'networking', diff: 'Advanced', file: 'vpn_gateway',
  res: ['aws_vpn_gateway'], deps: ['vpc'], kw: 'vpn vgw virtual private gateway hybrid',
  desc: 'The AWS-side anchor of a site-to-site VPN, attached to the VPC.',
  use: 'Connecting a single VPC to an on-premises network.',
  fields: [{ k: 'asn', l: 'Amazon side ASN', t: 'number', d: 64513 }],
  gen(c, x) {
    x.v('vgw_amazon_side_asn', 'number', 'Private ASN for the Amazon side of the VPN gateway', Number(c.asn));
    x.o('vpn_gateway_id', 'aws_vpn_gateway.main.id', 'ID of the VPN gateway');
    return R('resource "aws_vpn_gateway" "main"', ['vpc_id = ' + x.vpcId(), 'amazon_side_asn = var.vgw_amazon_side_asn', '', tags(N('vgw'))]);
  },
});
