'use strict';

S({
  id: 'vpc', name: 'VPC', cat: 'networking', diff: 'Beginner', file: 'vpc',
  res: ['aws_vpc'], kw: 'vpc network cidr',
  desc: 'An isolated virtual network that every other networking resource lives inside.',
  use: 'The foundation for any workload that needs private IP addressing.',
  fields: [
    { k: 'name', l: 'VPC name', t: 'text', d: 'learning-vpc' },
    { k: 'cidr', l: 'CIDR block', t: 'text', d: '10.0.0.0/16', h: 'A /16 gives 65,536 addresses to carve into subnets.' },
    { k: 'dns_support', l: 'Enable DNS support', t: 'bool', d: true },
    { k: 'dns_hostnames', l: 'Enable DNS hostnames', t: 'bool', d: true, h: 'Needed for VPC endpoints with private DNS and for EKS.' },
  ],
  gen(c, x) {
    x.v('vpc_name', 'string', 'Name tag for the VPC', c.name);
    x.v('vpc_cidr', 'string', 'IPv4 CIDR block for the VPC', c.cidr, { condition: 'can(cidrhost(var.vpc_cidr, 0))', error: 'vpc_cidr must be a valid IPv4 CIDR block, for example 10.0.0.0/16.' });
    x.v('vpc_enable_dns_support', 'bool', 'Enable the Amazon-provided DNS resolver in the VPC', c.dns_support);
    x.v('vpc_enable_dns_hostnames', 'bool', 'Assign public DNS hostnames to instances with public IPs', c.dns_hostnames);
    x.o('vpc_id', 'aws_vpc.main.id', 'ID of the VPC');
    x.o('vpc_cidr_block', 'aws_vpc.main.cidr_block', 'CIDR block of the VPC');
    return R('resource "aws_vpc" "main"', [
      'cidr_block = var.vpc_cidr',
      'enable_dns_support = var.vpc_enable_dns_support',
      'enable_dns_hostnames = var.vpc_enable_dns_hostnames',
      '',
      tags('var.vpc_name'),
    ]);
  },
});
