'use strict';

S({
  id: 'tgw', name: 'Transit Gateway', cat: 'networking', diff: 'Advanced', file: 'transit_gateway',
  res: ['aws_ec2_transit_gateway'], kw: 'vpc tgw transit hub',
  desc: 'A regional hub that connects many VPCs and on-premises networks.',
  use: 'Hub-and-spoke landing zones with shared services and inspection VPCs.',
  fields: [{ k: 'asn', l: 'Amazon side ASN', t: 'number', d: 64512 }],
  gen(c, x) {
    x.v('tgw_amazon_side_asn', 'number', 'Private ASN for the Amazon side of BGP sessions', Number(c.asn));
    x.o('transit_gateway_id', 'aws_ec2_transit_gateway.main.id', 'ID of the transit gateway');
    return R('resource "aws_ec2_transit_gateway" "main"', [
      'description = "${local.name_prefix} transit gateway"',
      'amazon_side_asn = var.tgw_amazon_side_asn',
      'auto_accept_shared_attachments = "disable"',
      'default_route_table_association = "enable"',
      'default_route_table_propagation = "enable"',
      'dns_support = "enable"',
      '',
      tags(N('tgw')),
    ]);
  },
});
