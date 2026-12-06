'use strict';

S({
  id: 'tg', name: 'Target Group', cat: 'networking', diff: 'Intermediate', file: 'target_group',
  res: ['aws_lb_target_group', 'aws_lb_target_group_attachment'], deps: ['vpc'], kw: 'target group alb nlb elb health check',
  desc: 'The pool of targets a load balancer sends traffic to, with health checks.',
  use: 'Registering EC2 instances, Auto Scaling groups or ECS tasks behind a load balancer.',
  fields: [
    { k: 'name', l: 'Target group name', t: 'text', d: 'learning-tg' },
    { k: 'protocol', l: 'Protocol', t: 'select', d: 'HTTP', o: ['HTTP', 'TCP'], h: 'HTTP for ALBs, TCP for NLBs.' },
    { k: 'port', l: 'Target port', t: 'number', d: 80 },
    { k: 'target_type', l: 'Target type', t: 'select', d: 'instance', o: ['instance', 'ip'], h: 'Use ip for ECS Fargate tasks.' },
    { k: 'path', l: 'Health check path', t: 'text', d: '/' },
  ],
  gen(c, x) {
    x.v('tg_name', 'string', 'Name of the target group', c.name);
    x.v('tg_port', 'number', 'Port the targets receive traffic on', Number(c.port));
    x.v('tg_target_type', 'string', 'Target type: instance or ip', c.target_type, { condition: 'contains(["instance", "ip"], var.tg_target_type)', error: 'tg_target_type must be instance or ip.' });
    const http = c.protocol === 'HTTP';
    if (http) x.v('tg_health_check_path', 'string', 'HTTP path used for target health checks', c.path);
    x.o('target_group_arn', 'aws_lb_target_group.app.arn', 'ARN of the target group');
    let h = R('resource "aws_lb_target_group" "app"', [
      'name = var.tg_name',
      'port = var.tg_port',
      `protocol = "${c.protocol}"`,
      'target_type = var.tg_target_type',
      'vpc_id = ' + x.vpcId(),
      '',
      B('health_check', http
        ? ['enabled = true', 'path = var.tg_health_check_path', 'protocol = "HTTP"', 'matcher = "200-399"', 'interval = 30', 'healthy_threshold = 3', 'unhealthy_threshold = 3']
        : ['enabled = true', 'protocol = "TCP"', 'interval = 30', 'healthy_threshold = 3', 'unhealthy_threshold = 3']),
      '',
      tags('var.tg_name'),
    ]);
    if (x.has('ec2') && c.target_type === 'instance') {
      h += '\n\n' + R('resource "aws_lb_target_group_attachment" "ec2"', [
        'target_group_arn = aws_lb_target_group.app.arn',
        'target_id = aws_instance.main.id',
        'port = var.tg_port',
      ]);
    }
    return h;
  },
});
