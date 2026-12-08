'use strict';

S({
  id: 'eip', name: 'Elastic IP', cat: 'networking', diff: 'Beginner', file: 'elastic_ip',
  res: ['aws_eip'], kw: 'eip ip address static',
  desc: 'A static public IPv4 address. Used by the NAT gateway when both are selected.',
  use: 'Stable egress IPs that partners can allow-list.',
  gen(c, x) {
    const n = x.has('nat') ? 'nat' : 'main';
    x.o('eip_public_ip', `aws_eip.${n}.public_ip`, 'Public IPv4 address of the Elastic IP');
    x.o('eip_allocation_id', `aws_eip.${n}.allocation_id`, 'Allocation ID of the Elastic IP');
    return R(`resource "aws_eip" "${n}"`, ['domain = "vpc"', '', tags(N(n === 'nat' ? 'nat-eip' : 'eip'))]);
  },
});
