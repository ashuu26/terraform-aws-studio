'use strict';

S({
  id: 'nacl', name: 'Network ACL', cat: 'networking', diff: 'Intermediate', file: 'network_acl',
  res: ['aws_network_acl'], deps: ['vpc', 'subnet'], kw: 'vpc nacl acl firewall stateless',
  desc: 'A stateless subnet-level firewall. Return traffic must be allowed explicitly.',
  use: 'A coarse second layer of defence around private subnets.',
  fields: [{ k: 'cidr', l: 'Allowed internal CIDR', t: 'text', d: '10.0.0.0/16' }],
  assume: ['Rule 110 allows TCP ephemeral ports (1024-65535) inbound so replies to outbound NAT traffic are not dropped.'],
  gen(c, x) {
    x.v('nacl_internal_cidr', 'string', 'CIDR allowed to reach the private subnets on any protocol', c.cidr);
    x.o('network_acl_id', 'aws_network_acl.private.id', 'ID of the private network ACL');
    return R('resource "aws_network_acl" "private"', [
      'vpc_id = ' + x.vpcId(),
      x.has('subnet') ? 'subnet_ids = ' + x.privateIds() : null,
      '',
      B('ingress', ['protocol = "-1"', 'rule_no = 100', 'action = "allow"', 'cidr_block = var.nacl_internal_cidr', 'from_port = 0', 'to_port = 0']),
      '',
      '# NACLs are stateless: allow replies to outbound connections.',
      B('ingress', ['protocol = "tcp"', 'rule_no = 110', 'action = "allow"', 'cidr_block = "0.0.0.0/0"', 'from_port = 1024', 'to_port = 65535']),
      '',
      B('egress', ['protocol = "-1"', 'rule_no = 100', 'action = "allow"', 'cidr_block = "0.0.0.0/0"', 'from_port = 0', 'to_port = 0']),
      '',
      tags(N('private-nacl')),
    ]);
  },
});
