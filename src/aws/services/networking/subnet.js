'use strict';

S({
  id: 'subnet', name: 'Subnet', cat: 'networking', diff: 'Beginner', file: 'subnet',
  res: ['aws_subnet', 'data.aws_availability_zones'], deps: ['vpc'], kw: 'vpc subnet public private az',
  desc: 'Public and private subnets spread across Availability Zones, created with for_each.',
  use: 'Placing load balancers in public subnets and apps or databases in private ones.',
  fields: [
    { k: 'public', l: 'Public subnet CIDRs', t: 'list', d: '10.0.1.0/24, 10.0.2.0/24', h: 'Comma-separated. Each one lands in a different AZ.' },
    { k: 'private', l: 'Private subnet CIDRs', t: 'list', d: '10.0.11.0/24, 10.0.12.0/24' },
    { k: 'map_public', l: 'Auto-assign public IPs in public subnets', t: 'bool', d: false, h: 'Off by default. Turn on only if instances in public subnets need direct internet access.' },
  ],
  assume: ['Subnets are assigned to AZs by index from the aws_availability_zones data source, so the plan adapts to your region.'],
  gen(c, x) {
    const mk = (list, p) => { const o = {}; list.forEach((cidr, i) => { o[`${p}-${'abcdef'[i] || i}`] = { cidr_block: cidr, az_index: i }; }); return o; };
    const t = 'map(object({ cidr_block = string, az_index = number }))';
    x.v('public_subnets', t, 'Public subnets keyed by name; az_index picks an Availability Zone', mk(csv(c.public), 'public'));
    x.v('private_subnets', t, 'Private subnets keyed by name; az_index picks an Availability Zone', mk(csv(c.private), 'private'));
    x.v('public_subnet_map_public_ip', 'bool', 'Auto-assign public IPv4 addresses to instances launched in public subnets', c.map_public);
    x.azData();
    x.o('public_subnet_ids', '[for s in aws_subnet.public : s.id]', 'IDs of the public subnets');
    x.o('private_subnet_ids', '[for s in aws_subnet.private : s.id]', 'IDs of the private subnets');
    const sub = (name, tier, mapIp) => R(`resource "aws_subnet" "${name}"`, [
      `for_each = var.${name}_subnets`,
      '',
      'vpc_id = ' + x.vpcId(),
      'cidr_block = each.value.cidr_block',
      'availability_zone = data.aws_availability_zones.available.names[each.value.az_index]',
      'map_public_ip_on_launch = ' + mapIp,
      '',
      tags('"${local.name_prefix}-${each.key}"', { Tier: hq(tier) }),
    ]);
    return sub('public', 'public', 'var.public_subnet_map_public_ip') + '\n\n' + sub('private', 'private', 'false');
  },
});
