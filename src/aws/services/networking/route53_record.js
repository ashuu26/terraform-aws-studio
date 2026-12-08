'use strict';

S({
  id: 'route53_record', name: 'Route 53 Record', cat: 'networking', diff: 'Intermediate', file: 'route53_record',
  res: ['aws_route53_record'], deps: ['route53_zone'], kw: 'route53 dns record alias',
  desc: 'A DNS record. Becomes an alias to CloudFront or the ALB when those are selected.',
  use: 'Pointing app.example.com at your load balancer or CDN.',
  fields: [
    { k: 'name', l: 'Record name', t: 'text', d: 'app', h: 'Relative to the zone when the hosted zone is selected; otherwise a full name.' },
    { k: 'values', l: 'Record values (non-alias only)', t: 'list', d: '203.0.113.10' },
  ],
  gen(c, x) {
    x.v('record_name', 'string', 'DNS record name', c.name);
    const zone = x.has('route53_zone') ? 'aws_route53_zone.main.zone_id' : x.v('route53_zone_id', 'string', 'ID of an existing Route 53 hosted zone');
    const name = x.has('route53_zone') ? '"${var.record_name}.${var.domain_name}"' : 'var.record_name';
    let target = null;
    if (x.has('cloudfront')) target = ['aws_cloudfront_distribution.main.domain_name', 'aws_cloudfront_distribution.main.hosted_zone_id', 'false'];
    else if (x.has('alb')) target = ['aws_lb.app.dns_name', 'aws_lb.app.zone_id', 'true'];
    x.o('record_fqdn', 'aws_route53_record.app.fqdn', 'Fully qualified domain name of the record');
    if (target) return R('resource "aws_route53_record" "app"', [
      'zone_id = ' + zone, 'name = ' + name, 'type = "A"', '',
      B('alias', ['name = ' + target[0], 'zone_id = ' + target[1], 'evaluate_target_health = ' + target[2]]),
    ]);
    x.v('record_values', 'list(string)', 'IPv4 addresses for the A record', csv(c.values));
    return R('resource "aws_route53_record" "app"', ['zone_id = ' + zone, 'name = ' + name, 'type = "A"', 'ttl = 300', 'records = var.record_values']);
  },
});
