'use strict';

S({
  id: 'efs', name: 'EFS', cat: 'storage', diff: 'Intermediate', file: 'efs',
  res: ['aws_efs_file_system', 'aws_efs_mount_target'], deps: ['subnet', 'sg', 'kms'], kw: 'efs nfs file system shared storage',
  desc: 'An encrypted NFS file system with a mount target in every private subnet via for_each.',
  use: 'Shared storage for many instances or containers at once.',
  fields: [{ k: 'throughput', l: 'Throughput mode', t: 'select', d: 'elastic', o: ['elastic', 'bursting'] }],
  assume: ['Clients reach mount targets on TCP 2049; add that port to the security group.'],
  gen(c, x) {
    x.v('efs_throughput_mode', 'string', 'elastic or bursting', c.throughput);
    const kms = x.kmsArn();
    x.o('efs_id', 'aws_efs_file_system.main.id', 'ID of the EFS file system');
    x.o('efs_dns_name', 'aws_efs_file_system.main.dns_name', 'DNS name to mount the file system');
    const sub = x.has('subnet');
    return R('resource "aws_efs_file_system" "main"', [
      'creation_token = "${local.name_prefix}-efs"', 'encrypted = true', kms ? 'kms_key_id = ' + kms : null,
      'performance_mode = "generalPurpose"', 'throughput_mode = var.efs_throughput_mode', '',
      B('lifecycle_policy', ['transition_to_ia = "AFTER_30_DAYS"']), '', tags(N('efs')),
    ]) + '\n\n' + R('resource "aws_efs_mount_target" "main"', [
      'for_each = ' + (sub ? 'aws_subnet.private' : 'toset(' + x.privateIds() + ')'), '',
      'file_system_id = aws_efs_file_system.main.id', 'subnet_id = ' + (sub ? 'each.value.id' : 'each.value'),
      x.has('sg') ? 'security_groups = [aws_security_group.main.id]' : null,
    ]);
  },
});
