'use strict';

S({
  id: 'asg', name: 'Auto Scaling Group', cat: 'compute', diff: 'Intermediate', file: 'autoscaling',
  res: ['aws_autoscaling_group'], deps: ['lt', 'subnet', 'tg'], kw: 'asg auto scaling group ec2',
  desc: 'Keeps a fleet of instances healthy and at the right size, across AZs.',
  use: 'Self-healing web tiers behind an ALB.',
  fields: [
    { k: 'min', l: 'Minimum size', t: 'number', d: 1 },
    { k: 'desired', l: 'Desired capacity', t: 'number', d: 2 },
    { k: 'max', l: 'Maximum size', t: 'number', d: 4 },
  ],
  gen(c, x) {
    x.v('asg_min_size', 'number', 'Minimum number of instances', Number(c.min));
    x.v('asg_desired_capacity', 'number', 'Desired number of instances', Number(c.desired));
    x.v('asg_max_size', 'number', 'Maximum number of instances', Number(c.max));
    const lt = x.has('lt') ? 'aws_launch_template.main.id' : x.v('launch_template_id', 'string', 'ID of an existing launch template');
    const tg = x.has('tg');
    x.o('asg_name', 'aws_autoscaling_group.main.name', 'Name of the Auto Scaling group');
    return R('resource "aws_autoscaling_group" "main"', [
      'name_prefix = "${local.name_prefix}-"',
      'min_size = var.asg_min_size',
      'desired_capacity = var.asg_desired_capacity',
      'max_size = var.asg_max_size',
      'vpc_zone_identifier = ' + x.privateIds(),
      `health_check_type = "${tg ? 'ELB' : 'EC2'}"`,
      'health_check_grace_period = 300',
      tg ? 'target_group_arns = [aws_lb_target_group.app.arn]' : null,
      '',
      B('launch_template', ['id = ' + lt, 'version = "$Latest"']),
      '',
      B('instance_refresh', ['strategy = "Rolling"', '', B('preferences', ['min_healthy_percentage = 50'])]),
      '',
      B('tag', ['key = "Name"', 'value = "${local.name_prefix}-asg"', 'propagate_at_launch = true']),
      '',
      '# Scaling policies change desired_capacity at runtime; do not fight them.',
      B('lifecycle', ['ignore_changes = [desired_capacity]']),
    ]);
  },
});
