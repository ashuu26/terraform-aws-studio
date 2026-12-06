'use strict';

S({
  id: 'listener', name: 'Load Balancer Listener (ELB)', cat: 'compute', diff: 'Intermediate', file: 'lb_listener',
  res: ['aws_lb_listener'], deps: ['alb', 'tg'], kw: 'elb listener alb nlb https',
  desc: 'The port and protocol an Elastic Load Balancer listens on, and where it forwards traffic.',
  use: 'Wiring an ALB or NLB to its target group. Required before traffic flows.',
  fields: [
    { k: 'protocol', l: 'Protocol (ALB)', t: 'select', d: 'HTTP', o: ['HTTP', 'HTTPS'], h: 'HTTPS needs an ACM certificate ARN.' },
    { k: 'port', l: 'Listener port', t: 'number', d: 80 },
  ],
  gen(c, x) {
    const nlb = !x.has('alb') && x.has('nlb');
    const lb = x.has('alb') ? 'aws_lb.app.arn' : nlb ? 'aws_lb.network.arn' : x.v('load_balancer_arn', 'string', 'ARN of an existing load balancer');
    const proto = nlb ? 'TCP' : c.protocol;
    x.v('listener_port', 'number', 'Port the listener accepts traffic on', Number(c.port));
    const tg = x.has('tg') ? 'aws_lb_target_group.app.arn' : x.v('target_group_arn', 'string', 'ARN of an existing target group');
    const https = proto === 'HTTPS';
    if (https) x.v('certificate_arn', 'string', 'ARN of an ACM certificate for the HTTPS listener');
    x.o('listener_arn', 'aws_lb_listener.main.arn', 'ARN of the load balancer listener');
    return R('resource "aws_lb_listener" "main"', [
      'load_balancer_arn = ' + lb,
      'port = var.listener_port',
      `protocol = "${proto}"`,
      https ? 'ssl_policy = "ELBSecurityPolicy-TLS13-1-2-2021-06"' : null,
      https ? 'certificate_arn = var.certificate_arn' : null,
      '',
      B('default_action', ['type = "forward"', 'target_group_arn = ' + tg]),
    ]);
  },
});
