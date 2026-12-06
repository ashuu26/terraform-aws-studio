'use strict';

S({
  id: 'nlb', name: 'Network Load Balancer', cat: 'networking', diff: 'Intermediate', file: 'nlb',
  res: ['aws_lb'], deps: ['vpc', 'subnet', 'tg', 'listener'], kw: 'nlb load balancer elb tcp',
  desc: 'Layer 4 TCP/UDP load balancer built with aws_lb and load_balancer_type = "network".',
  use: 'Very high throughput TCP services, static IPs, or PrivateLink services.',
  fields: [
    { k: 'name', l: 'Load balancer name', t: 'text', d: 'learning-nlb' },
    { k: 'internal', l: 'Internal (private) load balancer', t: 'bool', d: true },
  ],
  gen(c, x) {
    x.v('nlb_name', 'string', 'Name of the network load balancer', c.name, { condition: 'can(regex("^[a-zA-Z0-9-]{1,32}$", var.nlb_name))', error: 'nlb_name must be 1-32 characters: letters, numbers and hyphens.' });
    x.v('nlb_internal', 'bool', 'Create an internal network load balancer', c.internal);
    const subnets = x.has('subnet') ? `var.nlb_internal ? ${x.privateIds()} : ${x.publicIds()}` : x.v('nlb_subnet_ids', 'list(string)', 'Subnet IDs for the network load balancer');
    x.o('nlb_dns_name', 'aws_lb.network.dns_name', 'DNS name of the network load balancer');
    return R('resource "aws_lb" "network"', [
      'name = var.nlb_name',
      'internal = var.nlb_internal',
      'load_balancer_type = "network"',
      'subnets = ' + subnets,
      'enable_cross_zone_load_balancing = true',
      '',
      tags('var.nlb_name'),
    ]);
  },
});
