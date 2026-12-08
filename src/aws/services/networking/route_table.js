'use strict';

S({
  id: 'route_table', name: 'Route Table', cat: 'networking', diff: 'Beginner', file: 'route_table',
  res: ['aws_route_table', 'aws_route_table_association'], deps: ['vpc', 'subnet', 'igw'], kw: 'vpc route routing',
  desc: 'Public and private route tables, with routes to the internet or NAT gateway when those are selected.',
  use: 'Sending public subnet traffic to the internet gateway and private traffic through NAT.',
  assume: ['Routes are only added for gateways you have selected; otherwise the table holds just the local VPC route.'],
  gen(c, x) {
    const igw = x.has('igw'), nat = x.has('nat');
    let h = R('resource "aws_route_table" "public"', [
      'vpc_id = ' + x.vpcId(),
      igw ? '' : null,
      igw ? B('route', ['cidr_block = "0.0.0.0/0"', 'gateway_id = aws_internet_gateway.main.id']) : null,
      '',
      tags(N('public-rt')),
    ]) + '\n\n' + R('resource "aws_route_table" "private"', [
      'vpc_id = ' + x.vpcId(),
      nat ? '' : null,
      nat ? B('route', ['cidr_block = "0.0.0.0/0"', 'nat_gateway_id = aws_nat_gateway.main.id']) : null,
      '',
      tags(N('private-rt')),
    ]);
    if (x.has('subnet')) {
      for (const t of ['public', 'private']) {
        h += '\n\n' + R(`resource "aws_route_table_association" "${t}"`, [
          `for_each = aws_subnet.${t}`,
          '',
          'subnet_id = each.value.id',
          `route_table_id = aws_route_table.${t}.id`,
        ]);
      }
    } else x.note('Route table associations were skipped because the Subnet service is not selected.');
    x.o('public_route_table_id', 'aws_route_table.public.id', 'ID of the public route table');
    x.o('private_route_table_id', 'aws_route_table.private.id', 'ID of the private route table');
    return h;
  },
});
