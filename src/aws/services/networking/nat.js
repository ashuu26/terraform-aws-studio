'use strict';

S({
  id: 'nat', name: 'NAT Gateway', cat: 'networking', diff: 'Intermediate', file: 'nat_gateway',
  res: ['aws_nat_gateway', 'aws_eip'], deps: ['vpc', 'subnet', 'igw', 'eip', 'route_table'], kw: 'vpc nat egress',
  desc: 'Lets resources in private subnets reach the internet without being reachable from it.',
  use: 'Package updates and outbound API calls from private instances or containers.',
  assume: ['A single NAT gateway is created in the first public subnet. Production designs often use one per AZ.'],
  gen(c, x) {
    let h = '';
    if (!x.has('eip')) h += R('resource "aws_eip" "nat"', ['domain = "vpc"', '', tags(N('nat-eip'))]) + '\n\n';
    h += R('resource "aws_nat_gateway" "main"', [
      'allocation_id = aws_eip.nat.id',
      'subnet_id = ' + x.firstPublic(),
      '',
      tags(N('nat')),
      x.has('igw') ? '' : null,
      x.has('igw') ? '# The AWS provider docs recommend this explicit dependency so the\n# internet gateway exists before the NAT gateway starts routing.\ndepends_on = [aws_internet_gateway.main]' : null,
    ]);
    x.o('nat_gateway_id', 'aws_nat_gateway.main.id', 'ID of the NAT gateway');
    x.o('nat_gateway_public_ip', 'aws_nat_gateway.main.public_ip', 'Public IP used for outbound traffic from private subnets');
    return h;
  },
});
