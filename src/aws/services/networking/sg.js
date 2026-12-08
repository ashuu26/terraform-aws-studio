'use strict';

S({
  id: 'sg', name: 'Security Group', cat: 'networking', diff: 'Beginner', file: 'security_group',
  res: ['aws_security_group', 'aws_vpc_security_group_ingress_rule', 'aws_vpc_security_group_egress_rule'], deps: ['vpc'], kw: 'vpc sg firewall security',
  desc: 'A stateful firewall, with each rule managed as its own resource (the current recommended pattern).',
  use: 'Controlling which ports and CIDRs can reach instances, databases and load balancers.',
  fields: [
    { k: 'ports', l: 'Allowed inbound TCP ports', t: 'list', d: '443, 80', h: 'Add 5432/3306 for databases, 2049 for EFS, 6379 for caches.' },
    { k: 'cidr', l: 'Allowed source CIDR', t: 'text', d: '10.0.0.0/16', h: 'Defaults to the VPC range. Avoid 0.0.0.0/0 except on public load balancers.' },
  ],
  assume: ['One shared security group is generated for simplicity. Real systems use one group per tier and reference groups instead of CIDRs.'],
  gen(c, x) {
    const rules = {};
    csv(c.ports).forEach(p => { const n = Number(p); if (!isNaN(n)) rules['tcp-' + n] = { port: n, cidr_ipv4: c.cidr, description: 'Allow TCP ' + n }; });
    x.v('sg_ingress_rules', 'map(object({ port = number, cidr_ipv4 = string, description = string }))', 'Inbound rules for the application security group', rules);
    x.o('security_group_id', 'aws_security_group.main.id', 'ID of the application security group');
    return R('resource "aws_security_group" "main"', [
      'name_prefix = "${local.name_prefix}-app-"',
      'description = "Application security group managed by Terraform"',
      'vpc_id = ' + x.vpcId(),
      '',
      tags(N('app-sg')),
      '',
      B('lifecycle', ['create_before_destroy = true']),
    ]) + '\n\n' + R('resource "aws_vpc_security_group_ingress_rule" "app"', [
      'for_each = var.sg_ingress_rules',
      '',
      'security_group_id = aws_security_group.main.id',
      'description = each.value.description',
      'cidr_ipv4 = each.value.cidr_ipv4',
      'from_port = each.value.port',
      'to_port = each.value.port',
      'ip_protocol = "tcp"',
    ]) + '\n\n' + R('resource "aws_vpc_security_group_egress_rule" "all"', [
      'security_group_id = aws_security_group.main.id',
      'description = "Allow all outbound traffic"',
      'cidr_ipv4 = "0.0.0.0/0"',
      'ip_protocol = "-1"',
    ]);
  },
});
