'use strict';

S({
  id: 'tgw_attach', name: 'Transit Gateway Attachment', cat: 'networking', diff: 'Advanced', file: 'transit_gateway_attachment',
  res: ['aws_ec2_transit_gateway_vpc_attachment'], deps: ['tgw', 'vpc', 'subnet'], kw: 'vpc tgw transit attachment',
  desc: 'Attaches this VPC to a transit gateway through the private subnets.',
  use: 'Joining a workload VPC to a shared network hub.',
  gen(c, x) {
    const tgw = x.has('tgw') ? 'aws_ec2_transit_gateway.main.id' : x.v('transit_gateway_id', 'string', 'ID of an existing transit gateway');
    x.o('transit_gateway_attachment_id', 'aws_ec2_transit_gateway_vpc_attachment.main.id', 'ID of the transit gateway VPC attachment');
    return R('resource "aws_ec2_transit_gateway_vpc_attachment" "main"', [
      'transit_gateway_id = ' + tgw,
      'vpc_id = ' + x.vpcId(),
      'subnet_ids = ' + x.privateIds(),
      '',
      tags(N('tgw-attachment')),
    ]);
  },
});
