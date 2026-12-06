'use strict';

S({
  id: 'alb', name: 'Application Load Balancer', cat: 'networking', diff: 'Intermediate', file: 'alb',
  res: ['aws_lb'], deps: ['vpc', 'subnet', 'sg', 'tg', 'listener'], kw: 'alb load balancer elb http',
  desc: 'Layer 7 load balancer. The same aws_lb resource also builds NLBs; load_balancer_type decides.',
  use: 'HTTP/HTTPS routing to EC2, ECS or Lambda targets.',
  fields: [
    { k: 'name', l: 'Load balancer name', t: 'text', d: 'learning-alb', h: '32 characters max, letters, numbers and hyphens.' },
    { k: 'internal', l: 'Internal (private) load balancer', t: 'bool', d: false },
    { k: 'deletion_protection', l: 'Deletion protection', t: 'bool', d: false },
  ],
  gen(c, x) {
    x.v('alb_name', 'string', 'Name of the application load balancer', c.name, { condition: 'can(regex("^[a-zA-Z0-9-]{1,32}$", var.alb_name))', error: 'alb_name must be 1-32 characters: letters, numbers and hyphens.' });
    x.v('alb_internal', 'bool', 'Create an internal load balancer in private subnets instead of a public one', c.internal);
    x.v('alb_deletion_protection', 'bool', 'Protect the load balancer from accidental deletion', c.deletion_protection);
    const subnets = x.has('subnet') ? `var.alb_internal ? ${x.privateIds()} : ${x.publicIds()}` : x.v('alb_subnet_ids', 'list(string)', 'At least two subnet IDs in different AZs for the load balancer');
    x.o('alb_dns_name', 'aws_lb.app.dns_name', 'DNS name of the application load balancer');
    x.o('alb_arn', 'aws_lb.app.arn', 'ARN of the application load balancer');
    return R('resource "aws_lb" "app"', [
      'name = var.alb_name',
      'internal = var.alb_internal',
      'load_balancer_type = "application"',
      x.sgOpt('security_groups'),
      'subnets = ' + subnets,
      '',
      'drop_invalid_header_fields = true',
      'enable_deletion_protection = var.alb_deletion_protection',
      '',
      tags('var.alb_name'),
    ]);
  },
});
