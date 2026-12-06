'use strict';

S({
  id: 'route53_zone', name: 'Route 53 Hosted Zone', cat: 'networking', diff: 'Intermediate', file: 'route53_zone',
  res: ['aws_route53_zone'], kw: 'route53 dns zone domain',
  desc: 'A public hosted zone that holds DNS records for a domain.',
  use: 'Serving DNS for a domain you own or delegate from a registrar.',
  fields: [{ k: 'domain', l: 'Domain name', t: 'text', d: 'example.com' }],
  gen(c, x) {
    x.v('domain_name', 'string', 'Domain name for the hosted zone', c.domain);
    x.o('route53_zone_id', 'aws_route53_zone.main.zone_id', 'Hosted zone ID');
    x.o('route53_name_servers', 'aws_route53_zone.main.name_servers', 'Name servers to configure at your registrar');
    return R('resource "aws_route53_zone" "main"', ['name = var.domain_name', 'comment = "Managed by Terraform"']);
  },
});
